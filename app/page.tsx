"use client";
import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Avatar from "@/components/Avatar";
import Counter from "@/components/Counter";
import CupArt from "@/components/CupArt";
import Icon from "@/components/Icons";
import ItemArt from "@/components/ItemArt";
import Sk from "@/components/Skeleton";
import { useCart } from "@/components/Cart";
import { LEVELS } from "@/lib/config";
import { sb, ar } from "@/lib/supabase";
type It = { id: number; name: string; category: string; price: number; image_url: string | null };
type Row = { rk: number; display_name: string; points: number; is_me: boolean; avatar_url: string | null };
type Br = { id: number; name: string; address: string | null; maps_url: string | null };
const greet = () => { const h = +new Intl.DateTimeFormat("en", { hour: "numeric", hour12: false, timeZone: "Africa/Cairo" }).format(new Date()); return h < 12 ? "صباح الخير" : h < 18 ? "نهارك سعيد" : "مساء الخير"; };
const ST: Record<string, string> = { new: "اتسجّل", preparing: "بيتحضّر", on_way: "في الطريق" };
const MEDAL = ["bg-[#C9A24B] text-white", "bg-[#A9A9A9] text-white", "bg-[#B07B52] text-white"];
const rise = (i = 0) => ({ initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-40px" }, transition: { duration: .45, delay: i * .06 } });
const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <section className={`rounded-3xl border border-line bg-white shadow-card ${className}`}>{children}</section>;
const H = ({ t, to, l }: { t: string; to?: string; l?: string }) => <div className="flex items-end justify-between mb-3"><h2 className="font-black text-xl">{t}</h2>{to && <Link href={to} className="text-sm font-bold text-brass">{l ?? "الكل"} ←</Link>}</div>;
export default function Home() {
  const cart = useCart(); const [me, setMe] = useState<{ display_name: string; role: string; avatar_url: string | null } | null>(null); const [pts, setPts] = useState(0); const [earned, setEarned] = useState(0); const [ready, setReady] = useState(false);
  const [top, setTop] = useState<Row[] | null>(null); const [pop, setPop] = useState<It[]>([]); const [cats, setCats] = useState<{ name: string; item: It; n: number }[]>([]); const [ord, setOrd] = useState<any>(null); const [ds, setDs] = useState<any>(null); const [brs, setBrs] = useState<Br[]>([]);
  useEffect(() => { (async () => {
    sb.rpc("get_league", { period: "week", lim: 3 }).then(r => setTop(r.data ?? [])); sb.rpc("delivery_status").then(r => setDs(r.data));
    sb.from("branches").select("id,name,address,maps_url").eq("active", true).order("id").then(r => setBrs((r.data ?? []) as Br[]));
    sb.from("menu_items").select("id,name,category,price,image_url").order("id").then(r => { const all = (r.data ?? []) as It[]; const m = new Map<string, { item: It; n: number }>(); all.forEach(i => { const c = m.get(i.category); if (c) c.n++; else m.set(i.category, { item: i, n: 1 }); }); setCats(Array.from(m, ([name, v]) => ({ name, item: v.item, n: v.n })));
      sb.rpc("popular_items", { lim: 8 }).then(p => setPop(!p.error && p.data?.length ? p.data : all.slice(0, 8))); });
    const { data: { session } } = await sb.auth.getSession();
    if (session) {
      const p = await sb.from("profiles").select("display_name,role,avatar_url").eq("id", session.user.id).single(); if (p.data) setMe(p.data);
      const l = await sb.from("points_ledger").select("delta,reason").eq("member_id", session.user.id); const rows = l.data ?? []; setPts(rows.reduce((a, x) => a + x.delta, 0)); setEarned(rows.filter(x => x.reason === "invoice").reduce((a, x) => a + x.delta, 0));
      const o = await sb.from("orders").select("id,order_no,status,total").in("status", ["new", "preparing", "on_way"]).order("created_at", { ascending: false }).limit(1); setOrd(o.data?.[0] ?? null);
    }
    setReady(true);
  })(); }, []);
  const staff = !!me && me.role !== "member"; const lvl = [...LEVELS].reverse().find(l => earned >= l.min)!; const nxt = LEVELS.find(l => l.min > earned);
  const acts: { href: string; icon: any; t: string; s: string }[] = me && !staff
    ? [{ href: "/menu", icon: "cup", t: "المنيو", s: "اطلب دلوقتي" }, { href: "/code", icon: "qr", t: "كودي", s: "اعرضه للكاشير" }, { href: "/history", icon: "wallet", t: "محفظتي", s: "نقاطك وفواتيرك" }, { href: "/leaderboard", icon: "trophy", t: "الدوري", s: "ترتيبك" }]
    : [{ href: "/menu", icon: "cup", t: "المنيو", s: "كل الأصناف" }, { href: "/menu", icon: "bag", t: "توصيل", s: "لحد البيت" }, { href: "/leaderboard", icon: "trophy", t: "الدوري", s: "أكتر العملاء" }, { href: me ? "/pos" : "/register", icon: me ? "receipt" : "user", t: me ? "الكاشير" : "حساب جديد", s: me ? "لوحة التشغيل" : "ابدأ مجانًا" }];
  return (
    <main className="mx-auto max-w-6xl px-4 lg:px-8 pt-4 pb-10 space-y-8">
      <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }} className="hero-bg grain relative overflow-hidden rounded-[2rem] text-cream shadow-card">
        <div className="relative z-10 grid lg:grid-cols-5 items-center gap-2 p-6 lg:p-10">
          <div className="lg:col-span-3">
            <p className="text-brass text-sm font-bold">{greet()}</p>
            <h1 className="mt-1 text-3xl lg:text-4xl font-black leading-tight">{me ? me.display_name : "أهلًا بيك في المراكشي"}</h1>
            {!ready ? <Sk className="mt-6 h-32 bg-white/10" /> : staff ? <><p className="mt-3 text-cream/70">لوحة التشغيل جاهزة.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/pos" className="bg-white text-espresso font-black px-7 py-3.5 active:scale-95 transition">الكاشير</Link><Link href="/delivery" className="border border-white/30 font-bold px-7 py-3.5 active:scale-95 transition">التوصيل</Link><Link href="/office" className="border border-white/30 font-bold px-7 py-3.5 active:scale-95 transition">المكتب</Link></div></>
              : me ? <>
                <div className="mt-5 flex items-end justify-between gap-3"><div><p className="text-cream/60 text-sm">رصيد نقاطك</p><p className="mt-1 text-6xl font-black leading-none"><Counter to={pts} /></p><p className="mt-2 text-sm text-brass num">= {ar(Math.floor(pts / 10))} جنيه خصم على طلبك</p></div><span className="text-xs font-black bg-white/10 backdrop-blur rounded-full px-3.5 py-1.5 ring-1 ring-white/15">{lvl.n}</span></div>
                {nxt && <div className="mt-5 max-w-md"><div className="h-2 rounded-full bg-white/15 overflow-hidden"><motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(100, ((earned - lvl.min) / (nxt.min - lvl.min)) * 100)}%` }} transition={{ duration: 1, delay: .3 }} className="h-full rounded-full bg-gradient-to-l from-brass to-[#E0B48A]" /></div><p className="mt-1.5 text-xs text-cream/60 num">فاضل {ar(nxt.min - earned)} نقطة لمستوى {nxt.n}</p></div>}</>
              : <><p className="mt-3 text-lg text-cream/80 leading-8">كل طلب بيكسّبك نقط، وكل <b className="text-brass">١٠ نقط = ١ جنيه</b> خصم.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/register" className="bg-white text-espresso font-black px-8 py-3.5 active:scale-95 transition">ابدأ مجانًا</Link><Link href="/login" className="border border-white/30 font-bold px-8 py-3.5 active:scale-95 transition">دخول</Link></div></>}
          </div>
          <div className="hidden lg:block lg:col-span-2 max-w-[260px] mx-auto"><CupArt /></div>
        </div>
        <div aria-hidden className="absolute -bottom-16 -left-10 w-64 h-64 rounded-full bg-brass/20 blur-3xl" />
      </motion.section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{acts.map((a, i) => <motion.div key={a.t} {...rise(i)}><Link href={a.href} className="flex items-center gap-3 rounded-2xl border border-line bg-white shadow-card p-4 active:scale-[.97] hover:border-brass transition"><span className="w-12 h-12 shrink-0 rounded-2xl bg-sand text-roast grid place-items-center"><Icon name={a.icon} size={24} /></span><span><b className="block text-sm lg:text-base">{a.t}</b><span className="block text-xs text-roast">{a.s}</span></span></Link></motion.div>)}</div>

      <div className="grid lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 space-y-4">
          {ord && <Link href="/orders" className="block rounded-3xl border-2 border-espresso bg-white p-5 shadow-card"><div className="flex items-center justify-between"><b className="num">طلب #{ar(ord.order_no)}</b><span className="text-xs font-black bg-espresso text-cream rounded-full px-3 py-1">{ST[ord.status]}</span></div><p className="mt-2 text-sm text-roast">تابع طلبك لحد ما يوصلك ←</p></Link>}
          <Card className="p-5"><div className="flex items-center gap-3"><span className="w-12 h-12 rounded-2xl bg-sand grid place-items-center"><Icon name="bag" size={24} /></span><div className="flex-1"><p className="font-black flex items-center gap-2">توصيل لحد البيت{ds?.open && <span className="live-dot" aria-hidden />}</p><p className="text-xs text-roast mt-0.5">{ds ? (ds.open ? `شغّال${ds.eta ? ` · حوالي ${ar(ds.eta)} دقيقة` : ""}` : `مقفول دلوقتي · من ${ds.from} لـ ${ds.to}`) : "..."}</p></div><Link href="/menu" className="bg-espresso text-cream text-sm font-black px-5 py-2.5 active:scale-95 transition">اطلب</Link></div></Card>
        </div>
        <Card className="lg:col-span-3 p-5"><H t="دوري الأسبوع" to="/leaderboard" />
          {top === null ? <Sk className="h-28" /> : top.length === 0 ? <p className="text-sm text-roast py-4">لسه فاضي. أول فاتورة تحطك في الصدارة.</p> :
            <ol className="grid sm:grid-cols-3 gap-3">{top.map((r, i) => <li key={r.rk} className={`rounded-2xl p-4 text-center ${r.is_me ? "bg-espresso text-cream" : "bg-sand"}`}><span className={`mx-auto mb-2 w-7 h-7 rounded-full grid place-items-center text-xs font-black num ${MEDAL[i] ?? "bg-line"}`}>{ar(r.rk)}</span><div className="flex justify-center"><Avatar url={r.avatar_url} size={44} /></div><p className="mt-2 text-sm font-black truncate">{r.display_name}</p><p className={`text-xs num ${r.is_me ? "text-brass" : "text-roast"}`}>{ar(r.points)} نقطة</p></li>)}</ol>}</Card>
      </div>

      {cats.length > 0 && <section><H t="الأقسام" to="/menu" l="المنيو كله" />
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 snap-x">{cats.map((c, i) => <motion.div key={c.name} {...rise(i)} className="shrink-0 snap-start"><Link href={`/menu?cat=${encodeURIComponent(c.name)}`} className="tile-img relative block w-36 h-44 rounded-3xl overflow-hidden bg-sand active:scale-95 transition shadow-card">
          {c.item.image_url ? <img src={c.item.image_url} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-sand to-line"><ItemArt name={c.item.name} cat={c.item.category} size={72} /></span>}
          <span className="absolute z-10 bottom-3 right-3 left-3 text-cream"><b className="block text-sm leading-5">{c.name}</b><span className="text-[11px] text-cream/70 num">{ar(c.n)} صنف</span></span></Link></motion.div>)}</div></section>}

      {pop.length > 0 && <section><H t="الأكتر طلبًا" to="/menu" l="المنيو كله" />
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 snap-x">{pop.map((i, k) => <motion.div key={i.id} {...rise(k)} className="shrink-0 snap-start w-44 rounded-3xl border border-line bg-white shadow-card overflow-hidden">
          {i.image_url ? <img src={i.image_url} alt={i.name} className="w-full h-28 object-cover" /> : <div className="w-full h-28 bg-sand grid place-items-center"><ItemArt name={i.name} cat={i.category} size={64} /></div>}
          <div className="p-3"><p className="font-bold text-sm leading-5 min-h-[40px]">{i.name}</p><div className="mt-1 flex items-center justify-between"><span className="font-black num">{ar(i.price)} ج</span><button onClick={() => cart.add({ id: i.id, name: i.name, category: i.category, price: i.price })} aria-label={`ضيف ${i.name}`} className="w-10 h-10 rounded-full bg-espresso text-cream text-xl leading-none active:scale-90 transition">+</button></div></div></motion.div>)}</div></section>}

      {brs.length > 0 && <section><H t="فروعنا" /><div className="grid sm:grid-cols-2 gap-3">{brs.map(b => <Card key={b.id} className="p-5 flex items-center gap-4"><span className="w-12 h-12 shrink-0 rounded-2xl bg-espresso text-brass grid place-items-center"><Icon name="home" size={22} /></span><div className="flex-1 min-w-0"><p className="font-black truncate">{b.name}</p>{b.address && <p className="text-xs text-roast mt-0.5 leading-5">{b.address}</p>}</div>{b.maps_url && <a href={b.maps_url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-sm font-black text-brass">الخريطة ←</a>}</Card>)}</div></section>}
    </main>);
}
