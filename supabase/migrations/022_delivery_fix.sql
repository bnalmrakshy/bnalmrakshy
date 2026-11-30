-- إصلاحات التوصيل. شغّله بعد 021. آمن يتشغّل أكتر من مرة.
-- ١) اسم الدليفري يتغيّر بس والطلب لسه شغّال
create or replace function set_order_courier(p_id uuid, p_name text) returns void language plpgsql security definer set search_path=public as $$
begin if not is_staff() then raise exception 'forbidden'; end if;
  update orders set courier=nullif(trim(p_name),''), updated_at=now() where id=p_id and status in ('new','preparing','on_way');
  if not found then raise exception 'order closed'; end if; end $$;
-- ٢) فاتورة التوصيل تتسجل على فرع الطلب (مش فرع شيفت الكاشير): الفاتورة والقيد وحركة المخزون
create or replace function trg_order_branch() returns trigger language plpgsql security definer set search_path=public as $$
begin
  update invoices set branch_id=new.branch_id where id=new.invoice_id;
  update journal_entries set branch_id=new.branch_id where source in ('sale','points') and source_id=new.invoice_id::text;
  update stock_moves set branch_id=new.branch_id where ref=new.invoice_id::text and reason='sale';
  return new; end $$;
drop trigger if exists ord_branch on orders;
create trigger ord_branch after update of invoice_id on orders for each row
  when (new.invoice_id is not null and new.branch_id is not null and old.invoice_id is distinct from new.invoice_id) execute function trg_order_branch();
-- ٣) تصحيح الفواتير القديمة
update invoices i set branch_id=o.branch_id from orders o where o.invoice_id=i.id and o.branch_id is not null and i.branch_id is distinct from o.branch_id;
update journal_entries e set branch_id=o.branch_id from orders o where o.invoice_id::text=e.source_id and e.source='sale' and o.branch_id is not null and e.branch_id is distinct from o.branch_id;
update stock_moves s set branch_id=o.branch_id from orders o where o.invoice_id::text=s.ref and s.reason='sale' and o.branch_id is not null and s.branch_id is distinct from o.branch_id;
revoke all on function set_order_courier(uuid,text), trg_order_branch() from public;
grant execute on function set_order_courier(uuid,text) to authenticated;
