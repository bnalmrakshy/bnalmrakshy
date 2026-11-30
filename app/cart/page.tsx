"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ItemArt from "@/components/ItemArt";
import Icon from "@/components/Icons";
import { useCart } from "@/components/Cart";
import { sb, ar } from "@/lib/supabase";
const ERR: Record<string, string> = { "area not available": "التوصيل مش متاح للمنطقة دي.", "below minimum": "الطلب أقل من الحد الأدنى للمنطقة دي.", "bad contact": "اكتب العنوان بالتفصيل ورقم موبايل صحيح.", "too many open orders": "عندك ٣ طلبات شغّالة. استنى لحد ما يخلصوا.", "delivery closed": "التوصيل مقفول دلوقتي.", "bad item": "فيه صنف في السلة مبقاش متاح. شيله وجرّب." };
export default function CartPage() {
  const cart = useCart(); const [areas, setAreas] = useState<any[] | null>(null); const [ds, setDs] = useState<any>(null); const [authed, setAuthed] = useState<boolean | null>(null);
  const [f, setF] = useState({ area: "", address: "", phone: "", note: "" }); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState<any>(null); const client = useRef("");
  useEffect(() => {
    client.current = crypto.randomUUID();
    try { setF(x => ({ ...x, phone: localStorage.getItem("ord_phone") ?? "", address: localStorage.getItem("ord_addr") ?? "", area: localStorage.getItem("ord_area") ?? "" })); } catch { /* ignore */ }
    sb.auth.getSession().then(({ data: { session } }) => setAuthed(!!session));
    sb.from("areas").select("id,name,delivery_fee,min_order").eq("delivery_enabled", true).eq("active", true).order("id").then(r => setAreas(r.data ?? []));
    sb.rpc("delivery_status").then(r => setDs(r.data));
  }, []);
  const area = areas?.find(a => String(a.id) === f.area); const fee = area?.delivery_fee ?? 0; const total = cart.total + fee;
  async function send() {
    setBusy(true); setMsg("");
    const r = await sb.rpc("place_order", { p_lines: cart.lines.map(l => ({ id: l.id, qty: l.qty })), p_area: +f.area, p_address: f.address, p_phone: f.phone, p_note: f.note || null, p_client: client.current }); setBusy(false);
    if (r.error) return setMsg(ERR[Object.keys(ERR).find(k => r.error!.message.includes(k)) ?? ""] ?? "حصلت مشكلة، جرّب تاني. لو اتكررت كلّمنا.");
    try { localStorage.setItem("ord_phone", f.phone); localStorage.setItem("ord_addr", f.address); localStorage.setItem("ord_area", f.area); } catch { /* ignore */ }
    cart.clear(); setDone(r.data);
  }
  if (done) return (
    <main className="mx-auto max-w-md px-5 pt-16 text-center"><div className="w-20 h-20 mx-auto rounded-full bg-espresso text-cream grid place-items-center text-4xl">✓</div>
      <h1 className="mt-6 text-2xl font-black">وصلنا طلبك</h1><p className="mt-2 text-roast num">طلب #{ar(done.no)} · {ar(done.total)} ج{ds?.eta ? ` · حوالي ${ar(ds.eta)} دقيقة` : ""}</p>
      <div className="mt-8 space-y-3"><Link href="/orders" className="block bg-espresso text-cream font-black py-4">تابع طلبك</Link><Link href="/menu" className="block border border-line py-3.5 font-bold">رجوع للمنيو</Link></div></main>);
  if (cart.count === 0) return (
    <main className="mx-auto max-w-md px-5 pt-16 text-center"><div className="w-20 h-20 mx-auto rounded-full bg-sand grid place-items-center" aria-hidden><Icon name="bag" size={34} /></div><h1 className="mt-6 text-2xl font-black">السلة فاضية</h1><p className="mt-2 text-roast">اختار من المنيو وضيف اللي يعجبك.</p><Link href="/menu" className="inline-block mt-6 bg-espresso text-cream font-black px-8 py-3.5">المنيو</Link></main>);
  const closed = ds && !ds.open; const can = authed && !closed && f.area && f.address.trim().length >= 5 && f.phone.replace(/\D/g, "").length >= 10 && (!area || cart.total >= area.min_order);
  return (
    <main className="mx-auto max-w-lg lg:max-w-4xl px-5 lg:px-8 pt-5 pb-44 lg:grid lg:grid-cols-[1fr_22rem] lg:gap-8 lg:items-start">
      <div><h1 className="text-2xl font-black">السلة</h1>
        <ul className="mt-4 space-y-3">{cart.lines.map(l => (
          <li key={l.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-card"><ItemArt name={l.name} cat={l.category} size={52} /><span className="flex-1 min-w-0"><span className="block font-bold leading-6 truncate">{l.name}</span><span className="block text-sm text-roast num">{ar(l.price * l.qty)} ج</span></span>
            <div className="flex items-center gap-1 rounded-full bg-sand p-1" dir="ltr"><button onClick={() => cart.dec(l.id)} aria-label="نقص" className="w-8 h-8 rounded-full bg-white text-lg active:scale-90">−</button><span className="w-6 text-center font-black num">{ar(l.qty)}</span><button onClick={() => cart.add(l)} aria-label="زوّد" className="w-8 h-8 rounded-full bg-espresso text-cream text-lg active:scale-90">+</button></div></li>))}</ul>
        <Link href="/menu" className="inline-block mt-3 text-sm font-bold underline">+ ضيف أصناف</Link></div>
      <div className="mt-6 lg:mt-0 space-y-3">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-card space-y-3"><h2 className="font-black">التوصيل</h2>
          {closed && <p className="rounded-xl bg-sand p-3 text-sm font-bold">التوصيل مقفول دلوقتي. بنوصّل من {ds.from} لـ {ds.to}.</p>}
          {authed === false && <p className="rounded-xl bg-sand p-3 text-sm leading-7">سجّل دخولك عشان تكمّل الطلب. <Link href="/login?next=/cart" className="underline font-bold">دخول</Link> · <Link href="/register" className="underline font-bold">حساب جديد</Link></p>}
          {areas && areas.length === 0 ? <p className="text-sm text-roast">التوصيل لسه مش متاح لأي منطقة.</p> : <>
            <select value={f.area} onChange={e => setF({ ...f, area: e.target.value })} className="w-full"><option value="">اختار منطقتك</option>{areas?.map(a => <option key={a.id} value={a.id}>{a.name}{a.delivery_fee ? ` — توصيل ${a.delivery_fee} ج` : ""}</option>)}</select>
            <input placeholder="العنوان بالتفصيل (عمارة، دور، علامة مميزة)" value={f.address} onChange={e => setF({ ...f, address: e.target.value })} className="w-full" />
            <input placeholder="رقم الموبايل" dir="ltr" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} className="w-full" style={{ textAlign: "right" }} />
            <input placeholder="ملاحظات (اختياري)" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} className="w-full" /></>}</div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-card text-sm space-y-1.5"><p className="flex justify-between"><span>الأصناف</span><b className="num">{ar(cart.total)} ج</b></p><p className="flex justify-between"><span>التوصيل</span><b className="num">{area ? `${ar(fee)} ج` : "—"}</b></p>
          <p className="flex justify-between text-lg font-black pt-2 border-t border-line"><span>الإجمالي</span><span className="num">{ar(total)} ج</span></p><p className="text-xs text-roast">الدفع عند الاستلام (كاش أو فيزا أو إنستاباي).{ds?.eta ? ` الوقت المتوقع ${ar(ds.eta)} دقيقة.` : ""}{area?.min_order ? ` أقل طلب ${ar(area.min_order)} ج.` : ""}</p></div>
        {msg && <p role="alert" className="text-caramel font-bold text-sm">{msg}</p>}</div>
      <div className="fixed bottom-[76px] lg:bottom-4 inset-x-0 z-30 px-5"><div className="mx-auto max-w-lg lg:max-w-4xl"><button disabled={busy || !can} onClick={send} className="w-full bg-espresso text-cream font-black py-4 shadow-lg disabled:opacity-40">{busy ? "لحظة..." : `أكّد الطلب · ${ar(total)} ج`}</button></div></div>
    </main>);
}
