-- رقم تواصل مطلوب ورسالة مع طلب التوصيل. شغّله بعد 025.
create or replace function place_order(p_lines jsonb, p_area int, p_address text, p_phone text, p_note text default null, p_client uuid default null) returns json language plpgsql security definer set search_path=public as $$
declare a areas; oid uuid; ono bigint; tot int; sub int:=0; l jsonb; m menu_items; q int; br int; dopen boolean; dfrom time; dto time; ct time := (now() at time zone 'Africa/Cairo')::time;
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

revoke all on function place_order(jsonb,int,text,text,text,uuid) from public;
grant execute on function place_order(jsonb,int,text,text,text,uuid) to authenticated;
