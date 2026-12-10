"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import Gate, { Me } from "@/components/Gate";
import { btn } from "@/components/ui";
import { sb, ar } from "@/lib/supabase";
import { METHOD, M, KG } from "@/lib/erp";
import QrScanModal from "@/components/QrScanModal";
import { QR_PREFIX } from "@/components/MemberQR";
type It = { id: number; category: string; name: string; price: number; points: number; stock: number; low: boolean; unit?: string; base_qty?: number; avail_g?: number };
type GL = { key: number; id: number; g: number; price: number; list: number; edited: boolean };
let syncing = false;
type Inv = { id: string; token: string; total: number; points: number; expires_at: string };
const ERR: Record<string, string> = { "no open shift": "افتح الشيفت الأول.", "invoice not open": "الفاتورة دي اتقفلت قبل كده.", "customer required": "اختار العميل للبيع الآجل.", forbidden: "مش مسموح.",
  "claimed invoice pending": "فيه فاتورة العميل مسحها وماتدفعتش. ادفعها الأول.", "Failed to fetch": "مفيش اتصال بالإنترنت.", "bad item": "فيه صنف مش صالح.", "invalid member": "كود العميل انتهى أو مش صالح. اطلب منه يفتح «كودي» وامسحه تاني.", "already claimed": "الفاتورة دي مرتبطة بعميل قبل كده." };
const why = (m: string) => ERR[Object.keys(ERR).find(k => m.includes(k)) ?? ""] ?? "حصلت مشكلة: " + m;
function Pos({ me }: { me: Me }) {
  const [shift, setShift] = useState<any>(undefined); const [items, setItems] = useState<It[]>([]); const [cart, setCart] = useState<Record<number, number>>({});
  const [q, setQ] = useState(""); const [cat, setCat] = useState(""); const [inv, setInv] = useState<Inv | null>(null); const [st, setSt] = useState<any>(null); const [left, setLeft] = useState(0);
  const [mins, setMins] = useState(2); const [method, setMethod] = useState("cash"); const [custs, setCusts] = useState<any[]>([]); const [cust, setCust] = useState(""); const [nc, setNc] = useState({ name: "", phone: "" });
  const [glines, setGlines] = useState<GL[]>([]); const [gm, setGm] = useState<{ i: It; g: string; p: string; edited: boolean; key?: number } | null>(null); const [member, setMember] = useState<any>(null); const [usePts, setUsePts] = useState(false); const [scanning, setScanning] = useState(false); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false); const [openCash, setOpenCash] = useState(""); const [closing, setClosing] = useState(false); const [counted, setCounted] = useState("");
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]); const [branch, setBranch] = useState(""); const [online, setOnline] = useState(true); const [queue, setQueue] = useState<any[]>([]); const [stats, setStats] = useState({ n: 0, sum: 0 }); const [summary, setSummary] = useState<any>(null);
  useEffect(() => { const f = () => setOnline(navigator.onLine); f(); window.addEventListener("online", f); window.addEventListener("offline", f); return () => { window.removeEventListener("online", f); window.removeEventListener("offline", f); }; }, []);
  const loadStats = useCallback(async (sid: number) => { const r = await sb.from("invoices").select("paid_amount").eq("shift_id", sid).eq("status", "paid"); const rows = r.data ?? []; setStats({ n: rows.length, sum: rows.reduce((a: number, x: any) => a + x.paid_amount, 0) }); }, []);
  const loadShift = useCallback(async () => {
    const r = await sb.from("shifts").select("*").eq("cashier_id", me.id).is("closed_at", null).maybeSingle();
    if (r.error) {
      if (!navigator.onLine || /Failed to fetch|NetworkError/i.test(r.error.message)) { try { const c = JSON.parse(localStorage.getItem("pos_shift") ?? "null"); if (c && c.cashier_id === me.id) { setShift(c); setOnline(false); return; } } catch { /* ignore */ } setMsg("مفيش نت، ومفيش شيفت محفوظ على الجهاز. افتح الشيفت وانت أونلاين الأول."); setShift(null); return; }
      setMsg("مشكلة في قراءة الشيفت: " + r.error.message); setShift(null); return; }
    try { if (r.data) localStorage.setItem("pos_shift", JSON.stringify(r.data)); else localStorage.removeItem("pos_shift"); } catch { /* ignore */ }
    setShift(r.data ?? null);
    if (r.data) {
      loadStats(r.data.id);
      const iv = await sb.from("invoices").select("id,token,total,points,expires_at").eq("created_by", me.id).eq("status", "open").order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (iv.data) setInv(cur => cur ?? (iv.data as Inv));
    }
  }, [me.id, loadStats]);
  const loadCusts = useCallback(async () => { const r = await sb.from("customers").select("id,name,phone").order("name"); if (r.error) setMsg("تعذّر تحميل العملاء: " + r.error.message); setCusts(r.data ?? []); }, []);
  useEffect(() => { loadShift(); loadCusts(); sb.from("branches").select("id,name").eq("active", true).order("id").then(r => { setBranches(r.data ?? []); if (r.data?.length === 1) setBranch(String(r.data[0].id)); }); sb.rpc("pos_items").then(r => { if (r.error) { setMsg("تعذّر تحميل الأصناف، بنستخدم النسخة المحفوظة."); try { setItems(JSON.parse(localStorage.getItem("pos_items") ?? "[]")); } catch { /* ignore */ } } else { setItems(r.data ?? []); try { localStorage.setItem("pos_items", JSON.stringify(r.data ?? [])); } catch { /* ignore */ } } }); }, [loadShift, loadCusts]);
  useEffect(() => { if (!inv) return; const t = setInterval(async () => { const r = await sb.from("invoices").select("claimed_at,discount,total,points_earned,status,claimer:claimed_by(display_name)").eq("id", inv.id).single(); if (r.data) setSt(r.data); }, 2500); return () => clearInterval(t); }, [inv]);
  useEffect(() => { if (!inv) return; const t = setInterval(() => setLeft(Math.max(0, Math.round((+new Date(inv.expires_at) - Date.now()) / 1000))), 500); return () => clearInterval(t); }, [inv]);
  const lines = items.filter(i => (cart[i.id] ?? 0) > 0); const byId = (id: number) => items.find(x => x.id === id)!;
  const gPts = (x: GL) => { const it = byId(x.id); return it ? Math.round((it.points * x.price) / it.price) : 0; };
  const total = lines.reduce((a, i) => a + i.price * cart[i.id], 0) + glines.reduce((a, x) => a + x.price, 0); const pts = lines.reduce((a, i) => a + i.points * cart[i.id], 0) + glines.reduce((a, x) => a + gPts(x), 0); const hasAny = lines.length + glines.length > 0;
  const clearCart = () => { setCart(() => ({})); setGlines([]); };
  const listFor = (it: It, g: number) => Math.round((it.price * g) / (it.base_qty || 1));
  function openGram(it: It, x?: GL) { const g = x ? x.g : it.base_qty || 1000; setGm({ i: it, g: String(g), p: String(x ? x.price : listFor(it, g)), edited: x ? x.edited : false, key: x?.key }); }
  function setGrams(v: string) { setGm(m => m && { ...m, g: v, p: m.edited ? m.p : String(listFor(m.i, +v || 0)) }); }
  function saveGram() {
    if (!gm) return; const g = Math.round(+gm.g), price = Math.round(+gm.p), list = listFor(gm.i, g);
    if (!(g >= 1 && g <= 50000) || !(price >= 1)) return setMsg("اكتب الجرامات والسعر صح.");
    const row: GL = { key: gm.key ?? Date.now(), id: gm.i.id, g, price, list, edited: price !== list };
    setGlines(a => gm.key ? a.map(x => x.key === gm.key ? row : x) : [...a, row]); setGm(null); setMsg("");
  }
  const cats = Array.from(new Set(items.map(i => i.category))); const shown = items.filter(i => (!cat || i.category === cat) && (!q || i.name.includes(q)));
  const bump = (id: number, d: number) => setCart(c => ({ ...c, [id]: Math.max(0, Math.min(100, (c[id] ?? 0) + d)) }));
  const base = inv ? inv.total : total; const maxDisc = member ? Math.min(Math.floor(member.balance / member.rate), base) : 0; const memDisc = usePts ? maxDisc : 0; const earnPrev = member ? Math.floor(((inv ? inv.points : pts) * (base - memDisc)) / Math.max(1, base)) : pts;
  const due = inv ? inv.total - (member ? memDisc : st?.discount ?? 0) : 0; const off = !online || busy;
  useEffect(() => { try { setQueue(JSON.parse(localStorage.getItem("pos_queue") ?? "[]")); } catch { /* ignore */ } navigator.serviceWorker?.register("/pos-sw.js", { scope: "/pos" }).catch(() => {}); navigator.storage?.persist?.().catch(() => {}); }, []);
  useEffect(() => {
    if (!online || queue.length === 0 || !shift) return;
    const t = setTimeout(async () => {
      if (syncing) return; syncing = true; const left: any[] = [];
      let down = false;
      for (const s of queue) {
        if (s.err || down) { left.push(s); continue; }
        const r = await sb.rpc("record_offline_sale", { p_client: s.id, p_lines: s.lines, p_method: s.method, p_paid_at: s.at });
        if (r.error) { if (/Failed to fetch|NetworkError/i.test(r.error.message)) { down = true; setOnline(false); left.push(s); } else left.push({ ...s, err: r.error.message }); }
      }
      syncing = false;
      if (left.length !== queue.length || left.some(x => x.err && !queue.find(q => q.id === x.id)?.err)) { try { localStorage.setItem("pos_queue", JSON.stringify(left)); } catch { /* ignore */ } setQueue(left); loadStats(shift.id); }
    }, 1500);
    return () => clearTimeout(t);
  }, [online, queue, shift, loadStats]);
  useEffect(() => { if (online) return; const t = setInterval(async () => { if (!navigator.onLine) return; const r = await sb.from("branches").select("id").limit(1); if (!r.error) { setOnline(true); loadShift(); } }, 8000); return () => clearInterval(t); }, [online, loadShift]);
  const [showQ, setShowQ] = useState(false);
  const saveQ = (n: any[]) => { try { localStorage.setItem("pos_queue", JSON.stringify(n)); } catch { /* ignore */ } setQueue(n); };
  function saveOffline() {
    const s = { id: crypto.randomUUID(), lines: offlineLines(), method: "cash", at: new Date().toISOString(), total, desc: [...lines.map(i => `${i.name} × ${cart[i.id]}`), ...glines.map(x => `${byId(x.id)?.name} ${KG(x.g)}`)].join("، ") }; const n = [...queue, s];
    try { localStorage.setItem("pos_queue", JSON.stringify(n)); } catch { /* ignore */ } setQueue(n); clearCart(); setMsg(`اتحفظ البيع أوفلاين (${M(total)} ج) وهيتبعت أول ما النت يرجع.`);
  }
  async function openShift(e: React.FormEvent) { e.preventDefault(); if (branches.length > 1 && !branch) return setMsg("اختار الفرع."); setBusy(true); const r = await sb.rpc("open_shift", { opening: +openCash || 0, p_branch: branch ? +branch : null }); setBusy(false); if (r.error) return setMsg(why(r.error.message)); setMsg(""); setSummary(null); await loadShift(); }
  async function closeShift(e: React.FormEvent) { e.preventDefault(); setBusy(true); const r = await sb.rpc("close_shift", { counted: +counted || 0 }); setBusy(false); if (r.error) return setMsg(why(r.error.message)); setClosing(false); setShift(null); setInv(null); clearCart(); setMember(null); setSummary(r.data); setMsg(""); }
  const offlineLines = () => [...lines.map(i => ({ id: i.id, qty: cart[i.id], offline_price: i.price })), ...glines.map(x => ({ id: x.id, grams: x.g, price: x.price }))];
  const payload = () => [...lines.map(i => ({ id: i.id, qty: cart[i.id] })), ...glines.map(x => (x.edited ? { id: x.id, grams: x.g, price: x.price } : { id: x.id, grams: x.g }))];
  async function create() {
    setBusy(true); setMsg(""); const r = await sb.rpc("create_invoice", { lines: payload(), mins: member ? 10 : mins }); setBusy(false);
    if (r.error && /Failed to fetch|NetworkError/i.test(r.error.message)) { setOnline(false); return setMsg("النت قطع. تقدر تسجّل البيع كاش أوفلاين من الزرار اللي تحت."); }
    if (r.error) return setMsg(why(r.error.message)); setInv(r.data); setSt(null); setMethod("cash"); setCust("");
  }
  async function onScan(raw: string) {
    setScanning(false); const t = raw.startsWith(QR_PREFIX) ? raw.slice(QR_PREFIX.length) : "";
    if (!/^[a-f0-9]{32}$/i.test(t)) return setMsg("ده مش كود حساب عميل. اطلب منه يفتح «كودي» من التطبيق.");
    const r = await sb.rpc("lookup_member", { tok: t }); if (r.error) return setMsg(why(r.error.message));
    setMember({ ...r.data, tok: t }); setUsePts(false); setMsg("");
  }
  async function pay() {
    if (!inv) return; setBusy(true);
    const r = member ? await sb.rpc("pay_invoice_member", { inv_id: inv.id, method, cust: method === "credit" && cust ? +cust : null, tok: member.tok, use_points: usePts })
      : await sb.rpc("pay_invoice", { inv_id: inv.id, method, cust: method === "credit" && cust ? +cust : null }); setBusy(false);
    if (r.error && /Failed to fetch|NetworkError/i.test(r.error.message)) { setOnline(false); return setMsg("النت قطع قبل ما الدفع يتأكد. اتأكد من الفاتورة لما النت يرجع قبل ما تعيد الدفع."); }
    if (r.error) { if (r.error.message.includes("invalid member")) { setMember(null); setUsePts(false); } return setMsg(why(r.error.message)); }
    setMsg(member ? `تم الدفع: ${M(r.data.paid)} ج (${METHOD[method]}) · ${r.data.member} كسب ${ar(r.data.earned)} نقطة، رصيده ${ar(r.data.balance)}` : `تم الدفع: ${M(r.data.paid)} ج (${METHOD[method]})`);
    setInv(null); setSt(null); clearCart(); setMember(null); setUsePts(false); if (shift) loadStats(shift.id);
  }
  async function cancel() { if (!inv) return; const r = await sb.rpc("cancel_invoice", { inv_id: inv.id }); if (r.error) return setMsg(why(r.error.message)); setInv(null); setSt(null); setMember(null); setUsePts(false); setMsg("اتلغت الفاتورة."); }
  async function addCust() { if (!nc.name.trim()) return; const r = await sb.rpc("add_customer", { p_name: nc.name, p_phone: nc.phone || null }); if (r.error) return setMsg(why(r.error.message)); setNc({ name: "", phone: "" }); await loadCusts(); setCust(String(r.data)); }
  const memberBox = member ? <div className="rounded-2xl bg-espresso text-cream p-3 text-right"><div className="flex items-center justify-between"><div><p className="text-xs text-brass font-bold">عميل المراكشي</p><p className="font-black">{member.name}</p></div><button onClick={() => { setMember(null); setUsePts(false); }} className="text-xs underline text-cream/70">شيل</button></div>
    <p className="mt-1 text-sm num">رصيده {ar(member.balance)} نقطة = {ar(Math.floor(member.balance / member.rate))} ج</p>
    {maxDisc > 0 && <label className="mt-2 flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={usePts} onChange={e => setUsePts(e.target.checked)} />العميل عايز يستبدل نقاطه (خصم {ar(maxDisc)} ج)</label>}</div>
    : <button onClick={() => setScanning(true)} className="w-full border border-espresso py-3 font-semibold hover:bg-sand active:scale-[.98] transition">امسح كود حساب العميل</button>;
  const chip = (a: boolean) => `shrink-0 px-4 py-2 rounded-lg text-sm font-semibold border ${a ? "bg-brand text-white border-brand" : "bg-white text-roast border-line hover:border-brand"}`;
  const banner = !online && <p role="alert" className="mb-3 rounded-xl bg-caramel text-white px-4 py-3 text-sm font-bold">مفيش اتصال بالإنترنت. تقدر تسجّل بيع كاش أوفلاين وهيتبعت لما النت يرجع.</p>;
  if (shift === undefined) return <main className="min-h-[60vh] grid place-items-center text-roast">لحظة...</main>;
  if (!shift) return (
    <main className="mx-auto max-w-md px-5 pt-8"><h1 className="text-3xl font-black">الكاشير</h1>{banner}
      {summary && <div className="mt-4 rounded-3xl bg-espresso text-cream p-5"><p className="font-black text-lg">اتقفل الشيفت</p><p className="text-sm text-cream/70 mt-1 num">{M(summary.count)} فاتورة</p>
        {(summary.by_method ?? []).map((x: any) => <p key={x.method} className="flex justify-between text-sm mt-2"><span>{METHOD[x.method] ?? x.method} ({M(x.n)})</span><b className="num">{M(x.amount)} ج</b></p>)}
        <p className="mt-3 pt-3 border-t border-white/20 flex justify-between text-sm"><span>الفرق في الكاش</span><b className="num">{M(summary.diff)} ج</b></p></div>}
      <p className="text-roast mt-4">افتح الشيفت بتاعك عشان تبدأ تبيع.</p>
      <form onSubmit={openShift} className="mt-4 rounded-3xl bg-sand/60 p-5 space-y-4"><label className="block text-sm font-bold">الكاش اللي في الدُرج دلوقتي (ج)<input type="number" min={0} className="mt-1.5 w-full" value={openCash} onChange={e => setOpenCash(e.target.value)} /></label>
        {branches.length > 1 && <label className="block text-sm font-bold">الفرع<select className="mt-1.5 w-full" value={branch} onChange={e => setBranch(e.target.value)}><option value="">اختار الفرع</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
        <button disabled={off} className={btn + " w-full py-3.5"}>{busy ? "لحظة..." : "افتح الشيفت"}</button></form>
      {msg && <p role="status" className="mt-4 text-caramel font-bold break-words">{msg}</p>}</main>);
  return (
    <main className="mx-auto max-w-[110rem] px-4 lg:px-8 pt-4 pb-28 lg:pb-8">
      {banner}
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap"><p className="font-black">شيفت #{ar(shift.id)} · {me.display_name} <span className="text-xs text-roast font-normal">من {new Date(shift.opened_at).toLocaleTimeString("ar-EG", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" })}</span></p>
        <div className="flex items-center gap-4"><span className="rounded-full bg-sand px-3 py-1.5 text-xs font-bold num">{M(stats.n)} فاتورة · {M(stats.sum)} ج</span>{queue.length > 0 && <button onClick={() => setShowQ(true)} className="rounded-lg bg-caramel text-white px-3 py-1.5 text-xs font-bold num">{M(queue.length)} مستني مزامنة{queue.some(x => x.err) ? " · فيه مشكلة" : ""}</button>}<Link href="/delivery" className="text-sm underline font-bold">التوصيل</Link><button onClick={() => setClosing(true)} className="text-sm underline font-bold">قفل الشيفت</button></div></div>
      {msg && <p role="status" className="mb-3 rounded-xl bg-espresso text-cream px-4 py-3 text-sm font-bold break-words">{msg}</p>}
      <div className="lg:grid lg:grid-cols-[1fr_24rem] xl:grid-cols-[10.5rem_1fr_27rem] lg:gap-6 lg:items-start">
        <nav className="hidden xl:block sticky top-20 border-t border-line" aria-label="الأقسام"><button onClick={() => setCat("")} className={`w-full text-right py-3 pr-3 border-b border-line text-sm font-semibold ${!cat ? "text-brand bg-brand-soft" : "text-roast hover:bg-sand"}`}>الكل</button>{cats.map(c => <button key={c} onClick={() => setCat(c)} className={`w-full text-right py-3 pr-3 border-b border-line text-sm font-semibold ${cat === c ? "text-brand bg-brand-soft" : "text-roast hover:bg-sand"}`}>{c}</button>)}</nav>
        <section>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="دوّر على صنف" />
          <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3 xl:hidden"><button onClick={() => setCat("")} className={chip(!cat)}>الكل</button>{cats.map(c => <button key={c} onClick={() => setCat(c)} className={chip(cat === c)}>{c}</button>)}</div>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 2xl:grid-cols-4 min-[1800px]:grid-cols-5">{shown.map(i => (
            <button key={i.id} disabled={!!inv} onClick={() => i.unit === "gram" ? openGram(i) : bump(i.id, 1)} className="relative rounded-lg border border-line bg-white p-3 text-right min-h-[92px] hover:border-brand active:scale-95 transition disabled:opacity-40">
              <span className="block font-bold text-sm leading-5">{i.name}</span><span className="block mt-1 font-black num">{M(i.price)} ج{i.unit === "gram" && <span className="text-[11px] font-bold text-roast"> / {i.base_qty === 1000 ? "كجم" : KG(i.base_qty)}</span>}</span>{i.low && <span className="block text-[10px] font-bold text-caramel mt-0.5">قرب يخلص ({i.unit === "gram" ? KG(i.avail_g) : M(i.stock)})</span>}
              {(i.unit === "gram" ? glines.filter(x => x.id === i.id).length : cart[i.id] ?? 0) > 0 && <span className="absolute top-2 left-2 min-w-6 h-6 px-1 rounded-full bg-brand text-white text-xs font-black grid place-items-center num">{ar(i.unit === "gram" ? glines.filter(x => x.id === i.id).length : cart[i.id])}</span>}</button>))}</div>
          {items.length === 0 && <p className="mt-6 text-roast">مفيش أصناف. أضفها من المكتب.</p>}
        </section>
        <aside id="pos-cart" className="mt-5 lg:mt-0 scroll-mt-20 lg:sticky lg:top-20 rounded-xl border border-line p-5 bg-white">
          {inv ? <div>
            <div className="flex items-baseline justify-between"><h2 className="font-display font-bold text-xl">الدفع</h2><span className="text-xs text-roast num">إجمالي الفاتورة {M(inv.total)} ج</span></div>
            <div className="mt-4 rounded-lg bg-sand p-5 text-center"><p className="text-sm text-roast">المطلوب من العميل</p><p className="font-display text-5xl font-bold num">{M(due)} <span className="text-lg">ج</span></p></div>
            <section className="mt-5 pt-5 border-t border-line"><h3 className="text-sm font-bold mb-2.5">العميل</h3>
              {member ? <>{memberBox}<p className="mt-2 text-sm font-semibold text-brand num">هيكسب {ar(earnPrev)} نقطة</p></>
                : st?.claimed_at ? <p role="status" className="text-sm font-semibold leading-7">{st.claimer?.display_name ?? "العميل"} مسح الكود{st.discount > 0 ? ` واستخدم نقاطه (خصم ${M(st.discount)} ج)` : ""}. كسب {ar(st.points_earned)} نقطة.</p>
                : <>{memberBox}<details className="mt-3 text-sm"><summary className="cursor-pointer text-roast underline">أو خلّي العميل يمسح QR الفاتورة بنفسه</summary>
                  <div className="mt-3 text-center"><div className="bg-white p-3 inline-block border border-line rounded-lg"><QRCodeSVG value={`${location.origin}/checkin?t=${inv.token}`} size={170} /></div>
                    <p className="mt-2 text-lg font-bold num" dir="ltr">{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</p><p className="text-xs text-roast">{left === 0 ? "الكود انتهى. تقدر تدفع عادي." : "مستني العميل يمسح الكود..."}</p></div></details></>}
            </section>
            <section className="mt-5 pt-5 border-t border-line"><h3 className="text-sm font-bold mb-2.5">طريقة الدفع</h3>
              <div className="grid grid-cols-2 gap-2">{Object.entries(METHOD).map(([k, l]) => <button key={k} onClick={() => setMethod(k)} aria-pressed={method === k} className={`py-3 rounded-lg font-semibold border ${method === k ? "bg-brand text-white border-brand" : "bg-white text-roast border-line hover:border-brand"}`}>{l}</button>)}</div>
              {method === "credit" && <div className="mt-3 space-y-2 text-right"><select value={cust} onChange={e => setCust(e.target.value)} className="w-full"><option value="">اختار العميل</option>{custs.map(c => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}</select>
                <div className="flex gap-2"><input placeholder="عميل جديد" value={nc.name} onChange={e => setNc({ ...nc, name: e.target.value })} /><input placeholder="موبايل" value={nc.phone} onChange={e => setNc({ ...nc, phone: e.target.value })} /><button onClick={addCust} className={btn}>+</button></div></div>}
            </section>
            <button disabled={off} onClick={pay} className={btn + " w-full mt-6 py-4 text-lg"}>{busy ? "لحظة..." : `تأكيد الدفع ${M(due)} ج`}</button>
            {!st?.claimed_at && <button onClick={cancel} disabled={off} className="mt-3 w-full text-sm underline text-roast">إلغاء الفاتورة</button>}
          </div> : <div>
            <div className="flex items-center justify-between"><h2 className="font-display font-bold text-xl">الفاتورة</h2>{hasAny && <button onClick={() => clearCart()} className="text-sm underline text-roast">فضّي</button>}</div>
            {!hasAny ? <p className="mt-4 rounded-lg border border-dashed border-line py-10 text-center text-sm text-roast leading-7">اضغط على أي صنف<br />عشان يتضاف هنا.</p> : <ul className="mt-3 divide-y divide-line">{glines.map(x => (
              <li key={x.key} className="py-3 flex items-center gap-2"><button onClick={() => openGram(byId(x.id), x)} className="flex-1 text-right"><span className="block text-sm font-bold">{byId(x.id)?.name}</span><span className="block text-xs text-roast">{KG(x.g)}{x.edited ? ` · السعر اتعدّل (كان ${M(x.list)})` : ""} · اضغط للتعديل</span></button>
                <span className="w-16 text-left num text-sm font-bold">{M(x.price)}</span><button onClick={() => setGlines(a => a.filter(y => y.key !== x.key))} aria-label="شيل" className="w-8 h-8 border border-line hover:border-espresso">×</button></li>))}{lines.map(i => (
              <li key={i.id} className="py-3 flex items-center gap-2"><span className="flex-1 text-sm font-bold">{i.name}</span>
                <div className="flex items-center gap-2" dir="ltr"><button onClick={() => bump(i.id, -1)} className="w-8 h-8 border border-line hover:border-espresso">−</button><span className="w-5 text-center num">{cart[i.id]}</span><button onClick={() => bump(i.id, 1)} className="w-8 h-8 bg-espresso text-cream">+</button></div>
                <span className="w-16 text-left num text-sm">{M(i.price * cart[i.id])}</span></li>))}</ul>}
            <section className="mt-5 pt-5 border-t border-line"><h3 className="text-sm font-bold mb-1">العميل <span className="font-normal text-roast">(اختياري)</span></h3>{!member && <p className="text-xs text-roast mb-2.5 leading-5">لو عنده حساب في التطبيق، امسح كود حسابه عشان ياخد نقاطه.</p>}{memberBox}</section>
            <section className="mt-5 pt-5 border-t border-line flex items-end justify-between"><div><p className="text-sm text-roast">الإجمالي</p>{memDisc > 0 && <p className="text-xs text-roast num">بعد خصم {M(memDisc)} ج</p>}{member && <p className="text-xs font-semibold text-brand num">هيكسب {ar(earnPrev)} نقطة</p>}</div><p className="font-display text-4xl font-bold num">{M(total - memDisc)} <span className="text-base">ج</span></p></section>
            <button disabled={!hasAny || off} onClick={create} className={btn + " w-full mt-5 py-4 text-lg"}>{busy ? "لحظة..." : "المتابعة للدفع"}</button>
            {!member && <details className="mt-3 text-sm"><summary className="cursor-pointer text-roast">إعدادات كود الفاتورة</summary><div className="mt-2 flex items-center gap-2"><span>مدة الكود:</span>{[1, 2, 5, 10].map(m => <button key={m} onClick={() => setMins(m)} className={`px-3 py-1.5 rounded-lg border ${mins === m ? "bg-brand text-white border-brand" : "border-line"}`}>{ar(m)} د</button>)}</div></details>}
            {!online && <button disabled={!hasAny} onClick={saveOffline} className="w-full mt-3 py-3 border border-espresso font-semibold disabled:opacity-40">سجّل بيع كاش (أوفلاين)</button>}
          </div>}
        </aside>
      </div>
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-line px-4 pt-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] flex items-center gap-3">
        <div className="flex-1 min-w-0"><p className="text-xs text-roast num">{inv ? "فاتورة مفتوحة" : `${ar(lines.reduce((a, i) => a + cart[i.id], 0) + glines.length)} صنف`}</p><p className="font-display text-2xl font-bold num">{M(inv ? due : total - memDisc)} ج</p></div>
        <button onClick={() => document.getElementById("pos-cart")?.scrollIntoView({ behavior: "smooth", block: "start" })} disabled={!inv && !hasAny} className={btn + " px-7 py-3.5"}>{inv ? "للدفع" : "افتح الفاتورة"}</button></div>
      {showQ && <div className="fixed inset-0 z-50 bg-espresso/70 grid place-items-center p-4" role="dialog" aria-modal><div className="bg-white w-full max-w-lg rounded-xl p-5 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between"><h2 className="font-display font-bold text-xl">مبيعات مستنية المزامنة</h2><button onClick={() => setShowQ(false)} className="text-sm underline">إغلاق</button></div>
        <p className="mt-1 text-sm text-roast leading-6">دي مبيعات اتسجّلت وقت ما النت كان قاطع. بتتبعت لوحدها لما النت يرجع. لو واحدة فيها مشكلة هتلاقيها هنا.</p>
        {queue.length === 0 ? <p className="mt-6 text-center text-roast">مفيش حاجة مستنية.</p> : <ul className="mt-4 divide-y divide-line">{queue.map(s => <li key={s.id} className="py-3">
          <div className="flex items-baseline justify-between gap-3"><b className="num">{M(s.total ?? 0)} ج</b><span className="text-xs text-roast num">{new Date(s.at).toLocaleTimeString("ar-EG", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" })}</span></div>
          {s.desc && <p className="text-sm text-roast mt-0.5">{s.desc}</p>}
          {s.err ? <p className="mt-1 text-sm font-semibold text-caramel">السيرفر رفضها: {why(s.err)}</p> : <p className="mt-1 text-xs text-roast">مستنية النت...</p>}
          <div className="mt-2 flex gap-3 text-sm">{s.err && <button onClick={() => saveQ(queue.map(x => x.id === s.id ? { ...x, err: undefined } : x))} className="font-semibold text-brand underline">جرّب تاني</button>}<button onClick={() => { if (confirm("تشيل البيع ده من القايمة؟ مش هيتسجل على السيرفر.")) saveQ(queue.filter(x => x.id !== s.id)); }} className="text-caramel underline">شيل</button></div></li>)}</ul>}
      </div></div>}
      {gm && <div className="fixed inset-0 z-50 bg-espresso/70 grid place-items-end sm:place-items-center" role="dialog" aria-modal><div className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
        <div><h2 className="text-xl font-black">{gm.i.name}</h2><p className="text-xs text-roast num">السعر {M(gm.i.price)} ج لكل {KG(gm.i.base_qty)}{gm.i.avail_g != null ? ` · المتاح ${KG(gm.i.avail_g)}` : ""}</p></div>
        <div className="flex flex-wrap gap-2">{Array.from(new Set([100, 250, 500, 1000, gm.i.base_qty || 1000])).sort((a, b) => a - b).map(g => <button key={g} onClick={() => setGrams(String(g))} className={chip(+gm.g === g)}>{KG(g)}</button>)}</div>
        <label className="block text-sm font-bold">الوزن بالجرام<input type="number" inputMode="numeric" min={1} className="mt-1.5 w-full text-lg" value={gm.g} onChange={e => setGrams(e.target.value)} />{+gm.g >= 1000 && <span className="text-xs text-roast font-normal">= {KG(+gm.g)}</span>}</label>
        <label className="block text-sm font-bold">السعر اللي هتحاسب بيه (ج)<input type="number" inputMode="numeric" min={1} className="mt-1.5 w-full text-lg" value={gm.p} onChange={e => setGm({ ...gm, p: e.target.value, edited: true })} /></label>
        {+gm.p !== listFor(gm.i, +gm.g || 0) && <p className="text-xs text-caramel font-bold num">السعر المحسوب {M(listFor(gm.i, +gm.g || 0))} ج، وأنت غيّرته. التعديل بيتسجل.<button onClick={() => setGm({ ...gm, p: String(listFor(gm.i, +gm.g || 0)), edited: false })} className="mr-2 underline">رجّعه</button></p>}
        {msg && <p className="text-caramel text-sm font-bold">{msg}</p>}
        <div className="flex gap-3"><button onClick={saveGram} className={btn + " flex-1 py-3.5"}>{gm.key ? "حفظ" : "إضافة للفاتورة"}</button><button onClick={() => { setGm(null); setMsg(""); }} className="flex-1 border border-espresso py-3.5 font-bold">إلغاء</button></div></div></div>}
      {scanning && <QrScanModal title="امسح كود العميل" hint="اطلب منه يفتح «كودي» في التطبيق" onResult={onScan} onClose={() => setScanning(false)} />}
      {closing && <div className="fixed inset-0 z-50 bg-espresso/70 grid place-items-center p-6" role="dialog" aria-modal><form onSubmit={closeShift} className="bg-white p-6 w-full max-w-sm space-y-4 rounded-3xl">
        <h2 className="text-xl font-black">قفل الشيفت</h2>{inv && <p className="text-xs text-roast">فيه فاتورة مفتوحة، هتتلغي لو محدش مسحها.</p>}<label className="block text-sm font-bold">عدّ الكاش اللي في الدُرج واكتب المبلغ (ج)<input type="number" min={0} className="mt-1.5 w-full" value={counted} onChange={e => setCounted(e.target.value)} /></label>
        {msg && <p className="text-caramel text-sm font-bold">{msg}</p>}<div className="flex gap-3"><button disabled={off} className={btn + " flex-1"}>قفل</button><button type="button" onClick={() => { setClosing(false); setMsg(""); }} className="flex-1 border border-espresso py-2.5">إلغاء</button></div></form></div>}
    </main>);
}
export default function Page() { return <Gate need="staff">{me => <Pos me={me} />}</Gate>; }
