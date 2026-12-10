"use client";
import { useEffect, useState } from "react";
/* eslint-disable @next/next/no-img-element */
import Icon from "@/components/Icons";
import Sk from "@/components/Skeleton";
import { useCart } from "@/components/Cart";
import WeightSheet from "@/components/WeightSheet";
import { KG } from "@/lib/erp";
import { sb, ar } from "@/lib/supabase";
type It = { id: number; category: string; name: string; price: number; image_url: string | null; unit?: string; base_qty?: number; base_item?: number | null; weight_options?: number[]; weight_custom?: boolean; weight_min?: number; weight_step?: number };
const isW = (i: It) => i.unit === "gram" && !i.base_item && !!i.base_qty;
const clean = (n: string) => n.replace(/\s*-\s*١ كجم$/, "");
export default function Menu() {
  const cart = useCart(); const [items, setItems] = useState<It[] | null>(null); const [pts, setPts] = useState<number | null>(null); const [err, setErr] = useState(false); const [cat, setCat] = useState(""); const [q, setQ] = useState(""); const [find, setFind] = useState(false); const [sheet, setSheet] = useState<It | null>(null);
  useEffect(() => { (async () => {
    const c = new URLSearchParams(location.search).get("cat"); if (c) setCat(c);
    let r: any = await sb.from("menu_items").select("id,category,name,price,image_url,unit,base_qty,base_item,weight_options,weight_custom,weight_min,weight_step").order("id");
    if (r.error) r = await sb.from("menu_items").select("id,category,name,price,image_url").order("id"); // لو تحديث الداتابيز لسه ما اتعملش
    if (r.error) return setErr(true); setItems(r.data);
    const { data: { session } } = await sb.auth.getSession();
    if (session) { const l = await sb.from("points_ledger").select("delta").eq("member_id", session.user.id); if (!l.error) setPts((l.data ?? []).reduce((a, x) => a + x.delta, 0)); }
  })(); }, []);
  if (err) return <main className="px-6 py-20">مقدرناش نحمّل المنيو. <button className="underline font-bold" onClick={() => location.reload()}>جرّب تاني</button></main>;
  if (!items) return <main className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 pt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(k => <Sk key={k} className="h-28 sm:h-64" />)}</main>;
  const cats = Array.from(new Set(items.map(i => i.category))); const cur = cats.includes(cat) ? cat : cats[0]; const shown = q ? items.filter(i => i.name.includes(q)) : items.filter(i => i.category === cur);
  const count = (c: string) => items.filter(i => i.category === c).length;
  const pick = (c: string) => { setCat(c); setQ(""); setFind(false); };
  return (
    <main className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 pt-4 lg:pt-10 pb-36 lg:pb-16 lg:grid lg:grid-cols-[13rem_1fr] lg:gap-12 lg:items-start">
      {/* الأقسام: عمود ثابت على الشاشات الكبيرة */}
      <aside className="hidden lg:block sticky top-8">
        <h1 className="text-3xl font-bold">المنيو</h1>
        <input className="mt-5 w-full" placeholder="دوّر على صنف" value={q} onChange={e => setQ(e.target.value)} aria-label="بحث" />
        <nav className="mt-5 border-t border-line" aria-label="الأقسام">{cats.map(c => <button key={c} onClick={() => pick(c)} aria-current={!q && cur === c ? "true" : undefined} className={`relative w-full flex items-center justify-between py-3 pr-4 border-b border-line text-right font-semibold transition ${!q && cur === c ? "text-brand" : "text-roast hover:text-espresso"}`}>{!q && cur === c && <span className="absolute right-0 top-2 bottom-2 w-[3px] rounded-full bg-brand" />}<span>{c}</span><span className="text-xs num text-roast/70">{ar(count(c))}</span></button>)}</nav>
        {pts !== null && <p className="mt-6 text-sm text-roast num leading-7">رصيدك <b className="text-espresso">{ar(pts)}</b> نقطة، بتساوي <b className="text-espresso">{ar(Math.floor(pts / 10))}</b> جنيه خصم.</p>}
      </aside>

      <div>
        {/* الموبايل: عنوان + شريط أقسام لاصق */}
        <div className="lg:hidden">
          <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">المنيو</h1>{pts !== null && <p className="text-xs font-semibold bg-brand-soft text-brand rounded-md px-3 py-1.5 num">{ar(pts)} نقطة = {ar(Math.floor(pts / 10))} جنيه</p>}</div>
          <div className="sticky top-14 z-20 bg-paper -mx-4 px-4 pt-3 pb-3 border-b border-line">
            <div className="flex gap-2 items-center"><div className="flex gap-2 overflow-x-auto no-scrollbar flex-1">{cats.map(c => <button key={c} onClick={() => pick(c)} className={`shrink-0 px-4 py-2 rounded-lg text-sm font-semibold transition ${!q && cur === c ? "bg-brand text-white" : "bg-white border border-line text-roast"}`}>{c}</button>)}</div>
              <button onClick={() => { setFind(f => !f); setQ(""); }} aria-label="بحث" className="w-10 h-10 rounded-lg bg-white border border-line grid place-items-center shrink-0"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="6" /><path d="M16 16l4 4" /></svg></button></div>
            {find && <input autoFocus className="mt-3 w-full" placeholder="دوّر على مشروبك" value={q} onChange={e => setQ(e.target.value)} />}
          </div>
        </div>
        <div className="hidden lg:flex items-baseline justify-between mb-6"><h2 className="text-2xl font-bold">{q ? `نتايج «${q}»` : cur}</h2><span className="text-sm text-roast num">{ar(shown.length)} صنف</span></div>
        {shown.length === 0 ? <p className="mt-10 text-center text-roast">مفيش نتائج. جرّب كلمة تانية.</p> : <ul className="mt-4 lg:mt-0 grid gap-3 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-8 xl:grid-cols-3 2xl:grid-cols-4">{shown.map(i => { const n = cart.qty(i.id);
          return (
            <li key={i.id} className={i.image_url ? "flex sm:block gap-3 rounded-xl bg-white border border-line p-3 sm:p-0 sm:border-0 sm:bg-transparent" : "flex sm:flex-col rounded-xl bg-white border border-line p-4"}>
              {i.image_url && <div className="w-24 h-24 sm:w-full sm:h-auto sm:aspect-[4/3] shrink-0 overflow-hidden rounded-lg bg-sand"><img src={i.image_url} alt={i.name} loading="lazy" decoding="async" className="w-full h-full object-cover" /></div>}
              <div className={`flex-1 min-w-0 flex flex-col justify-between ${i.image_url ? "sm:mt-3" : "gap-3"}`}>
                <div><p className="font-bold leading-6 sm:text-lg">{isW(i) ? clean(i.name) : i.name}</p>{q && <p className="text-xs text-roast mt-0.5">{i.category}</p>}</div>
                <div className="mt-2 flex items-center justify-between"><p className="text-xl font-bold num">{ar(i.price)}<span className="text-xs font-semibold mr-1">ج{isW(i) ? ` / ${i.base_qty === 1000 ? "كجم" : KG(i.base_qty)}` : ""}</span></p>
                  {isW(i) ? <button onClick={() => setSheet(i)} className="h-10 px-4 bg-brand text-white font-bold hover:bg-brand-deep active:scale-95 transition">{cart.gcount(i.id) > 0 ? `اختار وزن · ${ar(cart.gcount(i.id))}` : "اختار الوزن"}</button> : n === 0 ? <button onClick={() => cart.add({ id: i.id, name: i.name, category: i.category, price: i.price })} aria-label={`ضيف ${i.name}`} className="h-10 px-5 bg-brand text-white font-bold hover:bg-brand-deep active:scale-95 transition">ضيف</button>
                    : <div className="flex items-center border border-brand rounded-lg overflow-hidden" dir="ltr"><button onClick={() => cart.dec(i.id)} aria-label="نقص" className="w-10 h-10 text-lg text-brand hover:bg-brand-soft active:scale-90">−</button><span className="w-8 text-center font-bold num">{ar(n)}</span><button onClick={() => cart.add({ id: i.id, name: i.name, category: i.category, price: i.price })} aria-label="زوّد" className="w-10 h-10 text-lg bg-brand text-white active:scale-90">+</button></div>}</div></div></li>); })}</ul>}
      </div>
      {sheet && <WeightSheet item={{ id: sheet.id, name: clean(sheet.name), price: sheet.price, base_qty: sheet.base_qty!, weight_options: sheet.weight_options ?? [250, 500, 1000], weight_custom: sheet.weight_custom ?? true, weight_min: sheet.weight_min ?? 100, weight_step: sheet.weight_step ?? 50 }} onClose={() => setSheet(null)} onAdd={(g, pack) => { cart.add({ id: sheet.id, name: clean(sheet.name), category: sheet.category, price: pack, g }); setSheet(null); }} />}
    </main>);
}
