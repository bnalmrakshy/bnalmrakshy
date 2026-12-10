"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icons";
import { KG } from "@/lib/erp";
import { useCart } from "@/components/Cart";
import { sb, ar } from "@/lib/supabase";
const ERR: Record<string, string> = { "area not available": "التوصيل مش متاح للمنطقة دي.", "below minimum": "الطلب أقل من الحد الأدنى للمنطقة دي.", "bad contact": "اكتب العنوان بالتفصيل.", "bad phone": "اكتب رقم موبايل صحيح (مثلًا ٠١٠١٢٣٤٥٦٧٨) عشان الدليفري يتصل بيك.", "bad weight": "الوزن ده مش متاح دلوقتي. ارجع للمنيو واختار وزن تاني.", "bad note": "الرسالة طويلة. اختصرها لـ ٥٠٠ حرف.", "too many open orders": "عندك ٣ طلبات شغّالة. استنى لحد ما يخلصوا.", "delivery closed": "التوصيل مقفول دلوقتي.", "bad item": "فيه صنف في السلة مبقاش متاح. شيله وجرّب." };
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
  const toEn = (v: string) => v.replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const digits = toEn(f.phone).replace(/\D/g, ""); const phoneOk = /^(?:20|0)?1[0125]\d{8}$/.test(digits); const phoneNorm = "0" + digits.slice(-10);
  const QUICK = ["من غير سكر", "سكر زيادة", "اتصل بيا قبل ما توصل", "سيبه عند الباب"];
  const addQuick = (t: string) => setF(x => ({ ...x, note: x.note.includes(t) ? x.note : (x.note ? x.note + "، " : "") + t }));
  const area = areas?.find(a => String(a.id) === f.area); const fee = area?.delivery_fee ?? 0; const total = cart.total + fee;
  async function send() {
    setBusy(true); setMsg("");
    const r = await sb.rpc("place_order", { p_lines: cart.lines.map(l => (l.g ? { id: l.id, grams: l.g, qty: l.qty } : { id: l.id, qty: l.qty })), p_area: +f.area, p_address: f.address, p_phone: phoneNorm, p_note: f.note.trim() || null, p_client: client.current }); setBusy(false);
    if (r.error) { const known = ERR[Object.keys(ERR).find(k => r.error!.message.includes(k)) ?? ""]; return setMsg(known ?? `حصلت مشكلة، جرّب تاني. لو اتكررت كلّمنا. (تفاصيل: ${r.error.message})`); }
    try { localStorage.setItem("ord_phone", f.phone); localStorage.setItem("ord_addr", f.address); localStorage.setItem("ord_area", f.area); } catch { /* ignore */ }
    cart.clear(); setDone(r.data);
  }
  if (done) return (
    <main className="mx-auto max-w-md px-5 pt-16 text-center"><div className="w-16 h-16 mx-auto rounded-lg bg-brand-soft text-brand grid place-items-center"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
      <h1 className="mt-6 text-2xl font-bold">وصلنا طلبك</h1><p className="mt-2 text-roast num">طلب #{ar(done.no)} · {ar(done.total)} ج{ds?.eta ? ` · حوالي ${ar(ds.eta)} دقيقة` : ""}</p>
      <div className="mt-8 space-y-3"><Link href="/orders" className="block bg-espresso text-cream font-bold py-4">تابع طلبك</Link><Link href="/menu" className="block border border-line py-3.5 font-bold">رجوع للمنيو</Link></div></main>);
  if (cart.count === 0) return (
    <main className="mx-auto max-w-md px-5 pt-16 text-center"><div className="w-20 h-20 mx-auto rounded-full bg-sand grid place-items-center" aria-hidden><Icon name="bag" size={34} /></div><h1 className="mt-6 text-2xl font-bold">السلة فاضية</h1><p className="mt-2 text-roast">اختار من المنيو وضيف اللي يعجبك.</p><Link href="/menu" className="inline-block mt-6 bg-espresso text-cream font-bold px-8 py-3.5">المنيو</Link></main>);
  const closed = ds && !ds.open; const can = authed && !closed && f.area && f.address.trim().length >= 5 && phoneOk && (!area || cart.total >= area.min_order);
  return (
    <main className="mx-auto max-w-lg lg:max-w-4xl px-5 lg:px-8 pt-5 pb-44 lg:grid lg:grid-cols-[1fr_22rem] lg:gap-8 lg:items-start">
      <div><h1 className="text-2xl font-bold">السلة</h1>
        <ul className="mt-4 space-y-3">{cart.lines.map(l => (
          <li key={l.key} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-card"><span className="flex-1 min-w-0"><span className="block font-bold leading-6 truncate">{l.name}{l.g ? <span className="mr-2 text-sm font-semibold text-brand">{KG(l.g)}</span> : null}</span><span className="block text-sm text-roast num">{ar(l.price * l.qty)} ج</span></span>
            <div className="flex items-center gap-1 rounded-full bg-sand p-1" dir="ltr"><button onClick={() => cart.dec(l.key)} aria-label="نقص" className="w-8 h-8 rounded-full bg-white text-lg active:scale-90">−</button><span className="w-6 text-center font-bold num">{ar(l.qty)}</span><button onClick={() => cart.add(l)} aria-label="زوّد" className="w-8 h-8 rounded-full bg-espresso text-cream text-lg active:scale-90">+</button></div></li>))}</ul>
        <Link href="/menu" className="inline-block mt-3 text-sm font-bold underline">+ ضيف أصناف</Link></div>
      <div className="mt-6 lg:mt-0 space-y-3">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-card space-y-3"><h2 className="font-bold">التوصيل</h2>
          {closed && <p className="rounded-xl bg-sand p-3 text-sm font-bold">التوصيل مقفول دلوقتي. بنوصّل من {ds.from} لـ {ds.to}.</p>}
          {authed === false && <p className="rounded-xl bg-sand p-3 text-sm leading-7">سجّل دخولك عشان تكمّل الطلب. <Link href="/login?next=/cart" className="underline font-bold">دخول</Link> · <Link href="/register" className="underline font-bold">حساب جديد</Link></p>}
          {areas && areas.length === 0 ? <p className="text-sm text-roast">التوصيل لسه مش متاح لأي منطقة.</p> : <>
            <select value={f.area} onChange={e => setF({ ...f, area: e.target.value })} className="w-full"><option value="">اختار منطقتك</option>{areas?.map(a => <option key={a.id} value={a.id}>{a.name}{a.delivery_fee ? ` — توصيل ${a.delivery_fee} ج` : ""}</option>)}</select>
            <input placeholder="العنوان بالتفصيل (عمارة، دور، علامة مميزة)" value={f.address} onChange={e => setF({ ...f, address: e.target.value })} className="w-full" />
            <label className="block text-sm font-bold">رقم الموبايل للتواصل <span className="text-caramel">(مطلوب)</span>
              <input placeholder="01012345678" dir="ltr" inputMode="tel" autoComplete="tel" value={f.phone} onChange={e => setF({ ...f, phone: toEn(e.target.value) })} aria-invalid={!!f.phone && !phoneOk} className="mt-1.5 w-full font-normal" style={{ textAlign: "right" }} />
              {f.phone && !phoneOk ? <span role="alert" className="mt-1 block text-xs font-semibold text-caramel">الرقم مش صحيح. اكتب موبايل مصري من ١١ رقم يبدأ بـ ٠١٠ أو ٠١١ أو ٠١٢ أو ٠١٥.</span> : <span className="mt-1 block text-xs font-normal text-roast">الدليفري هيتصل بيك على الرقم ده لو احتاج.</span>}</label>
            <label className="block text-sm font-bold">رسالة مع الطلب <span className="font-normal text-roast">(اختياري)</span>
              <textarea rows={3} maxLength={500} placeholder="اكتب أي تفاصيل عن طلبك أو عن التوصيل" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} className="mt-1.5 w-full rounded-lg border border-line bg-white p-3 font-normal leading-7" />
              <span className="mt-1.5 flex flex-wrap gap-1.5">{QUICK.map(t => <button type="button" key={t} onClick={() => addQuick(t)} className="px-3 py-1.5 rounded-lg border border-line bg-white text-xs font-semibold text-roast hover:border-brand active:scale-95 transition">+ {t}</button>)}</span></label></>}</div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-card text-sm space-y-1.5"><p className="flex justify-between"><span>الأصناف</span><b className="num">{ar(cart.total)} ج</b></p><p className="flex justify-between"><span>التوصيل</span><b className="num">{area ? `${ar(fee)} ج` : "—"}</b></p>
          <p className="flex justify-between text-lg font-bold pt-2 border-t border-line"><span>الإجمالي</span><span className="num">{ar(total)} ج</span></p><p className="text-xs text-roast">الدفع عند الاستلام (كاش أو فيزا أو إنستاباي).{ds?.eta ? ` الوقت المتوقع ${ar(ds.eta)} دقيقة.` : ""}{area?.min_order ? ` أقل طلب ${ar(area.min_order)} ج.` : ""}</p></div>
        {msg && <p role="alert" className="text-caramel font-bold text-sm">{msg}</p>}</div>
      <div className="fixed bottom-[76px] lg:bottom-4 inset-x-0 z-30 px-5"><div className="mx-auto max-w-lg lg:max-w-4xl"><button disabled={busy || !can} onClick={send} className="w-full bg-espresso text-cream font-bold py-4 shadow-lg disabled:opacity-40">{busy ? "لحظة..." : `أكّد الطلب · ${ar(total)} ج`}</button></div></div>
    </main>);
}
