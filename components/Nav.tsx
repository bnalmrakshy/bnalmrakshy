"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "@/components/Logo";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icons";
import { NO_SIDEBAR } from "@/components/Frame";
import { useCart } from "@/components/Cart";
import { sb, ar } from "@/lib/supabase";
const tabs = [["/", "الرئيسية", "home"], ["/menu", "المنيو", "cup"], ["/code", "كودي", "qr"], ["/orders", "طلباتي", "receipt"], ["/club", "حسابي", "user"]] as const;
const OPS = [["/pos", "الكاشير", "receipt"], ["/delivery", "التوصيل", "bag"], ["/office", "المكتب", "chart"]] as const;
const on = (p: string, h: string) => (h === "/" ? p === "/" : p.startsWith(h));
export default function Nav() {
  const p = usePathname(); const { count, total } = useCart(); const hide = NO_SIDEBAR.some(x => p.startsWith(x));
  const [me, setMe] = useState<{ avatar_url: string | null; display_name: string; role: string } | null>(null); const [auth, setAuth] = useState(false);
  useEffect(() => {
    const load = async (session: any) => { setAuth(!!session); if (!session) return setMe(null); const r = await sb.from("profiles").select("avatar_url,display_name,role").eq("id", session.user.id).single(); setMe(r.data ?? null); };
    sb.auth.getSession().then(({ data: { session } }) => load(session)); const { data: sub } = sb.auth.onAuthStateChange((ev, session) => { if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "USER_UPDATED") load(session); }); return () => sub.subscription.unsubscribe();
  }, []);
  const staff = !!me && me.role !== "member";
  return (
    <>
      {/* شريط علوي: الموبايل دايمًا، والشاشات الكبيرة في صفحات التشغيل بس */}
      <header className={`sticky top-0 z-30 bg-white border-b border-line pt-[env(safe-area-inset-top)] ${hide ? "" : "lg:hidden"}`}>
        <div className="mx-auto max-w-[110rem] lg:px-8 h-14 px-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-display font-bold text-xl"><Logo size={30} />المراكشي</Link>
          <div className="flex items-center gap-3">
            <Link href="/cart" aria-label="السلة" className="relative w-10 h-10 rounded-lg bg-sand grid place-items-center active:scale-95 transition"><Icon name="bag" size={20} />{count > 0 && <span className="absolute -top-1 -left-1 min-w-5 h-5 px-1 rounded-full bg-brand text-white text-[11px] font-bold grid place-items-center num">{ar(count)}</span>}</Link>
            <Link href={auth ? "/club" : "/login"} aria-label="حسابي" className="active:scale-95 transition"><Avatar url={me?.avatar_url} size={36} /></Link>
          </div>
        </div>
      </header>

      {/* القايمة الجانبية: الشاشات الكبيرة */}
      {!hide && <aside className="hidden lg:flex fixed inset-y-0 right-0 z-30 w-64 flex-col bg-white border-l border-line">
        <Link href="/" className="flex items-center gap-3 px-6 h-20 font-display font-bold text-2xl"><Logo size={38} />المراكشي</Link>
        <nav className="px-3 space-y-0.5" aria-label="القايمة الرئيسية">{tabs.map(([h, l, ic]) => <Link key={h} href={h} aria-current={on(p, h) ? "page" : undefined} className={`relative flex items-center gap-3 px-4 py-3 rounded-lg text-[15px] font-semibold transition ${on(p, h) ? "bg-brand-soft text-brand" : "text-roast hover:bg-sand"}`}>{on(p, h) && <span className="absolute right-0 top-2 bottom-2 w-[3px] rounded-full bg-brand" />}<Icon name={ic} size={21} />{l}</Link>)}</nav>
        {staff && <div className="mt-5 mx-3 pt-4 border-t border-line"><p className="px-4 pb-1 text-xs text-roast">التشغيل</p>{OPS.map(([h, l, ic]) => <Link key={h} href={h} className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-semibold text-roast hover:bg-sand"><Icon name={ic} size={19} />{l}</Link>)}</div>}
        <div className="mt-auto p-4 space-y-3">
          <Link href="/cart" className="flex items-center justify-between rounded-lg border border-line px-4 py-3 hover:border-brand transition"><span className="flex items-center gap-2 font-semibold text-sm"><Icon name="bag" size={19} />السلة{count > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-brand text-white text-[11px] font-bold grid place-items-center num">{ar(count)}</span>}</span><span className="text-sm font-bold num">{count > 0 ? `${ar(total)} ج` : "فاضية"}</span></Link>
          {auth ? <Link href="/club" className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-sand transition"><Avatar url={me?.avatar_url} size={40} /><span className="min-w-0"><span className="block text-sm font-bold truncate">{me?.display_name ?? "حسابي"}</span><span className="block text-xs text-roast">حسابي ونقاطي</span></span></Link>
            : <div className="grid grid-cols-2 gap-2"><Link href="/login" className="border border-espresso text-center py-2.5 text-sm font-bold">دخول</Link><Link href="/register" className="bg-brand text-white text-center py-2.5 text-sm font-bold">حساب جديد</Link></div>}
        </div>
      </aside>}

      {/* الشريط السفلي: الموبايل */}
      {!hide && <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line pb-[env(safe-area-inset-bottom)]" aria-label="القايمة الرئيسية">
        <div className="mx-auto max-w-lg grid grid-cols-5 items-end">
          {tabs.map(([h, l, ic]) => h === "/code" ? (
            <Link key={h} href={h} aria-label="كود حسابي" className="flex flex-col items-center pb-2 text-[11px] font-semibold text-espresso"><span className="-mt-5 w-14 h-14 rounded-xl bg-brand text-white grid place-items-center border-4 border-white shadow-lift active:scale-95 transition"><Icon name="qr" size={26} /></span>{l}</Link>
          ) : (
            <Link key={h} href={h} onClick={() => navigator.vibrate?.(8)} aria-current={on(p, h) ? "page" : undefined} className={`relative flex flex-col items-center gap-1 py-3 text-[11px] font-semibold active:scale-95 transition ${on(p, h) ? "text-brand" : "text-roast/70"}`}>
              {on(p, h) && <span className="absolute top-0 inset-x-5 h-[3px] rounded-b bg-brand" />}<Icon name={ic} size={23} />{l}</Link>))}
        </div></nav>}
    </>);
}
