"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Gate, { Me } from "@/components/Gate";
import Hub from "@/components/Hub";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icons";
import { LEVELS } from "@/lib/config";
import { sb, logout, ar } from "@/lib/supabase";
type D = { earned: number; points: number; visits: number; rank: number | null };
const Row = ({ href, icon, label, value }: { href: string; icon: any; label: string; value?: string }) => (
  <Link href={href} className="flex items-center gap-3 px-4 py-4 border-b border-line last:border-0 active:bg-sand/60"><span className="w-10 h-10 rounded-full bg-sand grid place-items-center"><Icon name={icon} size={20} /></span><span className="flex-1 font-bold">{label}</span>{value && <span className="text-sm text-roast num">{value}</span>}<Icon name="chev" size={18} /></Link>);
function Club({ me }: { me: Me }) {
  const [d, setD] = useState<D | null>(null); const [err, setErr] = useState(false);
  const load = useCallback(async () => {
    setErr(false);
    const [l, c, r] = await Promise.all([sb.from("points_ledger").select("delta,reason").eq("member_id", me.id), sb.from("checkins").select("day", { count: "exact", head: true }).eq("member_id", me.id), sb.rpc("my_rank")]);
    if (l.error || c.error || r.error) return setErr(true);
    setD({ earned: (l.data ?? []).filter((x: any) => x.reason === "invoice").reduce((a: number, x: any) => a + x.delta, 0), points: (l.data ?? []).reduce((a: number, x: any) => a + x.delta, 0), visits: c.count ?? 0, rank: r.data });
  }, [me.id]);
  useEffect(() => { load(); }, [load]);
  if (err) return <main className="px-6 py-20">حصلت مشكلة في تحميل بياناتك. <button onClick={load} className="underline font-bold">جرّب تاني</button></main>;
  if (!d) return <main className="min-h-[60vh] grid place-items-center text-roast">لحظة...</main>;
  const lvl = [...LEVELS].reverse().find(l => d.earned >= l.min)!; const nxt = LEVELS.find(l => l.min > d.earned);
  return (
    <main className="mx-auto max-w-lg lg:max-w-5xl px-4 sm:px-6 lg:px-10 pt-5 lg:pt-10 pb-8 lg:grid lg:grid-cols-[1fr_1.1fr] lg:gap-8 lg:items-start"><div className="space-y-4">
      <section className="rounded-xl bg-brand text-white p-5">
        <div className="flex items-center gap-4"><Link href="/profile" aria-label="تعديل حسابي"><span className="block rounded-full ring-2 ring-saffron"><Avatar url={me.avatar_url} size={64} /></span></Link>
          <div className="min-w-0 flex-1"><h1 className="text-xl font-black truncate">{me.display_name}</h1><p className="text-xs text-cream/60 mt-0.5 num" dir="ltr" style={{ textAlign: "right" }}>@{me.username} · #{me.id.slice(0, 6).toUpperCase()}</p></div><span className="text-xs font-black bg-white/10 rounded-full px-3 py-1.5">{lvl.n}</span></div>
        {nxt && <div className="mt-4"><div className="h-1.5 rounded-full bg-white/15 overflow-hidden"><div className="h-full bg-saffron" style={{ width: `${Math.min(100, ((d.earned - lvl.min) / (nxt.min - lvl.min)) * 100)}%` }} /></div><p className="mt-1.5 text-xs text-cream/60 num">فاضل {ar(nxt.min - d.earned)} نقطة لمستوى {nxt.n}</p></div>}
      </section>
      <div className="grid grid-cols-3 gap-3 text-center">{[["نقطة", d.points], ["زيارة", d.visits], ["ترتيبك", d.rank ?? "–"]].map(([l, n]) => <div key={l as string} className="rounded-2xl border border-line bg-white shadow-card py-3.5"><div className="text-2xl font-black num">{typeof n === "number" ? ar(n) : n}</div><div className="text-xs text-roast">{l}</div></div>)}</div>
      </div><div className="mt-4 lg:mt-0 space-y-4"><section className="rounded-xl border border-line bg-white overflow-hidden"><Row href="/history" icon="wallet" label="محفظتي" value={`${ar(Math.floor(d.points / 10))} جنيه`} /><Row href="/orders" icon="receipt" label="طلباتي" /><Row href="/leaderboard" icon="trophy" label="الدوري" value={d.rank ? `#${ar(d.rank)}` : ""} /><Row href="/profile" icon="user" label="تعديل حسابي وموقعي" /><Row href="/privacy" icon="doc" label="الخصوصية" /></section>
      <button onClick={logout} className="w-full text-sm font-bold text-caramel py-3">تسجيل خروج</button></div>
    </main>);
}
export default function Page() { return <Gate>{me => me.role === "member" ? <Club me={me} /> : <Hub me={me} />}</Gate>; }
