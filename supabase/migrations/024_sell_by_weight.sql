-- البيع بالجرام: الكاشير يحدد الجرامات والسعر اللي حاسب بيه العميل. شغّله بعد 023.
alter table invoice_items add column if not exists grams int check (grams is null or grams between 1 and 50000), add column if not exists list_price int;

-- تكلفة السطر بالجرامات الفعلية
create or replace function trg_item_cost() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.item_id is not null then
    if new.grams is not null then
      select coalesce(b.cost, m.cost) * new.grams into new.cost from menu_items m left join menu_items b on b.id = m.base_item where m.id = new.item_id;
    else new.cost := coalesce(sale_unit_cost(new.item_id), new.cost); end if;
  end if; return new; end $$;

-- الفاتورة: سطر عادي {id, qty} أو سطر وزن {id, grams, price?}. السعر الافتراضي = سعر الصنف × الجرامات ÷ وحدة الصنف، والكاشير يقدر يغيّره (بيتسجل في السجل).
create or replace function create_invoice(lines jsonb, mins int default 2) returns json language plpgsql security definer set search_path=public as $$
declare inv invoices; sh int; tot int:=0; pts int:=0; l jsonb; m menu_items; q int; g int; lp int; cp int; lpts int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  select id into sh from shifts where cashier_id=auth.uid() and closed_at is null;
  if sh is null then raise exception 'no open shift'; end if;
  if mins not between 1 and 30 then raise exception 'bad duration'; end if;
  if jsonb_typeof(lines)<>'array' or jsonb_array_length(lines) not between 1 and 30 then raise exception 'bad lines'; end if;
  insert into invoices(token,created_by,shift_id,expires_at) values (replace(gen_random_uuid()::text,'-',''),auth.uid(),sh,now()+make_interval(mins=>mins)) returning * into inv;
  for l in select * from jsonb_array_elements(lines) loop
    select * into m from menu_items where id=(l->>'id')::int and active;
    if m.id is null then raise exception 'bad item'; end if;
    g := (l->>'grams')::int;
    if g is not null then
      if m.unit <> 'gram' or g not between 1 and 50000 then raise exception 'bad item'; end if;
      lp := round(m.price::numeric * g / m.base_qty)::int; cp := coalesce((l->>'price')::int, lp);
      if cp < 1 or cp > 1000000 then raise exception 'bad item'; end if;
      lpts := round(m.points::numeric * cp / m.price)::int;
      insert into invoice_items(invoice_id,item_id,name,qty,price,points,cost,grams,list_price) values (inv.id,m.id,m.name,1,cp,lpts,0,g,lp);
      tot := tot + cp; pts := pts + lpts;
      if cp <> lp then insert into audit_logs(actor,action,detail) values (auth.uid(),'price_override',jsonb_build_object('invoice',inv.id,'item',m.id,'grams',g,'list',lp,'charged',cp)); end if;
    else
      q := (l->>'qty')::int;
      if q not between 1 and 100 then raise exception 'bad item'; end if;
      insert into invoice_items(invoice_id,item_id,name,qty,price,points,cost,list_price) values (inv.id,m.id,m.name,q,m.price,m.points,m.cost,m.price);
      tot := tot + m.price*q; pts := pts + m.points*q;
    end if;
  end loop;
  update invoices set total=tot, points=pts where id=inv.id;
  return json_build_object('id',inv.id,'token',inv.token,'total',tot,'points',pts,'expires_at',inv.expires_at); end $$;

-- الدفع والاسترجاع بيخصموا الجرامات الفعلية من المخزون
create or replace function pay_invoice(inv_id uuid, method text, cust int default null) returns json language plpgsql security definer set search_path=public as $$
declare inv invoices; paid int; r record; sh int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  if method not in ('cash','card','instapay','credit') then raise exception 'bad method'; end if;
  select id into sh from shifts where cashier_id=auth.uid() and closed_at is null;
  if sh is null then raise exception 'no open shift'; end if;
  select * into inv from invoices where id=inv_id for update;
  if inv.id is null or inv.status <> 'open' then raise exception 'invoice not open'; end if;
  if inv.created_by is distinct from auth.uid() and not is_admin() then raise exception 'forbidden'; end if;
  paid := inv.total - inv.discount;
  if method='credit' then
    if cust is null or not exists (select 1 from customers where id=cust) then raise exception 'customer required'; end if;
    update customers set balance = balance + paid where id=cust;
  else
    insert into treasury_tx(account_id,amount,kind,ref,shift_id,created_by) values (acct_for(method),paid,'sale',inv.id::text,sh,auth.uid());
  end if;
  for r in select coalesce(m.base_item,m.id) bid, sum(coalesce(ii.grams, ii.qty*m.base_qty))::int g from invoice_items ii join menu_items m on m.id=ii.item_id where ii.invoice_id=inv.id group by 1 loop
    update menu_items set stock = stock - r.g where id=r.bid;
    insert into stock_moves(item_id,qty_delta,reason,ref,created_by) values (r.bid,-r.g,'sale',inv.id::text,auth.uid());
  end loop;
  update invoices set status='paid', payment_method=method, customer_id=cust, paid_at=now(), paid_amount=paid, shift_id=sh where id=inv.id;
  insert into audit_logs(actor,action,detail) values (auth.uid(),'pay_invoice',jsonb_build_object('invoice',inv.id,'method',method,'paid',paid));
  return json_build_object('paid',paid); end $$;

create or replace function refund_invoice(p_inv uuid, p_reason text default null) returns void language plpgsql security definer set search_path=public as $$
declare inv invoices; r record; rate int; sh int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into inv from invoices where id=p_inv for update;
  if inv.id is null or inv.status <> 'paid' then raise exception 'invoice not paid'; end if;
  select points_per_egp into rate from app_settings where id=1;
  select id into sh from shifts where cashier_id=auth.uid() and closed_at is null;
  for r in select coalesce(m.base_item,m.id) bid, sum(coalesce(ii.grams, ii.qty*m.base_qty))::int g from invoice_items ii join menu_items m on m.id=ii.item_id where ii.invoice_id=inv.id group by 1 loop
    update menu_items set stock = stock + r.g where id=r.bid;
    insert into stock_moves(item_id,qty_delta,reason,ref,created_by) values (r.bid,r.g,'sale_return',inv.id::text,auth.uid());
  end loop;
  if inv.payment_method='credit' then update customers set balance = balance - inv.paid_amount where id=inv.customer_id;
  else insert into treasury_tx(account_id,amount,kind,ref,note,shift_id,created_by) values (acct_for(inv.payment_method), -inv.paid_amount, 'refund', inv.id::text, p_reason, sh, auth.uid()); end if;
  if inv.claimed_by is not null then
    if coalesce(inv.points_earned,0) > 0 then insert into points_ledger(member_id,delta,reason,invoice_id) values (inv.claimed_by,-inv.points_earned,'invoice_refund',inv.id); end if;
    if inv.discount > 0 then insert into points_ledger(member_id,delta,reason,invoice_id) values (inv.claimed_by,inv.discount*rate,'redeem_refund',inv.id); end if;
  end if;
  update invoices set status='refunded' where id=inv.id;
  insert into audit_logs(actor,action,detail) values (auth.uid(),'refund_invoice',jsonb_build_object('invoice',inv.id,'amount',inv.paid_amount,'reason',p_reason)); end $$;


drop function if exists pos_items();
create function pos_items() returns table(id int, category text, name text, price int, points int, stock int, low boolean, unit text, base_qty int, avail_g int)
language plpgsql stable security definer set search_path=public as $$
#variable_conflict use_column
begin if not is_staff() then raise exception 'forbidden'; end if;
  return query select m.id,m.category,m.name,m.price,m.points, (coalesce(b.stock,m.stock) / m.base_qty)::int,
    (coalesce(b.min_stock,m.min_stock) > 0 and coalesce(b.stock,m.stock) <= coalesce(b.min_stock,m.min_stock)), m.unit, m.base_qty, coalesce(b.stock,m.stock)
  from menu_items m left join menu_items b on b.id=m.base_item where m.active order by m.id; end $$;

revoke all on function create_invoice(jsonb,int), pay_invoice(uuid,text,int), refund_invoice(uuid,text), pos_items() from public;
grant execute on function create_invoice(jsonb,int), pay_invoice(uuid,text,int), refund_invoice(uuid,text), pos_items() to authenticated;
