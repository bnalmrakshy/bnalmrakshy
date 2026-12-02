"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/ctx";
import Icon from "@/components/Icons";
import { sb, cairoToday } from "@/lib/supabase";
import { M } from "@/lib/erp";
type Go = (s: string, t?: string) => void;
type Row = { ic: any; t: string; d: string; fn: () => void; badge?: number };
const Chev = () => <span className="rotate-180 text-roast/60"><Icon name="chev" size={16} /></span>;
export default function Overview({ go }: { go: Go }) {
  const { branch } = useAdmin(); const [k, setK] = useState<any>(null); const [n, setN] = useState(0); const [a, setA] = useState<any>(null);
  useEffect(() => { const t = cairoToday(); sb.rpc("dashboard_data", { d_from: t, d_to: t, p_shift: null, p_branch: branch ? +branch : null }).then(r => r.data && setK(r.data.kpi));
    sb.from("orders").select("id", { count: "exact", head: true }).eq("status", "new").then(r => setN(r.count ?? 0)); sb.rpc("admin_alerts").then(r => r.data && setA(r.data)); }, [branch]);
  // محتاج انتباه: كل تنبيه سطر لوحده بيقولك إيه المشكلة وبيوديك للمكان اللي تحلها فيه
  const todo: { t: string; d?: string; to: () => void; tone?: boolean }[] = [];
  if (n > 0) todo.push({ t: `${M(n)} طلب توصيل جديد مستني`, d: "ابدأ التحضير أو ارفض الطلب", to: () => go("sales", "orders"), tone: true });
  if (a?.low_stock?.length) todo.push({ t: `${M(a.low_stock.length)} صنف مخزونه قرب يخلص`, d: a.low_stock.slice(0, 3).map((x: any) => x.name).join("، "), to: () => go("stock", "items") });
  if (a?.open_shifts?.length) todo.push({ t: `${M(a.open_shifts.length)} شيفت لسه مفتوح`, d: a.open_shifts.map((x: any) => x.cashier_name).join("، "), to: () => go("sales", "reports") });
  if (a?.cash_diffs?.length) todo.push({ t: "فرق في كاش الخزنة", d: `آخر ٧ أيام: ${a.cash_diffs.slice(0, 2).map((x: any) => `${x.cashier_name} (${Number(x.diff) > 0 ? "+" : ""}${M(x.diff)} ج)`).join("، ")}`, to: () => go("sales", "reports") });
  if (a?.debtors?.length) todo.push({ t: `${M(a.debtors.length)} عميل عليهم مديونية`, d: a.debtors.slice(0, 3).map((x: any) => x.name).join("، "), to: () => go("stock", "parties") });
  if (a?.stale > 0) todo.push({ t: `${M(a.stale)} فاتورة مفتوحة من أكتر من يوم`, d: "لازم تتقفل أو تتلغي", to: () => go("sales", "invoices") });
  const groups: { t: string; rows: Row[] }[] = [
    { t: "البيع اليومي", rows: [
      { ic: "receipt", t: "الكاشير", d: "افتح شيفت وسجّل فواتير", fn: () => (location.href = "/pos") },
      { ic: "bag", t: "طلبات التوصيل", d: "تابع الطلبات وغيّر حالتها", fn: () => go("sales", "orders"), badge: n },
      { ic: "doc", t: "الفواتير", d: "راجع فاتورة أو استرجعها", fn: () => go("sales", "invoices") }] },
    { t: "المنيو والمخزون", rows: [
      { ic: "cup", t: "الأصناف والأسعار", d: "غيّر سعر أو ضيف صنف أو عدّل الكمية", fn: () => go("stock", "items") },
      { ic: "box", t: "استلام بضاعة", d: "سجّل مشتريات من مورّد", fn: () => go("stock", "purchases") },
      { ic: "chart", t: "جرد وتقارير", d: "رصيد كل صنف وحركة المخزون", fn: () => go("sales", "reports") }] },
    { t: "الفلوس", rows: [
      { ic: "wallet", t: "مصروف أو سند", d: "سجّل فلوس داخلة أو خارجة", fn: () => go("acc", "treasury") },
      { ic: "chart", t: "تحليل المبيعات", d: "أكتر الأصناف والأوقات مبيعًا", fn: () => go("sales", "analytics") },
      { ic: "doc", t: "التقارير المالية", d: "أرباح وخسائر وميزانية", fn: () => go("acc", "statements") }] },
    { t: "العملاء", rows: [
      { ic: "people", t: "الأعضاء", d: "دوّر على عميل وعدّل حسابه", fn: () => go("people", "members") },
      { ic: "trophy", t: "مناطق العملاء", d: "فين عملاؤك وأقرب فرع ليهم", fn: () => go("people", "insights") },
      { ic: "bag", t: "ساعات وأسعار التوصيل", d: "افتح أو اقفل التوصيل", fn: () => go("settings", "delivery") }] },
  ];
  return (
    <section className="space-y-10">
      <div className="grid lg:grid-cols-[1.2fr_2fr] gap-6 lg:gap-0 lg:divide-x lg:divide-x-reverse divide-line">
        <div className="lg:pl-8"><p className="text-sm text-roast">مبيعات النهارده</p><p className="mt-1 font-display text-5xl lg:text-6xl font-bold num">{k ? M(k.sales) : "—"}<span className="text-xl font-semibold text-roast mr-2">ج</span></p></div>
        <dl className="grid grid-cols-3 gap-4 lg:pr-8 self-end">{([["فواتير", k ? M(k.count) : "—"], ["ربح تقديري", k ? `${M(k.profit)} ج` : "—"], ["أعضاء جدد", k ? M(k.members) : "—"]] as [string, string][]).map(([l, v]) => <div key={l}><dt className="text-xs text-roast">{l}</dt><dd className="mt-1 text-2xl font-bold num">{v}</dd></div>)}</dl>
      </div>

      <div>
        <h2 className="text-xl font-bold mb-3">محتاج انتباه</h2>
        {!a ? <p className="text-roast">بنجيب البيانات...</p> : todo.length === 0 ? <p className="rounded-lg bg-brand-soft text-brand font-semibold px-5 py-4">كله تمام. مفيش حاجة محتاجة تتعمل دلوقتي.</p> :
          <ul className="border-t border-line">{todo.map(x => <li key={x.t}><button onClick={x.to} className="w-full flex items-center gap-4 py-4 border-b border-line text-right hover:bg-white transition px-1"><span aria-hidden className={`w-2.5 h-2.5 rounded-full shrink-0 ${x.tone ? "bg-brand" : "bg-saffron"}`} /><span className="flex-1 min-w-0"><b className="block">{x.t}</b>{x.d && <span className="block text-sm text-roast truncate">{x.d}</span>}</span><span className="text-sm font-semibold text-brand">افتح</span><Chev /></button></li>)}</ul>}
      </div>

      <div>
        <h2 className="text-xl font-bold mb-5">عايز تعمل إيه؟</h2>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-x-8 gap-y-10">{groups.map(g => <div key={g.t}>
          <h3 className="font-display font-bold text-lg pb-2 border-b-2 border-espresso">{g.t}</h3>
          <ul>{g.rows.map(r => <li key={r.t}><button onClick={r.fn} className="relative w-full flex items-start gap-3 py-3.5 border-b border-line text-right hover:bg-white transition px-1"><span className="mt-0.5 w-9 h-9 shrink-0 rounded-lg bg-brand-soft text-brand grid place-items-center"><Icon name={r.ic} size={19} /></span><span className="flex-1 min-w-0"><b className="block">{r.t}</b><span className="block text-xs text-roast leading-5 mt-0.5">{r.d}</span></span>{!!r.badge && <span className="min-w-6 h-6 px-1.5 rounded-full bg-brand text-white text-xs font-bold grid place-items-center num">{M(r.badge)}</span>}</button></li>)}</ul></div>)}</div>
      </div>
      <Link href="/delivery" className="inline-block text-sm underline text-roast">شاشة التوصيل المبسّطة للكاشير</Link>
    </section>);
}
