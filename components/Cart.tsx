"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ar } from "@/lib/supabase";
export type CartItem = { id: number; name: string; category: string; price: number; qty: number; g?: number };
export type CartLine = CartItem & { key: string };
type C = { lines: CartLine[]; count: number; total: number; qty: (id: number) => number; gcount: (id: number) => number; add: (i: Omit<CartItem, "qty">, n?: number) => void; dec: (key: number | string) => void; clear: () => void };
const Ctx = createContext<C>({ lines: [], count: 0, total: 0, qty: () => 0, gcount: () => 0, add: () => {}, dec: () => {}, clear: () => {} });
export const useCart = () => useContext(Ctx);
const keyOf = (i: { id: number; g?: number }) => (i.g ? `${i.id}:${i.g}` : String(i.id));
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [m, setM] = useState<Record<string, CartItem>>({}); const [ready, setReady] = useState(false);
  useEffect(() => { try { setM(JSON.parse(localStorage.getItem("cart") ?? "{}")); } catch { /* ignore */ } setReady(true); }, []);
  useEffect(() => { if (ready) try { localStorage.setItem("cart", JSON.stringify(m)); } catch { /* ignore */ } }, [m, ready]);
  const v = useMemo<C>(() => { const lines: CartLine[] = Object.entries(m).map(([key, l]) => ({ ...l, key })); return {
    lines, count: lines.reduce((a, l) => a + l.qty, 0), total: lines.reduce((a, l) => a + l.qty * l.price, 0), qty: id => m[String(id)]?.qty ?? 0,
    gcount: id => lines.filter(l => l.id === id && l.g).reduce((a, l) => a + l.qty, 0),
    add: (i, n = 1) => setM(o => { const k = keyOf(i); const rest: any = { ...i }; delete rest.qty; delete rest.key; return { ...o, [k]: { ...rest, qty: Math.min(i.g ? 20 : 50, (o[k]?.qty ?? 0) + n) } as CartItem }; }),
    dec: key => setM(o => { const k = String(key); const q = (o[k]?.qty ?? 0) - 1; const n = { ...o }; if (q <= 0) delete n[k]; else n[k] = { ...n[k], qty: q }; return n; }),
    clear: () => setM({}) }; }, [m]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
const HIDE = ["/cart", "/pos", "/office", "/admin", "/delivery", "/scan", "/code", "/checkin", "/login", "/register"];
export function CartBar() {
  const p = usePathname(); const { count, total } = useCart();
  if (!count || HIDE.some(x => p.startsWith(x))) return null;
  return (
    <Link href="/cart" className="lg:hidden fixed z-40 inset-x-3 bottom-[84px] mx-auto max-w-lg bg-brand text-white rounded-xl shadow-lift px-5 py-3.5 flex items-center justify-between active:scale-[.98] transition">
      <span className="flex items-center gap-3"><span className="min-w-7 h-7 px-1 rounded-full bg-saffron text-espresso text-sm font-bold grid place-items-center num">{ar(count)}</span><span className="font-bold">عرض السلة</span></span><span className="font-black num">{ar(total)} ج</span>
    </Link>);
}
