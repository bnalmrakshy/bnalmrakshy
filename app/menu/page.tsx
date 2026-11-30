"use client";
import { useEffect, useState } from "react";
/* eslint-disable @next/next/no-img-element */
import ItemArt from "@/components/ItemArt";
import Icon from "@/components/Icons";
import Sk from "@/components/Skeleton";
import { useCart } from "@/components/Cart";
import { sb, ar } from "@/lib/supabase";
type It = { id: number; category: string; name: string; price: number; image_url: string | null };
export default function Menu() {
  const cart = useCart(); const [items, setItems] = useState<It[] | null>(null); const [pts, setPts] = useState<number | null>(null); const [err, setErr] = useState(false); const [cat, setCat] = useState(""); const [q, setQ] = useState(""); const [find, setFind] = useState(false);
  useEffect(() => { (async () => {
    const c = new URLSearchParams(location.search).get("cat"); if (c) setCat(c);
    const r = await sb.from("menu_items").select("id,category,name,price,image_url").order("id"); if (r.error) return setErr(true); setItems(r.data);
    const { data: { session } } = await sb.auth.getSession();
    if (session) { const l = await sb.from("points_ledger").select("delta").eq("member_id", session.user.id); if (!l.error) setPts((l.data ?? []).reduce((a, x) => a + x.delta, 0)); }
  })(); }, []);
  if (err) return <main className="px-6 py-20">مقدرناش نحمّل المنيو. <button className="underline font-bold" onClick={() => location.reload()}>جرّب تاني</button></main>;
  if (!items) return <main className="mx-auto max-w-lg px-5 pt-5 space-y-3"><Sk className="h-12" />{[0, 1, 2, 3].map(k => <Sk key={k} className="h-28" />)}</main>;
  const cats = Array.from(new Set(items.map(i => i.category))); const cur = cats.includes(cat) ? cat : cats[0]; const shown = q ? items.filter(i => i.name.includes(q)) : items.filter(i => i.category === cur);
  return (
    <main className="mx-auto max-w-lg lg:max-w-5xl px-5 lg:px-8 pt-4 pb-36">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-black">المنيو</h1>{pts !== null && <p className="text-xs font-bold bg-sand rounded-full px-3 py-1.5 num">{ar(pts)} نقطة = {ar(Math.floor(pts / 10))} جنيه</p>}</div>
      <div className="sticky top-14 z-20 bg-white -mx-5 px-5 lg:-mx-8 lg:px-8 pt-3 pb-3 border-b border-line">
        <div className="flex gap-2 items-center"><div className="flex gap-2 overflow-x-auto no-scrollbar flex-1">{cats.map(c => <button key={c} onClick={() => { setCat(c); setQ(""); setFind(false); }} className={`shrink-0 px-4 py-2 rounded-full text-sm font-bold transition ${!q && cur === c ? "bg-espresso text-cream" : "bg-sand text-roast"}`}>{c}</button>)}</div>
          <button onClick={() => { setFind(f => !f); setQ(""); }} aria-label="بحث" className="w-10 h-10 rounded-full bg-sand grid place-items-center shrink-0"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="6" /><path d="M16 16l4 4" /></svg></button></div>
        {find && <input autoFocus className="mt-3 w-full" placeholder="دوّر على مشروبك" value={q} onChange={e => setQ(e.target.value)} />}
      </div>
      {shown.length === 0 ? <p className="mt-8 text-center text-roast">مفيش نتائج.</p> : <ul className="mt-4 grid gap-3 lg:grid-cols-2">{shown.map(i => { const n = cart.qty(i.id);
        return (
          <li key={i.id} className="flex gap-3 rounded-2xl border border-line bg-white p-3 shadow-card">
            {i.image_url ? <img src={i.image_url} alt={i.name} className="w-24 h-24 rounded-xl object-cover bg-sand shrink-0" /> : <ItemArt name={i.name} cat={i.category} size={96} />}
            <div className="flex-1 min-w-0 flex flex-col justify-between"><div><p className="font-black leading-6">{i.name}</p><p className="text-xs text-roast mt-0.5">{i.category}</p></div>
              <div className="flex items-center justify-between"><p className="text-xl font-black num">{ar(i.price)}<span className="text-xs font-bold mr-1">ج</span></p>
                {n === 0 ? <button onClick={() => cart.add({ id: i.id, name: i.name, category: i.category, price: i.price })} aria-label={`ضيف ${i.name}`} className="w-10 h-10 rounded-full bg-espresso text-cream text-2xl leading-none active:scale-90 transition">+</button>
                  : <div className="flex items-center gap-1 rounded-full bg-sand p-1" dir="ltr"><button onClick={() => cart.dec(i.id)} aria-label="نقص" className="w-8 h-8 rounded-full bg-white text-lg active:scale-90">−</button><span className="w-6 text-center font-black num">{ar(n)}</span><button onClick={() => cart.add({ id: i.id, name: i.name, category: i.category, price: i.price })} aria-label="زوّد" className="w-8 h-8 rounded-full bg-espresso text-cream text-lg active:scale-90">+</button></div>}</div></div></li>); })}</ul>}
    </main>);
}
