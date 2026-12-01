"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Gate from "@/components/Gate";
import Sk from "@/components/Skeleton";
import { useCart } from "@/components/Cart";
import { PHONE } from "@/lib/config";
import { sb, ar } from "@/lib/supabase";
const STEPS = [["new", "اتسجّل"], ["preparing", "بيتحضّر"], ["on_way", "في الطريق"], ["delivered", "اتسلّم"]];
const OPEN = ["new", "preparing", "on_way"];
function Orders() {
  const cart = useCart(); const [rows, setRows] = useState<any[] | null>(null); const [msg, setMsg] = useState(""); const [eta, setEta] = useState(0);
  const load = useCallback(async () => {
    const r = await sb.from("orders").select("id,order_no,status,total,fee,address,phone,note,created_at,cancel_reason,courier,areas(name),order_items(item_id,name,qty,price)").order("created_at", { ascending: false }).limit(30);
    if (r.error) return setMsg("تعذّر تحميل طلباتك."); setRows(r.data as any[]);
  }, []);
  useEffect(() => { load(); sb.rpc("delivery_status").then(r => r.data && setEta(r.data.eta)); const t = setInterval(load, 12000); return () => clearInterval(t); }, [load]);
  async function cancel(id: string) { if (!confirm("إلغاء الطلب؟")) return; const r = await sb.rpc("cancel_my_order", { p_id: id }); setMsg(r.error ? "مينفعش تلغي الطلب بعد ما بدأ التحضير." : ""); load(); }
  function again(r: any) { r.order_items.forEach((i: any) => i.item_id && cart.add({ id: i.item_id, name: i.name, category: "", price: i.price }, i.qty)); location.href = "/cart"; }
  const active = (rows ?? []).filter(r => OPEN.includes(r.status)), past = (rows ?? []).filter(r => !OPEN.includes(r.status));
  return (
    <main className="mx-auto max-w-lg lg:max-w-3xl px-5 lg:px-8 pt-5 pb-6"><h1 className="text-2xl font-black">طلباتي</h1>
      {msg && <p role="status" className="mt-3 text-caramel font-bold text-sm">{msg}</p>}
      {rows === null ? <div className="mt-4 space-y-3"><Sk className="h-40" /><Sk className="h-24" /></div> : rows.length === 0 ? <div className="mt-8 rounded-2xl border border-line p-8 text-center"><p className="font-black">لسه ماطلبتش توصيل</p><p className="mt-1 text-sm text-roast">اطلب من المنيو ويوصلك لحد البيت.</p><Link href="/menu" className="inline-block mt-4 bg-espresso text-cream font-black px-8 py-3">المنيو</Link></div> : <>
        {active.map(r => { const idx = STEPS.findIndex(s => s[0] === r.status);
          return <section key={r.id} className="mt-4 rounded-2xl border-2 border-espresso bg-white p-4 shadow-card"><div className="flex items-center justify-between"><b className="num">طلب #{ar(r.order_no)}</b><span className="text-xs font-black bg-espresso text-cream rounded-full px-3 py-1">{STEPS[idx][1]}</span></div>
            <div className="mt-4 grid grid-cols-4 gap-1.5">{STEPS.map(([k, l], i) => <div key={k} className="text-center"><div className={`h-1.5 rounded-full ${i <= idx ? "bg-espresso" : "bg-sand"}`} /><p className={`mt-1.5 text-[11px] ${i === idx ? "font-black" : "text-roast"}`}>{l}</p></div>)}</div>
            <p className="mt-4 text-sm font-bold num">{eta ? `الوقت المتوقع: حوالي ${ar(eta)} دقيقة من وقت الطلب` : ""}</p><div className="mt-3 rounded-lg bg-sand p-3 text-sm space-y-1"><p>رقم التواصل: <b dir="ltr" className="num">{r.phone}</b></p>{r.note && <p>رسالتك: {r.note}</p>}</div>{r.courier && r.status === "on_way" && <p className="text-sm mt-1">الدليفري: <b>{r.courier}</b></p>}
            <p className="mt-3 text-sm text-roast">{r.order_items.map((i: any) => `${i.name} × ${ar(i.qty)}`).join("، ")}</p><p className="text-xs text-roast mt-1">{r.areas?.name} — {r.address}</p>
            <p className="mt-3 flex justify-between font-black num"><span>الإجمالي (دفع عند الاستلام)</span><span>{ar(r.total)} ج</span></p>
            <div className="mt-3 flex gap-4 text-sm">{PHONE && <a href={`tel:${PHONE}`} className="underline font-bold">اتصل بالمحل</a>}{r.status === "new" && <button onClick={() => cancel(r.id)} className="underline text-roast">إلغاء الطلب</button>}</div></section>; })}
        {past.length > 0 && <h2 className="mt-8 mb-3 font-black">طلبات سابقة</h2>}
        <ul className="space-y-2.5">{past.map(r => (
          <li key={r.id} className="rounded-2xl border border-line bg-white p-4"><div className="flex justify-between text-sm"><b className="num">طلب #{ar(r.order_no)}</b><span className={r.status === "cancelled" ? "text-caramel font-bold" : "text-roast"}>{r.status === "cancelled" ? "اتلغى" : "اتسلّم"} · {new Date(r.created_at).toLocaleDateString("ar-EG", { timeZone: "Africa/Cairo", dateStyle: "medium" })}</span></div>
            <p className="mt-1 text-sm text-roast">{r.order_items.map((i: any) => `${i.name} × ${ar(i.qty)}`).join("، ")}</p>
            <div className="mt-2 flex items-center justify-between"><b className="num">{ar(r.total)} ج</b><button onClick={() => again(r)} className="text-sm font-bold underline">اطلب تاني</button></div></li>))}</ul></>}
    </main>);
}
export default function Page() { return <Gate>{() => <Orders />}</Gate>; }
