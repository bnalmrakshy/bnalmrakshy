-- كود العميل: العميل بيعرض QR من حسابه، والكاشير هو اللي بيمسحه وقت الحساب. شغّله بعد 022.
create table if not exists member_qr (member_id uuid primary key references profiles on delete cascade, token text unique not null, expires_at timestamptz not null);
alter table member_qr enable row level security;
revoke all on member_qr from anon, authenticated; -- مفيش وصول مباشر: كله من الدوال

-- كود العميل: صالح ١٠ دقايق، وبيتجدّد لوحده لما يفضل أقل من ٥ دقايق
create or replace function my_qr() returns json language plpgsql security definer set search_path=public as $$
declare q member_qr;
begin
  if my_role() is distinct from 'member' then raise exception 'not a member'; end if;
  select * into q from member_qr where member_id=auth.uid();
  if q.member_id is null or q.expires_at < now() + interval '5 minutes' then
    insert into member_qr(member_id,token,expires_at) values (auth.uid(), replace(gen_random_uuid()::text,'-',''), now()+interval '10 minutes')
    on conflict (member_id) do update set token=excluded.token, expires_at=excluded.expires_at returning * into q;
  end if;
  return json_build_object('token',q.token,'expires_at',q.expires_at); end $$;

-- الكاشير بيمسح الكود: بيرجّع اسم العميل ورصيد نقاطه (من غير أي بيانات حساسة) وبيمدّد الكود ١٠ دقايق لحد ما يدفع
create or replace function lookup_member(tok text) returns json language plpgsql security definer set search_path=public as $$
declare q member_qr; p profiles; bal int; rate int;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  select * into q from member_qr where token=tok and expires_at>now();
  if q.member_id is null then raise exception 'invalid member'; end if;
  select * into p from profiles where id=q.member_id and role='member' and not suspended;
  if p.id is null then raise exception 'invalid member'; end if;
  update member_qr set expires_at = greatest(expires_at, now()+interval '10 minutes') where member_id=p.id;
  select coalesce(sum(delta),0) into bal from points_ledger where member_id=p.id;
  select points_per_egp into rate from app_settings where id=1;
  return json_build_object('name',p.display_name,'avatar',p.avatar_url,'balance',bal,'rate',rate); end $$;

-- الدفع مع العميل: بيربط الفاتورة بحسابه، يخصم النقاط لو طلب، يضيف نقاطه والستريك، وبعدين يدفع. كله في عملية واحدة.
create or replace function pay_invoice_member(inv_id uuid, method text, cust int default null, tok text default null, use_points boolean default false) returns json
language plpgsql security definer set search_path=public as $$
declare inv invoices; q member_qr; p profiles; s app_settings; bal int; disc int:=0; paid int; earn int; ns int; r json;
  today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not is_staff() then raise exception 'forbidden'; end if;
  select * into inv from invoices where id=inv_id for update;
  if inv.id is null or inv.status <> 'open' then raise exception 'invoice not open'; end if;
  if inv.claimed_by is not null then raise exception 'already claimed'; end if;
  if inv.created_by is distinct from auth.uid() and not is_admin() then raise exception 'forbidden'; end if;
  select * into q from member_qr where token=tok and expires_at>now();
  if q.member_id is null then raise exception 'invalid member'; end if;
  select * into p from profiles where id=q.member_id and role='member' and not suspended for update;
  if p.id is null then raise exception 'invalid member'; end if;
  select * into s from app_settings where id=1;
  select coalesce(sum(delta),0) into bal from points_ledger where member_id=p.id;
  if use_points then disc := least(bal / s.points_per_egp, inv.total); end if;
  paid := inv.total - disc;
  earn := case when inv.total=0 then 0 else floor(inv.points::numeric*paid/inv.total)::int end;
  update invoices set claimed_by=p.id, claimed_at=now(), discount=disc, points_earned=earn where id=inv.id;
  if disc>0 then insert into points_ledger(member_id,delta,reason,invoice_id) values (p.id,-disc*s.points_per_egp,'redeem',inv.id); end if;
  if earn>0 then insert into points_ledger(member_id,delta,reason,invoice_id) values (p.id,earn,'invoice',inv.id); end if;
  ns := p.streak;
  if p.last_visit is distinct from today then
    ns := case when p.last_visit = today-1 then p.streak+1 else 1 end;
    insert into checkins(member_id,day) values (p.id,today);
    update profiles set streak=ns, last_visit=today where id=p.id;
  end if;
  r := pay_invoice(inv_id, method, cust);
  delete from member_qr where member_id=p.id;
  return json_build_object('paid',(r->>'paid')::int,'earned',earn,'discount',disc,'member',p.display_name,'balance',bal-disc*s.points_per_egp+earn,'streak',ns); end $$;

revoke all on function my_qr(), lookup_member(text), pay_invoice_member(uuid,text,int,text,boolean) from public;
grant execute on function my_qr(), lookup_member(text), pay_invoice_member(uuid,text,int,text,boolean) to authenticated;
