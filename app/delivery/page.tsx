"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Gate from "@/components/Gate";
import Orders from "@/components/admin/Orders";
import { AdminProvider, useAdmin } from "@/components/admin/ctx";
import { sb } from "@/lib/supabase";
function Bar() {
  const { branch, setBranch, branches } = useAdmin(); const [ds, setDs] = useState<any>(null);
  useEffect(() => { sb.rpc("delivery_status").then(r => setDs(r.data)); }, []);
  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      {ds && <span className={`text-xs font-black rounded-full px-3 py-1.5 ${ds.open ? "bg-espresso text-cream" : "bg-sand text-roast"}`}>{ds.open ? "التوصيل شغّال" : `التوصيل مقفول · ${ds.from} – ${ds.to}`}</span>}
      {branches.length > 1 && <select className="!py-2 text-sm" value={branch} onChange={e => setBranch(e.target.value)}><option value="">كل الفروع</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
    </div>);
}
export default function Page() {
  return <Gate need="staff">{() => (
    <AdminProvider><main className="mx-auto max-w-[100rem] px-4 lg:px-8 pt-4 pb-8"><div className="flex items-center justify-between mb-3"><h1 className="text-xl font-black">طلبات التوصيل</h1><Link href="/pos" className="text-sm underline font-bold">شاشة الكاشير</Link></div><Bar /><Orders /></main></AdminProvider>)}</Gate>;
}
