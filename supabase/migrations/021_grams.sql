-- المخزون بالجرام: صنف الكيلو هو الأساسي، وصنف ١/٨ بيخصم ١٢٥ جرام منه. شغّله مرة واحدة بعد 020.
alter table menu_items add column if not exists unit text not null default 'piece' check (unit in ('piece','gram')),
  add column if not exists base_item int references menu_items on delete set null,
  add column if not exists base_qty int not null default 1 check (base_qty > 0);
alter table menu_items alter column cost type numeric(12,4);
alter table invoice_items alter column cost type numeric(12,4);
alter table order_items alter column cost type numeric(12,4);
alter table purchase_items alter column unit_cost type numeric(12,4);

-- تحويل البيانات الحالية (مرة واحدة)
do $$ begin
if exists (select 1 from menu_items where name like '% - ١ كجم' and unit='piece') then
  update menu_items set unit='gram', base_qty=1000, cost=cost/1000, stock=stock*1000, min_stock=min_stock*1000
    where name like '% - ١ كجم' and unit='piece';
  update menu_items e set base_item=k.id, base_qty=125, unit='gram'
    from menu_items k where e.name like '% - ١/٨ كجم' and k.name = replace(e.name,'١/٨ كجم','١ كجم') and k.unit='gram';
  update menu_items k set stock = k.stock + s.g
    from (select base_item, sum(stock*125) g from menu_items where base_item is not null group by 1) s where s.base_item = k.id;
  update menu_items set stock=0, cost=0, min_stock=0 where base_item is not null;
end if; end $$;

create or replace function sale_unit_cost(p_item int) returns numeric language sql stable security definer set search_path=public as $$
  select coalesce(b.cost, m.cost) * m.base_qty from menu_items m left join menu_items b on b.id = m.base_item where m.id = p_item and m.unit='gram'
  union all select m.cost from menu_items m where m.id = p_item and m.unit='piece' limit 1 $$;
create or replace function trg_item_cost() returns trigger language plpgsql security definer set search_path=public as $$
begin if new.item_id is not null then new.cost := coalesce(sale_unit_cost(new.item_id), new.cost); end if; return new; end $$;
drop trigger if exists ii_cost on invoice_items; create trigger ii_cost before insert on invoice_items for each row execute function trg_item_cost();
drop trigger if exists oi_cost on order_items;   create trigger oi_cost before insert on order_items for each row execute function trg_item_cost();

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
  for r in select coalesce(m.base_item,m.id) bid, sum(ii.qty*m.base_qty)::int g from invoice_items ii join menu_items m on m.id=ii.item_id where ii.invoice_id=inv.id group by 1 loop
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
  for r in select coalesce(m.base_item,m.id) bid, sum(ii.qty*m.base_qty)::int g from invoice_items ii join menu_items m on m.id=ii.item_id where ii.invoice_id=inv.id group by 1 loop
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

-- إضافة/خصم كمية (بالجرام) من غير ما تكتب الرصيد كله
create or replace function add_stock(p_item int, p_delta int, p_note text default null) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() or p_delta = 0 then raise exception 'bad values'; end if;
  if exists (select 1 from menu_items where id=p_item and base_item is not null) then raise exception 'use base item'; end if;
  update menu_items set stock = stock + p_delta where id=p_item;
  if not found then raise exception 'not found'; end if;
  insert into stock_moves(item_id,qty_delta,reason,ref,created_by) values (p_item,p_delta,'count',p_note,auth.uid()); end $$;

-- تحديد وحدة الصنف: قطعة / جرام (أساسي) / مربوط بصنف جرام (بيخصم p_qty جرام منه)
create or replace function admin_set_unit(iid int, p_unit text, p_base int default null, p_qty int default 1) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() or p_unit not in ('piece','gram') or p_qty < 1 or p_base = iid then raise exception 'bad values'; end if;
  if p_base is not null and not exists (select 1 from menu_items where id=p_base and unit='gram' and base_item is null) then raise exception 'bad base'; end if;
  if (p_unit='piece' or p_base is not null) and exists (select 1 from menu_items where base_item=iid) then raise exception 'item is a base'; end if;
  update menu_items set unit=p_unit, base_item=case when p_unit='gram' then p_base end, base_qty=case when p_unit='gram' then p_qty else 1 end where id=iid;
  insert into audit_logs(actor,action,detail) values (auth.uid(),'set_unit',jsonb_build_object('item',iid,'unit',p_unit,'base',p_base,'qty',p_qty)); end $$;

drop function if exists pos_items();
create function pos_items() returns table(id int, category text, name text, price int, points int, stock int, low boolean)
language plpgsql stable security definer set search_path=public as $$
#variable_conflict use_column
begin if not is_staff() then raise exception 'forbidden'; end if;
  return query select m.id,m.category,m.name,m.price,m.points, (coalesce(b.stock,m.stock) / m.base_qty)::int,
    (coalesce(b.min_stock,m.min_stock) > 0 and coalesce(b.stock,m.stock) <= coalesce(b.min_stock,m.min_stock))
  from menu_items m left join menu_items b on b.id=m.base_item where m.active order by m.id; end $$;

drop function if exists admin_items();
create function admin_items() returns table(id int, category text, name text, price int, points int, cost numeric, stock int, active boolean, min_stock int, image_url text, unit text, base_item int, base_qty int)
language plpgsql stable security definer set search_path=public as $$
#variable_conflict use_column
begin if not is_admin() then raise exception 'forbidden'; end if;
  return query select m.id,m.category,m.name,m.price,m.points,m.cost,m.stock,m.active,m.min_stock,m.image_url,m.unit,m.base_item,m.base_qty from menu_items m order by m.id; end $$;

revoke all on function sale_unit_cost(int), pay_invoice(uuid,text,int), refund_invoice(uuid,text), add_stock(int,int,text), admin_set_unit(int,text,int,int), pos_items(), admin_items() from public;
grant execute on function pay_invoice(uuid,text,int), refund_invoice(uuid,text), add_stock(int,int,text), admin_set_unit(int,text,int,int), pos_items(), admin_items() to authenticated;
