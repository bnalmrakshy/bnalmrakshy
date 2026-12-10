-- أوزان الطلب من العميل + التسعير بالجملة. شغّله بعد 028 (أو 027 لو ما شغّلتش التصفير). لازم يتشغّل قبل ما ترفع الكود الجديد.
alter table menu_items add column if not exists weight_options int[] not null default '{250,500,1000}',
  add column if not exists weight_custom boolean not null default true,
  add column if not exists weight_min int not null default 100 check (weight_min > 0),
  add column if not exists weight_step int not null default 50 check (weight_step > 0);
alter table order_items add column if not exists grams int check (grams is null or grams between 1 and 50000);
-- أعمدة المنيو العامة اللي العميل محتاجها عشان يختار الوزن (التكلفة والمخزون لسه سرّيين)
grant select (unit, base_qty, base_item, weight_options, weight_custom, weight_min, weight_step) on menu_items to anon, authenticated;

-- الأدمن بيحدد الأوزان المتاحة للعميل لصنف الكيلو
create or replace function admin_set_weights(iid int, p_opts int[], p_custom boolean, p_min int, p_step int) returns void language plpgsql security definer set search_path=public as $$
declare o int[];
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if not exists (select 1 from menu_items where id=iid and unit='gram' and base_item is null) then raise exception 'not a weight item'; end if;
  select coalesce(array_agg(distinct x order by x), '{}') into o from unnest(coalesce(p_opts,'{}')) x;
  if cardinality(o) > 10 or exists (select 1 from unnest(o) x where x < 10 or x > 50000) then raise exception 'bad weights'; end if;
  if p_min not between 10 and 5000 or p_step not between 5 and 1000 then raise exception 'bad weights'; end if;
  if cardinality(o) = 0 and not p_custom then raise exception 'bad weights'; end if;
  update menu_items set weight_options=o, weight_custom=p_custom, weight_min=p_min, weight_step=p_step where id=iid;
  insert into audit_logs(actor,action,detail) values (auth.uid(),'set_weights',jsonb_build_object('item',iid,'opts',o,'custom',p_custom,'min',p_min,'step',p_step)); end $$;

drop function if exists admin_items();
create function admin_items() returns table(id int, category text, name text, price int, points int, cost numeric, stock int, active boolean, min_stock int, image_url text, unit text, base_item int, base_qty int,
  weight_options int[], weight_custom boolean, weight_min int, weight_step int)
language plpgsql stable security definer set search_path=public as $$
#variable_conflict use_column
begin if not is_admin() then raise exception 'forbidden'; end if;
  return query select m.id,m.category,m.name,m.price,m.points,m.cost,m.stock,m.active,m.min_stock,m.image_url,m.unit,m.base_item,m.base_qty,m.weight_options,m.weight_custom,m.weight_min,m.weight_step from menu_items m order by m.id; end $$;

-- تسعير بالجملة: بيحفظ سعر البيع والتكلفة لعدة أصناف مرة واحدة. التكلفة بالجرام للأصناف الوزن، والأصناف المربوطة بتاخد تكلفتها من الأساسي.
create or replace function admin_bulk_pricing(p_rows jsonb) returns int language plpgsql security definer set search_path=public as $$
declare r jsonb; n int := 0; m menu_items; np int; nc numeric;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'bad rows'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    select * into m from menu_items where id = (r->>'id')::int; if m.id is null then continue; end if;
    np := (r->>'price')::int; nc := case when m.base_item is not null then m.cost else (r->>'cost')::numeric end;
    if np is null or np < 1 or np > 100000 or nc is null or nc < 0 or nc > 100000 then raise exception 'bad values'; end if;
    if np <> m.price or nc <> m.cost then update menu_items set price=np, cost=nc where id=m.id; n := n + 1; end if;
  end loop;
  insert into audit_logs(actor,action,detail) values (auth.uid(),'bulk_pricing',jsonb_build_object('rows',n));
  return n; end $$;

create or replace function place_order(p_lines jsonb, p_area int, p_address text, p_phone text, p_note text default null, p_client uuid default null) returns json language plpgsql security definer set search_path=public as $$
declare g int; lp int; res jsonb := '[]'::jsonb; a areas; oid uuid; ono bigint; tot int; sub int:=0; l jsonb; m menu_items; q int; br int; dopen boolean; dfrom time; dto time; ct time := (now() at time zone 'Africa/Cairo')::time;
begin
  if my_role() is distinct from 'member' then raise exception 'not a member'; end if;
  if p_client is not null then select id, order_no, total into oid, ono, tot from orders where client_id=p_client and member_id=auth.uid();
    if oid is not null then return json_build_object('id',oid,'no',ono,'total',tot,'dup',true); end if; end if;
  select delivery_open, delivery_from, delivery_to into dopen, dfrom, dto from app_settings where id=1;
  if not (dopen and (case when dfrom <= dto then ct between dfrom and dto else ct >= dfrom or ct <= dto end)) then raise exception 'delivery closed'; end if;
  select * into a from areas where id=p_area and active and delivery_enabled; if a.id is null then raise exception 'area not available'; end if;
  if char_length(trim(coalesce(p_address,''))) < 5 then raise exception 'bad contact'; end if;
  -- رقم التواصل مطلوب: موبايل مصري صحيح (010/011/012/015). بنحوّله لصيغة 01XXXXXXXXX
  p_phone := regexp_replace(coalesce(p_phone,''),'\D','','g');
  if p_phone like '20%' and char_length(p_phone) = 12 then p_phone := '0' || substr(p_phone,3); end if;
  if char_length(p_phone) = 10 and p_phone like '1%' then p_phone := '0' || p_phone; end if;
  if p_phone !~ '^01[0125][0-9]{8}$' then raise exception 'bad phone'; end if;
  if char_length(coalesce(p_note,'')) > 500 then raise exception 'bad note'; end if;
  if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines) not between 1 and 30 then raise exception 'bad lines'; end if;
  if (select count(*) from orders where member_id=auth.uid() and status in ('new','preparing','on_way')) >= 3 then raise exception 'too many open orders'; end if;
  -- بنحسب كل سطر هنا: القطعة بسعرها، والوزن بسعر الكيلو × الجرامات (لازم يكون من الأوزان اللي الأدمن سمح بيها)
  for l in select * from jsonb_array_elements(p_lines) loop
    select * into m from menu_items where id=(l->>'id')::int and active;
    if m.id is null then raise exception 'bad item'; end if;
    q := coalesce((l->>'qty')::int, 1); g := (l->>'grams')::int;
    if g is not null then
      if m.unit <> 'gram' or m.base_item is not null or q not between 1 and 20 then raise exception 'bad item'; end if;
      if g * q > 50000 then raise exception 'bad item'; end if;
      if not (g = any(m.weight_options) or (m.weight_custom and g >= m.weight_min and g <= 50000 and g % m.weight_step = 0)) then raise exception 'bad weight'; end if;
      lp := round(m.price::numeric * g / m.base_qty)::int * q;
      res := res || jsonb_build_object('id',m.id,'name',m.name,'qty',1,'price',lp,'points',round(m.points::numeric*lp/m.price)::int,'cost',0,'grams',g*q);
    else
      if q not between 1 and 50 then raise exception 'bad item'; end if;
      lp := m.price*q;
      res := res || jsonb_build_object('id',m.id,'name',m.name,'qty',q,'price',m.price,'points',m.points,'cost',m.cost,'grams',null);
    end if;
    sub := sub + lp;
  end loop;
  if sub < a.min_order then raise exception 'below minimum'; end if;
  br := coalesce(a.branch_id, (select id from branches where active order by id limit 1));
  insert into orders(member_id,branch_id,area_id,address,phone,note,subtotal,fee,total,client_id) values (auth.uid(),br,a.id,trim(p_address),trim(p_phone),nullif(trim(coalesce(p_note,'')),''),sub,a.delivery_fee,sub+a.delivery_fee,p_client) returning id, order_no into oid, ono;
  for l in select * from jsonb_array_elements(res) loop
    insert into order_items(order_id,item_id,name,qty,price,points,cost,grams) values (oid,(l->>'id')::int,l->>'name',(l->>'qty')::int,(l->>'price')::int,(l->>'points')::int,(l->>'cost')::numeric,(l->>'grams')::int); end loop;
  return json_build_object('id',oid,'no',ono,'total',sub+a.delivery_fee,'dup',false); end $$;

create or replace function set_order_status(p_id uuid, p_status text, p_method text default 'cash', p_reason text default null) returns void language plpgsql security definer set search_path=public as $$
declare o orders; sh int; iid uuid; pts int:=0; r record; today date := (now() at time zone 'Africa/Cairo')::date; p profiles;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  select * into o from orders where id=p_id for update; if o.id is null then raise exception 'not found'; end if;
  if not ((o.status='new' and p_status in ('preparing','cancelled')) or (o.status='preparing' and p_status in ('on_way','cancelled')) or (o.status='on_way' and p_status in ('delivered','cancelled'))) then raise exception 'bad transition'; end if;
  if p_status='delivered' then
    if p_method not in ('cash','card','instapay') then raise exception 'bad method'; end if;
    select id into sh from shifts where cashier_id=auth.uid() and closed_at is null; if sh is null then raise exception 'no open shift'; end if;
    select coalesce(sum(points*qty),0) into pts from order_items where order_id=o.id;
    insert into invoices(token,created_by,shift_id,expires_at,total,points,claimed_by,claimed_at,points_earned) values (replace(gen_random_uuid()::text,'-',''),auth.uid(),sh,now(),o.total,pts,o.member_id,now(),pts) returning id into iid;
    insert into invoice_items(invoice_id,item_id,name,qty,price,points,cost,grams) select iid,item_id,name,qty,price,points,cost,grams from order_items where order_id=o.id;
    if o.fee > 0 then insert into invoice_items(invoice_id,item_id,name,qty,price,points,cost) values (iid,null,'رسوم توصيل',1,o.fee,0,0); end if;
    if pts > 0 and o.member_id is not null then insert into points_ledger(member_id,delta,reason,invoice_id) values (o.member_id,pts,'invoice',iid); end if;
    if o.member_id is not null then
      select * into p from profiles where id=o.member_id for update;
      if p.last_visit is distinct from today then insert into checkins(member_id,day) values (p.id,today); update profiles set streak = case when p.last_visit = today-1 then p.streak+1 else 1 end, last_visit=today where id=p.id; end if; end if;
    perform pay_invoice(iid, p_method, null);
    update orders set invoice_id=iid, payment_method=p_method where id=o.id;
  end if;
  update orders set status=p_status, cancel_reason=case when p_status='cancelled' then coalesce(p_reason,'من الكاشير') else cancel_reason end, updated_at=now() where id=o.id;
  insert into audit_logs(actor,action,detail) values (auth.uid(),'order_'||p_status,jsonb_build_object('order',o.id,'no',o.order_no)); end $$;


revoke all on function place_order(jsonb,int,text,text,text,uuid), set_order_status(uuid,text,text,text), admin_set_weights(int,int[],boolean,int,int), admin_items(), admin_bulk_pricing(jsonb) from public;
grant execute on function place_order(jsonb,int,text,text,text,uuid), set_order_status(uuid,text,text,text), admin_set_weights(int,int[],boolean,int,int), admin_items(), admin_bulk_pricing(jsonb) to authenticated;
