"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAdmin } from "@/components/admin/ctx";
import { btn } from "@/components/ui";
import { sb } from "@/lib/supabase";
import { M, METHOD, KG } from "@/lib/erp";
const NEXT: Record<string, [string, string]> = { new: ["preparing", "ابدأ التحضير"], preparing: ["on_way", "خرج للتوصيل"], on_way: ["delivered", "تم التسليم وتحصيل الفلوس"] };
const LAB: Record<string, string> = { new: "جديد", preparing: "بيتحضّر", on_way: "في الطريق", delivered: "اتسلّم", cancelled: "ملغي" };
const STEPS = ["new", "preparing", "on_way", "delivered"];
const mins = (t: string) => Math.max(0, Math.round((Date.now() - +new Date(t)) / 60000));
const ago = (t: string) => { const m = mins(t); return m < 1 ? "دلوقتي" : m < 60 ? `من ${M(m)} د` : `من ${M(Math.floor(m / 60))} س ${M(m % 60)} د`; };
const wa = (p: string) => { const d = p.replace(/\D/g, ""); return `https://wa.me/${d.startsWith("0") ? "2" + d : d}`; };
export default function OrdersPanel() {
  const { branch, branches } = useAdmin(); const [rows, setRows] = useState<any[] | null>(null); const [tab, setTab] = useState("open"); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(""); const [method, setMethod] = useState<Record<string, string>>({}); const [cour, setCour] = useState<Record<string, string>>({}); const [, tick] = useState(0); const prev = useRef(0);
  const load = useCallback(async () => {
    const r = await sb.from("orders").select("id,order_no,status,total,fee,address,phone,note,created_at,branch_id,courier,payment_method,profiles(display_name),areas(name),order_items(name,qty,grams)").order("created_at", { ascending: false }).limit(150);
    if (r.error) return setMsg("تعذّر تحميل الطلبات: " + r.error.message); setRows(r.data as any[]);
  }, []);
  useEffect(() => { load(); const t = setInterval(() => { load(); tick(x => x + 1); }, 8000); const v = () => document.visibilityState === "visible" && load(); document.addEventListener("visibilitychange", v); return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); }; }, [load]);
  const mine = (rows ?? []).filter(r => !branch || String(r.branch_id) === branch);
  const cnt = (s: string[]) => mine.filter(r => s.includes(r.status)).length; const news = cnt(["new"]);
  useEffect(() => { if (news > prev.current) { try { const a = new AudioContext(); [0, .3].forEach(d => { const o = a.createOscillator(); o.connect(a.destination); o.frequency.value = 880; o.start(a.currentTime + d); o.stop(a.currentTime + d + .18); }); setTimeout(() => a.close(), 800); } catch { /* ignore */ } } prev.current = news; }, [news]);
  async function step(r: any, to: string) {
    setMsg(""); setBusy(r.id); const c = (cour[r.id] ?? r.courier ?? "").trim();
    if (c && c !== (r.courier ?? "")) { const k = await sb.rpc("set_order_courier", { p_id: r.id, p_name: c }); if (k.error) { setBusy(""); return setMsg("تعذّر حفظ اسم الدليفري."); } }
    const x = await sb.rpc("set_order_status", { p_id: r.id, p_status: to, p_method: method[r.id] ?? "cash", p_reason: null });
    if (x.error) setMsg(x.error.message.includes("no open shift") ? "افتح الشيفت من شاشة الكاشير الأول، وبعدين سلّم الطلب." : "تعذّر التنفيذ: " + x.error.message);
    setBusy(""); load();
  }
  async function saveCourier(r: any) { const c = (cour[r.id] ?? "").trim(); if (c === (r.courier ?? "")) return; const k = await sb.rpc("set_order_courier", { p_id: r.id, p_name: c }); setMsg(k.error ? "تعذّر حفظ اسم الدليفري." : "اتحفظ اسم الدليفري."); load(); }
  async function cancel(r: any) { const why = prompt("سبب الإلغاء؟"); if (why === null) return; const x = await sb.rpc("set_order_status", { p_id: r.id, p_status: "cancelled", p_method: "cash", p_reason: why || null }); if (x.error) setMsg("تعذّر الإلغاء."); load(); }
  const list = mine.filter(r => (tab === "open" ? ["new", "preparing", "on_way"].includes(r.status) : r.status === tab)).sort((a, b) => tab === "open" ? +new Date(a.created_at) - +new Date(b.created_at) : 0);
  const T: [string, string, number][] = [["open", "الحالية", cnt(["new", "preparing", "on_way"])], ["delivered", "اتسلّمت", cnt(["delivered"])], ["cancelled", "ملغية", cnt(["cancelled"])]];
  const bn = (id: number) => branches.find(b => b.id === id)?.name;
  return (
    <section>
      <div className="grid grid-cols-3 gap-2">{[["new", "جديد"], ["preparing", "بيتحضّر"], ["on_way", "في الطريق"]].map(([k, l]) => <div key={k} className={`rounded-2xl p-3 text-center ${k === "new" && news ? "bg-espresso text-cream" : "bg-sand text-espresso"}`}><p className="text-2xl font-black num">{M(cnt([k]))}</p><p className="text-xs opacity-70">{l}</p></div>)}</div>
      <div className="mt-3 flex gap-2">{T.map(([k, l, n]) => <button key={k} onClick={() => setTab(k)} className={`flex-1 py-3 rounded-xl text-sm font-bold ${tab === k ? "bg-espresso text-cream" : "bg-sand text-roast"}`}>{l} <span className="num opacity-70">({M(n)})</span></button>)}</div>
      {msg && <p role="status" className="mt-3 rounded-xl bg-sand p-3 text-caramel font-bold text-sm">{msg}</p>}
      {rows === null ? <p className="mt-4 text-roast">بنحمّل...</p> : list.length === 0 ? <p className="mt-6 rounded-2xl border border-line p-8 text-center text-roast">مفيش طلبات هنا.</p> :
        <ul className="mt-4 grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">{list.map(r => { const late = ["new", "preparing"].includes(r.status) && mins(r.created_at) > 25, si = STEPS.indexOf(r.status), canC = !!NEXT[r.status]; return (
          <li key={r.id} className={`rounded-2xl border bg-white p-4 shadow-card ${late ? "border-caramel border-2" : r.status === "new" ? "border-espresso border-2" : "border-line"}`}>
            <div className="flex items-center justify-between"><b className="num text-lg">طلب #{M(r.order_no)}</b><span className={`text-xs ${late ? "text-caramel font-black" : "text-roast"}`}>{ago(r.created_at)}{late ? " · اتأخر" : ""}</span></div>
            {si >= 0 && <div className="mt-2 flex items-center gap-1" aria-label={LAB[r.status]}>{STEPS.map((s, k) => <span key={s} className="flex-1"><span className={`block h-1.5 rounded-full ${k <= si ? "bg-espresso" : "bg-line"}`} /><span className={`block mt-1 text-[10px] text-center ${k === si ? "font-black" : "text-roast/60"}`}>{LAB[s]}</span></span>)}</div>}
            <div className="mt-3 flex items-center justify-between gap-2"><p className="font-bold">{r.profiles?.display_name ?? "عميل"}</p>
              <span className="flex gap-1.5"><a href={`tel:${r.phone}`} className="px-3 py-1.5 rounded-lg bg-sand text-xs font-bold num" dir="ltr">{r.phone}</a><a href={wa(r.phone)} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-sand text-xs font-bold">واتساب</a></span></div>
            <p className="text-sm text-roast mt-1.5">{r.areas?.name} — {r.address}</p>{bn(r.branch_id) && branches.length > 1 && <p className="text-xs text-roast/70 mt-0.5">من فرع: {bn(r.branch_id)}</p>}
            {r.note && <div className="mt-3 rounded-lg border-r-4 border-brand bg-brand-soft p-3"><p className="text-xs font-bold text-brand">رسالة العميل</p><p className="mt-1 text-sm leading-6">{r.note}</p></div>}
            <ul className="mt-3 rounded-xl bg-sand/60 p-3 text-sm space-y-1">{r.order_items.map((i: any, k: number) => <li key={k} className="flex justify-between"><span>{i.name}</span><b className="num">{i.grams ? KG(i.grams) : `× ${M(i.qty)}`}</b></li>)}</ul>
            <p className="mt-2 font-black num">{M(r.total)} ج <span className="text-xs font-normal text-roast">(شامل توصيل {M(r.fee)}){r.payment_method ? ` · ${METHOD[r.payment_method]}` : ""}</span></p>
            {(r.status === "preparing" || r.status === "on_way") && <div className="mt-3 flex gap-2"><input className="flex-1" placeholder="اسم الدليفري" value={cour[r.id] ?? r.courier ?? ""} onChange={e => setCour(c => ({ ...c, [r.id]: e.target.value }))} onBlur={() => saveCourier(r)} /></div>}
            {r.status === "delivered" && r.courier && <p className="text-xs mt-1">الدليفري: <b>{r.courier}</b></p>}
            {canC && <div className="mt-3 space-y-2">
              {r.status === "on_way" && <div className="grid grid-cols-3 gap-2">{["cash", "card", "instapay"].map(k => <button key={k} onClick={() => setMethod(m => ({ ...m, [r.id]: k }))} className={`py-2.5 rounded-lg text-sm font-bold ${(method[r.id] ?? "cash") === k ? "bg-espresso text-cream" : "bg-sand text-roast"}`}>{METHOD[k]}</button>)}</div>}
              <div className="flex gap-2"><button disabled={busy === r.id} onClick={() => step(r, NEXT[r.status][0])} className={btn + " flex-1 py-3.5"}>{busy === r.id ? "لحظة..." : NEXT[r.status][1]}</button><button onClick={() => cancel(r)} className="px-4 text-sm underline text-caramel">إلغاء</button></div></div>}
          </li>); })}</ul>}
    </section>);
}
