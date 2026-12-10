"use client";
import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import Counter from "@/components/Counter";
import Icon from "@/components/Icons";
import Sk from "@/components/Skeleton";
import CoffeePattern from "@/components/CoffeePattern";
import { useCart } from "@/components/Cart";
import { LEVELS } from "@/lib/config";
import { sb, ar } from "@/lib/supabase";
type It = { id: number; name: string; category: string; price: number; image_url: string | null };
type Row = { rk: number; display_name: string; points: number; is_me: boolean; avatar_url: string | null };
type Br = { id: number; name: string; address: string | null; maps_url: string | null };
const greet = () => { const h = +new Intl.DateTimeFormat("en", { hour: "numeric", hour12: false, timeZone: "Africa/Cairo" }).format(new Date()); return h < 12 ? "صباح الخير" : h < 18 ? "نهارك سعيد" : "مساء الخير"; };
const ST: Record<string, string> = { new: "اتسجّل", preparing: "بيتحضّر", on_way: "في الطريق" };
const Head = ({ t, to, l }: { t: string; to?: string; l?: string }) => <div className="flex items-baseline justify-between gap-4 mb-5"><h2 className="text-2xl lg:text-3xl font-bold">{t}</h2>{to && <Link href={to} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">{l ?? "الكل"}<span className="rotate-180"><Icon name="chev" size={16} /></span></Link>}</div>;

// تذكرة النقاط: بتتطبع عليها رصيدك، والمستوى مقسوم لأربع خانات زي مستويات العميل
function Ticket({ pts, earned }: { pts: number; earned: number }) {
  const idx = LEVELS.reduce((a, l, i) => (earned >= l.min ? i : a), 0); const nxt = LEVELS[idx + 1];
  return (
    <div className="ticket relative w-full max-w-sm lg:mr-auto bg-white text-espresso rounded-lg p-6 shadow-lift">
      <p className="text-sm text-roast">رصيد نقاطك</p>
      <p className="font-display text-6xl font-bold leading-tight num"><Counter to={pts} /></p>
      <p className="text-sm font-semibold text-brand num">بتساوي {ar(Math.floor(pts / 10))} جنيه خصم</p>
      <div className="relative my-5 border-t-2 border-dashed border-line">
        <span aria-hidden className="absolute -right-9 -top-3 w-6 h-6 rounded-full bg-brand" /><span aria-hidden className="absolute -left-9 -top-3 w-6 h-6 rounded-full bg-brand" /></div>
      <div className="flex gap-1.5" role="img" aria-label={`مستواك ${LEVELS[idx].n}`}>{LEVELS.map((l, i) => { const next = LEVELS[i + 1]; const f = i < idx ? 1 : i === idx ? (next ? Math.min(1, (earned - l.min) / (next.min - l.min)) : 1) : 0;
        return <div key={l.n} className="flex-1"><div className="h-2 rounded-sm bg-sand overflow-hidden"><div className="h-full bg-saffron" style={{ width: `${f * 100}%` }} /></div><p className={`mt-1.5 text-[11px] ${i === idx ? "font-bold text-espresso" : "text-roast/70"}`}>{l.n}</p></div>; })}</div>
      {nxt && <p className="mt-3 text-xs text-roast num">فاضل {ar(nxt.min - earned)} نقطة للمستوى {nxt.n}</p>}
    </div>);
}

export default function Home() {
  const cart = useCart(); const [me, setMe] = useState<{ display_name: string; role: string } | null>(null); const [pts, setPts] = useState(0); const [earned, setEarned] = useState(0); const [ready, setReady] = useState(false);
  const [top, setTop] = useState<Row[] | null>(null); const [pop, setPop] = useState<It[]>([]); const [cats, setCats] = useState<{ name: string; item: It; n: number; min: number }[]>([]); const [ord, setOrd] = useState<any>(null); const [ds, setDs] = useState<any>(null); const [brs, setBrs] = useState<Br[]>([]);
  useEffect(() => { (async () => {
    sb.rpc("get_league", { period: "week", lim: 5 }).then(r => setTop(r.data ?? [])); sb.rpc("delivery_status").then(r => setDs(r.data));
    sb.from("branches").select("id,name,address,maps_url").eq("active", true).order("id").then(r => setBrs((r.data ?? []) as Br[]));
    sb.from("menu_items").select("id,name,category,price,image_url").order("id").then(r => { const all = (r.data ?? []) as It[]; const m = new Map<string, { item: It; n: number; min: number }>(); all.forEach(i => { const c = m.get(i.category); if (c) { c.n++; c.min = Math.min(c.min, i.price); if (!c.item.image_url && i.image_url) c.item = i; } else m.set(i.category, { item: i, n: 1, min: i.price }); }); setCats(Array.from(m, ([name, v]) => ({ name, item: v.item, n: v.n, min: v.min })));
      sb.rpc("popular_items", { lim: 8 }).then(p => setPop(!p.error && p.data?.length ? p.data : all.slice(0, 8))); });
    const { data: { session } } = await sb.auth.getSession();
    if (session) {
      const p = await sb.from("profiles").select("display_name,role").eq("id", session.user.id).single(); if (p.data) setMe(p.data);
      const l = await sb.from("points_ledger").select("delta,reason").eq("member_id", session.user.id); const rows = l.data ?? []; setPts(rows.reduce((a, x) => a + x.delta, 0)); setEarned(rows.filter(x => x.reason === "invoice").reduce((a, x) => a + x.delta, 0));
      const o = await sb.from("orders").select("id,order_no,status,total").in("status", ["new", "preparing", "on_way"]).order("created_at", { ascending: false }).limit(1); setOrd(o.data?.[0] ?? null);
    }
    setReady(true);
  })(); }, []);
  const staff = !!me && me.role !== "member";
  const w = "mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-10";
  return (
    <main className="pb-6">
      <div className={w + " pt-4 lg:pt-8"}>
        <section className="relative overflow-hidden rounded-2xl bg-brand text-white">
          <CoffeePattern id="cp-hero" size={180} className="text-white/[.07]" />
          <div className="relative grid lg:grid-cols-[1.3fr_1fr] items-center gap-10 px-6 py-10 sm:px-10 lg:px-14 lg:py-16 min-h-[22rem]">
            <div className="hero-in">
              <p className="text-white/75 font-medium">{me ? `${greet()} يا ${me.display_name}` : greet()}</p>
              <h1 className="mt-3 text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.3]">{staff ? "لوحة التشغيل" : "قهوة المراكشي لحد بابك"}</h1>
              <p className="mt-5 max-w-xl text-lg leading-9 text-white/80">{staff ? "افتح شيفتك، تابع طلبات التوصيل، أو راجع المكتب." : "اطلب من المنيو أو من الفرع، وكل ١٠ نقط بتتحوّل لجنيه خصم على طلبك الجاي."}</p>
              <div className="mt-8 flex flex-wrap gap-3">{staff ? <><Link href="/pos" className="bg-white text-espresso font-bold px-7 py-3.5 active:scale-95 transition">الكاشير</Link><Link href="/delivery" className="border border-white/50 font-semibold px-7 py-3.5 active:scale-95 transition">التوصيل</Link><Link href="/office" className="border border-white/50 font-semibold px-7 py-3.5 active:scale-95 transition">المكتب</Link></>
                : <><Link href="/menu" className="bg-saffron text-espresso font-bold px-8 py-3.5 active:scale-95 transition">شوف المنيو</Link>{!me && ready && <Link href="/register" className="border border-white/50 font-semibold px-8 py-3.5 active:scale-95 transition">اعمل حساب</Link>}</>}</div>
            </div>
            {staff ? null : !ready ? <Sk className="h-56 bg-white/10" /> : me ? <Ticket pts={pts} earned={earned} /> : (
              <div className="ticket relative w-full max-w-sm lg:mr-auto bg-white text-espresso rounded-xl p-6 shadow-lift">
                <p className="font-display text-4xl font-bold">١٠ نقط = ١ جنيه</p><p className="mt-2 text-roast leading-7">كل فاتورة بتتسجّل على حسابك بتحط نقاط في رصيدك، وتستبدلها قدام الكاشير.</p>
                <ul className="mt-5 pt-5 border-t-2 border-dashed border-line space-y-2.5 text-sm font-medium"><li>اعرض كود حسابك للكاشير وقت الحساب</li><li>فاتورتك ونقاطك بتظهرلك على الموبايل فورًا</li><li>الستريك والمستويات بتزوّد مزاياك</li></ul></div>)}
          </div>
        </section>
      </div>

      <div className={w + " mt-8 lg:mt-10 space-y-3"}>
        {ord && <Link href="/orders" className="flex items-center justify-between rounded-lg border-2 border-brand bg-white px-5 py-4 hover:bg-brand-soft transition"><span className="font-bold num">طلب #{ar(ord.order_no)} <span className="mr-2 text-sm font-semibold text-brand">{ST[ord.status]}</span></span><span className="inline-flex items-center gap-1 text-sm font-semibold">تابع طلبك<span className="rotate-180"><Icon name="chev" size={16} /></span></span></Link>}
        {ds && <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border border-line bg-white px-5 py-4">
          <span className="flex items-center gap-2.5 font-bold">{ds.open && <span className="live-dot" aria-hidden />}{ds.open ? "التوصيل شغّال" : "التوصيل مقفول دلوقتي"}</span>
          <span className="text-sm text-roast num">{ds.open ? (ds.eta ? `بيوصل في حدود ${ar(ds.eta)} دقيقة` : "") : `بيفتح من ${ds.from} لحد ${ds.to}`}</span>
          <Link href="/menu" className="mr-auto bg-espresso text-white text-sm font-bold px-6 py-2.5 active:scale-95 transition">اطلب دلوقتي</Link></div>}
      </div>

      {cats.length > 0 && <section className={w + " mt-12 lg:mt-16"}><Head t="الأقسام" to="/menu" l="المنيو كله" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">{cats.map(c => <Link key={c.name} href={`/menu?cat=${encodeURIComponent(c.name)}`} className="group flex items-center gap-4 rounded-lg border border-line bg-white p-3 pl-4 hover:border-brand transition">
          {c.item.image_url && <img src={c.item.image_url} alt="" loading="lazy" decoding="async" className="w-16 h-16 shrink-0 rounded-md object-cover bg-sand" />}
          <span className="flex-1 min-w-0 py-1"><b className="block font-display text-lg leading-6 truncate group-hover:text-brand transition">{c.name}</b><span className="block text-sm text-roast num">{ar(c.n)} صنف · من {ar(c.min)} ج</span></span>
          <span className="text-roast/50 rotate-180 group-hover:text-brand transition"><Icon name="chev" size={18} /></span></Link>)}</div>
      </section>}

      <div className={w + " mt-12 lg:mt-16 grid lg:grid-cols-12 gap-x-12 gap-y-14"}>
        {pop.length > 0 && <section className="lg:col-span-8"><Head t="الأكتر طلبًا" to="/menu" l="المنيو كله" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-7">{pop.map(i => <div key={i.id} className={i.image_url ? "" : "flex flex-col justify-between rounded-lg border border-line bg-white p-4 min-h-[8.5rem]"}>
            {i.image_url && <div className="aspect-square overflow-hidden rounded-lg bg-sand"><img src={i.image_url} alt={i.name} loading="lazy" decoding="async" className="w-full h-full object-cover" /></div>}
            <p className={`text-sm font-bold leading-6 ${i.image_url ? "mt-2.5 min-h-[48px]" : ""}`}>{i.name}</p>
            <div className="mt-1 flex items-center justify-between"><span className="font-bold num">{ar(i.price)} ج</span><button onClick={() => cart.add({ id: i.id, name: i.name, category: i.category, price: i.price })} aria-label={`ضيف ${i.name} للسلة`} className="w-10 h-10 bg-brand text-white text-xl leading-none hover:bg-brand-deep active:scale-90 transition">+</button></div></div>)}</div></section>}
        <section className="lg:col-span-4"><Head t="دوري الأسبوع" to="/leaderboard" l="الترتيب كله" />
          {top === null ? <Sk className="h-48" /> : top.length === 0 ? <p className="text-roast leading-7">لسه مفيش ترتيب الأسبوع ده. أول فاتورة تتسجّل على حسابك هتحطك في الصدارة.</p> :
            <ol className="border-t border-line">{top.map(r => <li key={r.rk} className={`flex items-center gap-4 py-3.5 border-b border-line ${r.is_me ? "bg-brand-soft -mx-3 px-3" : ""}`}><span className="w-8 font-display text-2xl font-bold text-brand num">{ar(r.rk)}</span><Avatar url={r.avatar_url} size={40} /><span className="flex-1 min-w-0 font-semibold truncate">{r.display_name}</span><span className="text-sm text-roast num">{ar(r.points)} نقطة</span></li>)}</ol>}</section>
      </div>

      {brs.length > 0 && <section className={w + " mt-14 lg:mt-20"}><Head t="فروعنا" />
        <div className="grid sm:grid-cols-2 gap-x-12 gap-y-8 border-t border-line pt-6">{brs.map(b => <div key={b.id}><h3 className="font-display text-xl font-bold">{b.name}</h3>{b.address && <p className="mt-1.5 text-roast leading-7">{b.address}</p>}{b.maps_url && <a href={b.maps_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">افتح الخريطة<span className="rotate-180"><Icon name="chev" size={16} /></span></a>}</div>)}</div></section>}
    </main>);
}
