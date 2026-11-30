-- التوصيل الاحترافي: ساعات وإيقاف التوصيل، منع تكرار الطلب، اسم الدليفري، صور الأصناف، وإصلاح أمني (إخفاء ملح التحليلات). شغّله بعد 019.
alter table app_settings add column if not exists delivery_open boolean not null default true, add column if not exists delivery_from time not null default '10:00', add column if not exists delivery_to time not null default '23:00', add column if not exists delivery_eta_min int not null default 40;
-- إصلاح: app_settings كانت مقروءة بالكامل للعامة (فيها ملح التحليلات). دلوقتي الأعمدة العامة بس.
revoke select on app_settings from anon, authenticated;
grant select (id, points_per_visit, streak_target, points_per_egp, delivery_radius_km, accounting_locked_until, delivery_open, delivery_from, delivery_to, delivery_eta_min) on app_settings to anon, authenticated;

create or replace function delivery_status() returns json language sql stable security definer set search_path=public as $$
  select json_build_object('enabled', delivery_open, 'from', to_char(delivery_from,'HH24:MI'), 'to', to_char(delivery_to,'HH24:MI'), 'eta', delivery_eta_min,
    'open', (delivery_open and (case when delivery_from <= delivery_to then (now() at time zone 'Africa/Cairo')::time between delivery_from and delivery_to
                                     else (now() at time zone 'Africa/Cairo')::time >= delivery_from or (now() at time zone 'Africa/Cairo')::time <= delivery_to end))) from app_settings where id=1 $$;
create or replace function admin_set_delivery(p_open boolean, p_from time, p_to time, p_eta int) returns void language plpgsql security definer set search_path=public as $$
begin if not is_admin() or p_eta < 5 or p_eta > 240 then raise exception 'forbidden'; end if;
  update app_settings set delivery_open=p_open, delivery_from=p_from, delivery_to=p_to, delivery_eta_min=p_eta where id=1;
  insert into audit_logs(actor,action,detail) values (auth.uid(),'set_delivery',jsonb_build_object('open',p_open,'from',p_from,'to',p_to,'eta',p_eta)); end $$;

alter table orders add column if not exists courier text, add column if not exists client_id uuid;
create unique index if not exists orders_client on orders(client_id) where client_id is not null;
create or replace function set_order_courier(p_id uuid, p_name text) returns void language plpgsql security definer set search_path=public as $$
begin if not is_staff() then raise exception 'forbidden'; end if; update orders set courier=nullif(trim(p_name),''), updated_at=now() where id=p_id; end $$;

drop function if exists place_order(jsonb,int,text,text,text);
create or replace function place_order(p_lines jsonb, p_area int, p_address text, p_phone text, p_note text default null, p_client uuid default null) returns json language plpgsql security definer set search_path=public as $$
declare a areas; oid uuid; ono bigint; tot int; sub int:=0; l jsonb; m menu_items; q int; br int; dopen boolean; dfrom time; dto time; ct time := (now() at time zone 'Africa/Cairo')::time;
begin
  if my_role() is distinct from 'member' then raise exception 'not a member'; end if;
  if p_client is not null then select id, order_no, total into oid, ono, tot from orders where client_id=p_client and member_id=auth.uid();
    if oid is not null then return json_build_object('id',oid,'no',ono,'total',tot,'dup',true); end if; end if;
  select delivery_open, delivery_from, delivery_to into dopen, dfrom, dto from app_settings where id=1;
  if not (dopen and (case when dfrom <= dto then ct between dfrom and dto else ct >= dfrom or ct <= dto end)) then raise exception 'delivery closed'; end if;
  select * into a from areas where id=p_area and active and delivery_enabled; if a.id is null then raise exception 'area not available'; end if;
  if char_length(trim(coalesce(p_address,''))) < 5 or char_length(regexp_replace(coalesce(p_phone,''),'\D','','g')) < 10 then raise exception 'bad contact'; end if;
  if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines) not between 1 and 30 then raise exception 'bad lines'; end if;
  if (select count(*) from orders where member_id=auth.uid() and status in ('new','preparing','on_way')) >= 3 then raise exception 'too many open orders'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    q := (l->>'qty')::int; select * into m from menu_items where id=(l->>'id')::int and active;
    if m.id is null or q not between 1 and 50 then raise exception 'bad item'; end if; sub := sub + m.price*q; end loop;
  if sub < a.min_order then raise exception 'below minimum'; end if;
  br := coalesce(a.branch_id, (select id from branches where active order by id limit 1));
  insert into orders(member_id,branch_id,area_id,address,phone,note,subtotal,fee,total,client_id) values (auth.uid(),br,a.id,trim(p_address),trim(p_phone),nullif(trim(coalesce(p_note,'')),''),sub,a.delivery_fee,sub+a.delivery_fee,p_client) returning id, order_no into oid, ono;
  for l in select * from jsonb_array_elements(p_lines) loop
    select * into m from menu_items where id=(l->>'id')::int;
    insert into order_items(order_id,item_id,name,qty,price,points,cost) values (oid,m.id,m.name,(l->>'qty')::int,m.price,m.points,m.cost); end loop;
  return json_build_object('id',oid,'no',ono,'total',sub+a.delivery_fee,'dup',false); end $$;

-- صور الأصناف
alter table menu_items add column if not exists image_url text;
grant select (image_url) on menu_items to anon, authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('menu','menu',true,1048576,array['image/jpeg','image/png','image/webp'])
  on conflict (id) do update set public=true, file_size_limit=1048576, allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists mn_read on storage.objects; drop policy if exists mn_ins on storage.objects; drop policy if exists mn_upd on storage.objects;
create policy mn_read on storage.objects for select using (bucket_id='menu');
create policy mn_ins on storage.objects for insert to authenticated with check (bucket_id='menu' and is_admin());
create policy mn_upd on storage.objects for update to authenticated using (bucket_id='menu' and is_admin()) with check (bucket_id='menu' and is_admin());
create or replace function admin_set_item_image(iid int, url text) returns void language plpgsql security definer set search_path=public as $$
begin if not is_admin() or (url is not null and (url not like 'https://%' or position('/storage/v1/object/public/menu/' in url)=0)) then raise exception 'forbidden'; end if;
  update menu_items set image_url=url where id=iid; end $$;
drop function if exists admin_items();
create function admin_items() returns table(id int, category text, name text, price int, points int, cost numeric, stock int, active boolean, min_stock int, image_url text)
language plpgsql stable security definer set search_path=public as $$
#variable_conflict use_column
begin if not is_admin() then raise exception 'forbidden'; end if;
  return query select m.id,m.category,m.name,m.price,m.points,m.cost,m.stock,m.active,m.min_stock,m.image_url from menu_items m order by m.id; end $$;
drop function if exists popular_items(int);
create function popular_items(lim int default 8) returns table(id int, name text, category text, price int, points int, qty bigint, image_url text)
language sql stable security definer set search_path=public as $$
  select m.id, m.name, m.category, m.price, m.points, sum(ii.qty)::bigint, m.image_url from invoice_items ii join invoices i on i.id=ii.invoice_id join menu_items m on m.id=ii.item_id
  where i.status='paid' and i.paid_at > now() - interval '30 days' and m.active group by m.id order by 6 desc limit least(lim,20) $$;

revoke all on function delivery_status(), admin_set_delivery(boolean,time,time,int), set_order_courier(uuid,text), place_order(jsonb,int,text,text,text,uuid), admin_set_item_image(int,text), admin_items(), popular_items(int) from public;
grant execute on function delivery_status(), popular_items(int) to anon, authenticated;
grant execute on function admin_set_delivery(boolean,time,time,int), set_order_courier(uuid,text), place_order(jsonb,int,text,text,text,uuid), admin_set_item_image(int,text), admin_items() to authenticated;
