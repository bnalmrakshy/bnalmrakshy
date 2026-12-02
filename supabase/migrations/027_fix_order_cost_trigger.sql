-- إصلاح: إرسال طلب التوصيل كان بيفشل لأن دالة التكلفة بتقرأ new.grams وجدول order_items مفيهوش العمود ده.
-- دلوقتي الدالة بتقرأ الجرامات بشكل آمن (لو العمود مش موجود بتتعامل معاه كأنه فاضي). شغّله بعد 026.
create or replace function trg_item_cost() returns trigger language plpgsql security definer set search_path=public as $$
declare g int := nullif(to_jsonb(new)->>'grams','')::int;
begin
  if new.item_id is not null then
    if g is not null then
      select coalesce(b.cost, m.cost) * g into new.cost from menu_items m left join menu_items b on b.id = m.base_item where m.id = new.item_id;
    else new.cost := coalesce(sale_unit_cost(new.item_id), new.cost); end if;
  end if; return new; end $$;
