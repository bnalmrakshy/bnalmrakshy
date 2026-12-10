"use client";
import { useMemo, useState } from "react";
import { btn, useData } from "@/components/ui";
import { sb } from "@/lib/supabase";
import { M } from "@/lib/erp";
type Ed = { price?: string; cost?: string };
const rnd = (v: number, step: number) => (step > 1 ? Math.round(v / step) * step : Math.round(v));
// التسعير والتكلفة بالجملة: مكلّفني كام، وهبيعه بكام، وكسبي كام. تعدّل أصناف كتير مرة واحدة وتراجعها قبل ما تحفظ.
export default function PricingPanel() {
  const [items, reload, err] = useData(() => sb.rpc("admin_items"), []); const all = items as any[];
  const [ed, setEd] = useState<Record<number, Ed>>({}); const [sel, setSel] = useState<Set<number>>(new Set()); const [catF, setCatF] = useState(""); const [q, setQ] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("markup"); const [val, setVal] = useState("30"); const [round, setRound] = useState("5");
  const byId = useMemo(() => new Map(all.map(i => [i.id, i])), [all]);
  const isDer = (i: any) => !!i.base_item;
  // تكلفة الوحدة المباعة (للكيلو في صنف الكيلو، وللقطعة في الباقي). الأصناف المربوطة بتاخدها من الأساسي.
  const baseUnit = (i: any) => (i.unit === "gram" ? Number(i.cost) * i.base_qty : Number(i.cost));
  const unitCost = (i: any): number => { if (isDer(i)) { const b = byId.get(i.base_item); if (!b) return 0; const bc = ed[b.id]?.cost !== undefined ? +ed[b.id].cost! || 0 : baseUnit(b); return (bc / b.base_qty) * i.base_qty; } return ed[i.id]?.cost !== undefined ? +ed[i.id].cost! || 0 : baseUnit(i); };
  const price = (i: any) => (ed[i.id]?.price !== undefined ? +ed[i.id].price! || 0 : i.price);
  const rows = all.filter(i => (!catF || i.category === catF) && (!q || i.name.includes(q)));
  const dirty = Object.keys(ed).filter(k => { const i = byId.get(+k); if (!i) return false; const e = ed[+k]; return (e.price !== undefined && +e.price !== i.price) || (e.cost !== undefined && !isDer(i) && Math.abs(+e.cost - baseUnit(i)) > 1e-9); });
  const stockCost = all.reduce((a, i) => a + (isDer(i) ? 0 : Math.max(0, i.stock) * Number(i.cost)), 0);
  const stockRetail = all.reduce((a, i) => a + (isDer(i) ? 0 : (i.unit === "gram" ? Math.max(0, i.stock) / i.base_qty : Math.max(0, i.stock)) * price(i)), 0);
  const set = (i: any, k: keyof Ed, v: string) => setEd(o => ({ ...o, [i.id]: { ...o[i.id], [k]: v } }));
  const target = rows.filter(i => sel.has(i.id));
  function apply() {
    const v = +val; if (!Number.isFinite(v) || !target.length) return setMsg(target.length ? "اكتب رقم صح." : "علّم الأصناف اللي عايز تطبّق عليها الأول.");
    const step = +round || 1; const next = { ...ed };
    // التكلفة الأول (عشان سعر البيع بالهامش يتحسب على التكلفة الجديدة)
    if (mode === "cost") target.filter(i => !isDer(i)).forEach(i => { next[i.id] = { ...next[i.id], cost: String(+(unitCost(i) * (1 + v / 100)).toFixed(2)) }; });
    setEd(next);
    const eff = (i: any) => { const d = next[i.id]?.cost; return isDer(i) ? unitCost(i) : d !== undefined ? +d : baseUnit(i); };
    const out = { ...next };
    if (mode === "markup") target.forEach(i => { const c = isDer(i) ? unitCost(i) : eff(i); out[i.id] = { ...out[i.id], price: String(Math.max(1, rnd(c * (1 + v / 100), step))) }; });
    if (mode === "raise") target.forEach(i => { out[i.id] = { ...out[i.id], price: String(Math.max(1, rnd(price(i) * (1 + v / 100), step))) }; });
    setEd(out); setMsg("اتطبّق على " + target.length + " صنف. راجع الأرقام وبعدين دوس «حفظ كل التغييرات».");
  }
  async function save() {
    setBusy(true);
    const rowsOut = dirty.map(k => { const i = byId.get(+k)!; const e = ed[+k]; const uc = e.cost !== undefined ? +e.cost : baseUnit(i); return { id: i.id, price: Math.round(e.price !== undefined ? +e.price : i.price), cost: isDer(i) ? 0 : i.unit === "gram" ? +(uc / i.base_qty).toFixed(4) : +uc.toFixed(2) }; });
    const r = await sb.rpc("admin_bulk_pricing", { p_rows: rowsOut }); setBusy(false);
    if (r.error) return setMsg("تعذّر الحفظ. راجع الأرقام (السعر من ١ لـ ١٠٠٠٠٠)."); setEd({}); setSel(new Set()); setMsg(`اتحفظ ${M(r.data)} صنف.`); reload();
  }
  const cats = Array.from(new Set(all.map(i => i.category)));
  const allSel = rows.length > 0 && rows.every(i => sel.has(i.id));
  return (
    <section>
      <dl className="grid grid-cols-3 gap-4 border-b border-line pb-6">{([["قيمة المخزون بالتكلفة", stockCost], ["لو بعته كله بسعر البيع", stockRetail], ["الربح المتوقع منه", stockRetail - stockCost]] as [string, number][]).map(([l, v]) => <div key={l}><dt className="text-xs text-roast">{l}</dt><dd className="mt-1 font-display text-xl sm:text-3xl font-bold num">{M(Math.round(v))}<span className="text-sm font-semibold text-roast mr-1">ج</span></dd></div>)}</dl>

      <div className="mt-6 rounded-lg border border-line bg-white p-4 space-y-3">
        <p className="font-bold">تعديل بالجملة <span className="font-normal text-sm text-roast">(علّم الأصناف من الجدول وطبّق)</span></p>
        <div className="grid sm:grid-cols-[1.6fr_1fr_1fr_auto] gap-3 items-end text-xs">
          <label>العملية<select className="mt-1 w-full" value={mode} onChange={e => setMode(e.target.value)}><option value="markup">سعر البيع = التكلفة + نسبة ربح</option><option value="raise">زوّد (أو نقّص) سعر البيع بنسبة</option><option value="cost">زوّد (أو نقّص) التكلفة بنسبة</option></select></label>
          <label>النسبة ٪<input type="number" inputMode="decimal" className="mt-1 w-full" value={val} onChange={e => setVal(e.target.value)} /></label>
          <label>قرّب السعر لأقرب<select className="mt-1 w-full" value={round} onChange={e => setRound(e.target.value)}><option value="1">١ جنيه</option><option value="5">٥ جنيه</option><option value="10">١٠ جنيه</option></select></label>
          <button onClick={apply} className={btn + " py-2.5"}>طبّق على المعلّم ({M(target.length)})</button></div></div>

      {(msg || err) && <p role="status" className="mt-3 text-sm font-bold text-caramel">{msg || err}</p>}
      <div className="mt-5 flex flex-wrap gap-2 items-center"><input className="flex-1 min-w-[10rem]" placeholder="دوّر في الأصناف" value={q} onChange={e => setQ(e.target.value)} />
        <select value={catF} onChange={e => setCatF(e.target.value)}><option value="">كل الأقسام</option>{cats.map(c => <option key={c}>{c}</option>)}</select></div>

      <div className="mt-4 hidden md:grid grid-cols-[2rem_1fr_7.5rem_7.5rem_6rem_6rem_8rem] gap-3 px-3 pb-2 text-xs font-semibold text-roast border-b border-line items-end">
        <input type="checkbox" aria-label="تحديد الكل" checked={allSel} onChange={e => setSel(e.target.checked ? new Set([...sel, ...rows.map(i => i.id)]) : new Set([...sel].filter(id => !rows.some(r => r.id === id))))} /><span>الصنف</span><span>مكلّفني (للوحدة)</span><span>هبيعه بـ</span><span>الربح ٪</span><span>الربح (ج)</span><span>مخزون بالتكلفة</span></div>
      <ul>{rows.map(i => { const der = isDer(i), c = unitCost(i), p = price(i), prof = p - c, pct = c > 0 ? (prof / c) * 100 : 0, ch = dirty.includes(String(i.id)), bad = p > 0 && c > 0 && prof <= 0; return (
        <li key={i.id} className={`grid grid-cols-2 md:grid-cols-[2rem_1fr_7.5rem_7.5rem_6rem_6rem_8rem] gap-x-3 gap-y-2 items-center px-3 py-3 border-b border-line ${ch ? "bg-brand-soft" : ""}`}>
          <input type="checkbox" aria-label={`تحديد ${i.name}`} checked={sel.has(i.id)} onChange={e => setSel(s => { const n = new Set(s); e.target.checked ? n.add(i.id) : n.delete(i.id); return n; })} />
          <div className="min-w-0 col-span-1 md:col-span-1"><b className="block truncate">{i.name}</b><span className="text-xs text-roast">{i.category} · {der ? `بيتباع ${M(i.base_qty)} جرام` : i.unit === "gram" ? "بالكيلو" : "بالقطعة"}</span></div>
          <label className="text-xs md:text-[0px]"><span className="md:hidden">مكلّفني</span>{der ? <span className="block mt-1 md:mt-0 font-semibold text-sm num text-roast">{M(c)} <span className="text-[10px]">(من الأساسي)</span></span> : <input type="number" inputMode="decimal" step="0.5" className="mt-1 md:mt-0 w-full text-sm" value={ed[i.id]?.cost ?? String(+baseUnit(i).toFixed(2))} onChange={e => set(i, "cost", e.target.value)} />}</label>
          <label className="text-xs md:text-[0px]"><span className="md:hidden">هبيعه بـ</span><input type="number" inputMode="decimal" className="mt-1 md:mt-0 w-full text-sm" value={ed[i.id]?.price ?? String(i.price)} onChange={e => set(i, "price", e.target.value)} /></label>
          <p className={`text-sm font-bold num ${bad ? "text-caramel" : ""}`}><span className="md:hidden text-xs font-normal text-roast">الربح ٪ </span>{c > 0 ? `${M(Math.round(pct))}٪` : "—"}</p>
          <p className={`text-sm num ${bad ? "text-caramel font-bold" : ""}`}><span className="md:hidden text-xs text-roast">الربح </span>{M(prof)} ج</p>
          <p className="text-sm text-roast num col-span-2 md:col-span-1"><span className="md:hidden text-xs">مخزون بالتكلفة </span>{der ? "—" : `${M(Math.round(Math.max(0, i.stock) * Number(i.cost)))} ج`}</p></li>); })}</ul>
      <div className="sticky bottom-0 -mx-4 lg:mx-0 mt-4 bg-white/95 backdrop-blur border-t border-line px-4 py-3 flex items-center gap-3">
        <span className="flex-1 text-sm">{dirty.length ? <b>{M(dirty.length)} صنف اتغيّر ومتحفظش لسه</b> : <span className="text-roast">مفيش تغييرات.</span>}</span>
        {dirty.length > 0 && <button onClick={() => { setEd({}); setMsg(""); }} className="text-sm underline text-roast">تراجع</button>}
        <button disabled={!dirty.length || busy} onClick={save} className={btn + " px-6"}>{busy ? "لحظة..." : "حفظ كل التغييرات"}</button></div>
    </section>);
}
