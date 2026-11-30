"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import Counter from "@/components/Counter";
import { sb, ar } from "@/lib/supabase";
import { KG } from "@/lib/erp";
export const QR_PREFIX = "ALM-M:";
type Line = { name: string; qty: number; price: number; grams: number | null };
type NewInv = { id: string; total: number; discount: number; points_earned: number | null; claimed_at: string; invoice_items: Line[] };
// كود العميل + إشعار بالفاتورة أول ما الكاشير يسجّلها
export default function MemberQR({ id, compact = false }: { id: string; compact?: boolean }) {
  const [tok, setTok] = useState<string | null>(null); const [err, setErr] = useState(""); const [inv, setInv] = useState<NewInv | null>(null); const [bal, setBal] = useState(0); const base = useRef<string>("");
  useEffect(() => {
    let stop = false;
    const refresh = async () => { const r = await sb.rpc("my_qr"); if (stop) return; if (r.error) return setErr(r.error.message.includes("not a member") ? "الكود ده للعملاء بس." : "مقدرناش نجيب الكود. اتأكد من النت."); setErr(""); setTok(r.data.token); };
    const watch = async () => {
      const r = await sb.from("invoices").select("id,total,discount,points_earned,claimed_at,invoice_items(name,qty,price,grams)").eq("claimed_by", id).order("claimed_at", { ascending: false }).limit(1);
      const x = (r.data?.[0] ?? null) as NewInv | null; if (!x) return;
      if (base.current === "") { base.current = x.claimed_at; return; }
      if (x.claimed_at > base.current) { base.current = x.claimed_at; const l = await sb.from("points_ledger").select("delta").eq("member_id", id); setBal((l.data ?? []).reduce((a, y) => a + y.delta, 0)); setInv(x); refresh(); navigator.vibrate?.([40, 40, 80]); }
    };
    (async () => { const r = await sb.from("invoices").select("claimed_at").eq("claimed_by", id).order("claimed_at", { ascending: false }).limit(1); base.current = r.data?.[0]?.claimed_at ?? "0"; })();
    refresh(); const a = setInterval(refresh, 60000), b = setInterval(() => document.visibilityState === "visible" && watch(), 3000);
    return () => { stop = true; clearInterval(a); clearInterval(b); };
  }, [id]);
  return (
    <>
      <section className={`rounded-[2rem] bg-white border border-line shadow-card text-center ${compact ? "p-5" : "p-7"}`}>
        <h2 className="font-black text-lg">كود حسابك</h2><p className="mt-1 text-sm text-roast leading-6">اعرض الكود للكاشير وقت الحساب، وهو هيسجّل فاتورتك ونقاطك.</p>
        <div className="mt-4 inline-block rounded-3xl bg-white p-4 border border-line min-h-[212px] min-w-[212px] grid place-items-center">
          {tok ? <QRCodeSVG value={QR_PREFIX + tok} size={compact ? 180 : 220} /> : err ? <p role="alert" className="text-sm text-caramel font-bold max-w-[180px]">{err}</p> : <span className="text-roast text-sm">بنجهّز الكود...</span>}</div>
        <p className="mt-3 text-xs text-roast/70">الكود بيتجدّد لوحده، ومتشاركوش مع حد.</p>
        {!compact && <Link href="/scan" className="mt-3 inline-block text-xs underline text-roast">معاك QR فاتورة؟ امسحه</Link>}
      </section>
      {inv && <div className="fixed inset-0 z-50 bg-espresso/80 grid place-items-center p-5" role="dialog" aria-modal>
        <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden">
          <div className="bg-espresso text-cream p-5 text-center"><p className="text-brass text-sm font-bold">اتسجّلت فاتورتك</p><p className="mt-1 text-5xl font-black num">+<Counter to={inv.points_earned ?? 0} /></p><p className="text-sm text-cream/70">نقطة اتضافت لرصيدك</p></div>
          <div className="p-5 text-sm"><ul className="space-y-1.5">{inv.invoice_items.map((i, k) => <li key={k} className="flex justify-between"><span>{i.name} {i.grams ? `· ${KG(i.grams)}` : `× ${ar(i.qty)}`}</span><span className="num text-roast">{ar(i.price * i.qty)} ج</span></li>)}</ul>
            {inv.discount > 0 && <p className="mt-3 flex justify-between text-caramel font-bold"><span>خصم النقاط</span><span className="num">- {ar(inv.discount)} ج</span></p>}
            <p className="mt-3 pt-3 border-t border-dashed border-roast/30 flex justify-between font-black text-base"><span>الإجمالي</span><span className="num">{ar(inv.total - inv.discount)} ج</span></p>
            <p className="mt-3 rounded-xl bg-sand p-3 flex justify-between font-bold"><span>رصيدك دلوقتي</span><span className="num">{ar(bal)} نقطة</span></p></div>
          <div className="px-5 pb-5 flex gap-2"><button onClick={() => setInv(null)} className="flex-1 bg-espresso text-cream font-black py-3.5">تمام</button><Link href="/history" className="flex-1 border border-espresso font-bold py-3.5 text-center">محفظتي</Link></div></div></div>}
    </>);
}
