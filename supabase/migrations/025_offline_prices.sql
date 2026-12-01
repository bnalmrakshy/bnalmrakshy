-- بيع أوفلاين بسعر وقت البيع (مش سعر وقت المزامنة). شغّله بعد 024.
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
      cp := m.price; lpts := m.points;
      -- سعر وقت البيع الأوفلاين: بيتحترم بس لو الطلب جاي من record_offline_sale، وبيتسجّل في السجل لو مختلف عن السعر الحالي
      if current_setting('app.offline_sale', true) = '1' and (l->>'offline_price') is not null then
        cp := (l->>'offline_price')::int; if cp < 1 or cp > 100000 then raise exception 'bad item'; end if;
        lpts := round(m.points::numeric * cp / m.price)::int;
        if cp <> m.price then insert into audit_logs(actor,action,detail) values (auth.uid(),'offline_price',jsonb_build_object('invoice',inv.id,'item',m.id,'current',m.price,'sold',cp)); end if;
      end if;
      insert into invoice_items(invoice_id,item_id,name,qty,price,points,cost,list_price) values (inv.id,m.id,m.name,q,cp,lpts,m.cost,m.price);
      tot := tot + cp*q; pts := pts + lpts*q;
    end if;
  end loop;
  update invoices set total=tot, points=pts where id=inv.id;
  return json_build_object('id',inv.id,'token',inv.token,'total',tot,'points',pts,'expires_at',inv.expires_at); end $$;


create or replace function record_offline_sale(p_client uuid, p_lines jsonb, p_method text, p_paid_at timestamptz) returns json language plpgsql security definer set search_path=public as $$
declare iid uuid; r json; at timestamptz := least(coalesce(p_paid_at, now()), now());
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  if p_method not in ('cash','card','instapay') then raise exception 'bad method'; end if;
  insert into offline_sales(client_id,created_by) values (p_client,auth.uid()) on conflict do nothing;
  if not found then return json_build_object('dup',true); end if;
  perform set_config('app.offline_sale','1',true); r := create_invoice(p_lines, 1); perform set_config('app.offline_sale','0',true); iid := (r->>'id')::uuid; perform pay_invoice(iid, p_method, null);
  update invoices set paid_at=at where id=iid;
  update journal_entries set entry_date=(at at time zone 'Africa/Cairo')::date where source='sale' and source_id=iid::text and (select accounting_locked_until from app_settings where id=1) is null;
  update offline_sales set invoice_id=iid where client_id=p_client; return json_build_object('dup',false,'id',iid); end $$;

revoke all on function create_invoice(jsonb,int), record_offline_sale(uuid,jsonb,text,timestamptz) from public;
grant execute on function create_invoice(jsonb,int), record_offline_sale(uuid,jsonb,text,timestamptz) to authenticated;
