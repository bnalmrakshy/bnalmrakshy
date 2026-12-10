"use client";
import { useState } from "react";
import { ar } from "@/lib/supabase";
import { KG } from "@/lib/erp";
export type WItem = { id: number; name: string; price: number; base_qty: number; weight_options: number[]; weight_custom: boolean; weight_min: number; weight_step: number };
// اختيار وزن الطلب: أوزان جاهزة (اللي الأدمن حدّدها) + وزن حر لو مسموح
export default function WeightSheet({ item, onAdd, onClose }: { item: WItem; onAdd: (grams: number, pack: number) => void; onClose: () => void }) {
  const opts = [...(item.weight_options ?? [])].sort((a, b) => a - b); const [g, setG] = useState<number>(opts.includes(1000) ? 1000 : opts[0] ?? item.weight_min); const [custom, setCustom] = useState("");
  const pack = (x: number) => Math.round((item.price * x) / item.base_qty);
  const cg = custom ? Math.round(+custom) : null; const grams = cg ?? g;
  const valid = cg === null ? opts.includes(g) : cg >= item.weight_min && cg <= 50000 && cg % item.weight_step === 0;
  return (
    <div className="fixed inset-0 z-50 bg-espresso/70 grid place-items-end sm:place-items-center" role="dialog" aria-modal onClick={onClose}>
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4" onClick={e => e.stopPropagation()}>
        <div><h2 className="font-display text-xl font-bold">{item.name}</h2><p className="text-sm text-roast num">{ar(item.price)} ج لكل {item.base_qty === 1000 ? "كيلو" : KG(item.base_qty)}</p></div>
        {opts.length > 0 && <div><p className="text-sm font-bold mb-2">اختار الوزن</p><div className="grid grid-cols-2 gap-2">{opts.map(o => { const on = cg === null && g === o; return <button key={o} onClick={() => { setG(o); setCustom(""); }} aria-pressed={on} className={`rounded-lg border px-3 py-3 text-right transition ${on ? "border-brand bg-brand-soft" : "border-line hover:border-brand"}`}><b className="block">{KG(o)}</b><span className="block text-sm text-roast num">{ar(pack(o))} ج</span></button>; })}</div></div>}
        {item.weight_custom && <label className="block text-sm font-bold">أو اكتب وزن تاني بالجرام<input type="number" inputMode="numeric" placeholder={`مثلًا ${ar(item.weight_min * 3)}`} value={custom} onChange={e => setCustom(e.target.value)} className="mt-1.5 w-full font-normal" />
          <span className={`mt-1 block text-xs font-normal ${custom && !valid ? "text-caramel font-semibold" : "text-roast"}`}>أقل وزن {KG(item.weight_min)}، وبزيادة كل {KG(item.weight_step)}.</span></label>}
        <button disabled={!valid} onClick={() => onAdd(grams, pack(grams))} className="w-full bg-espresso text-white font-bold py-3.5 disabled:opacity-40 active:scale-[.98] transition">ضيف للسلة · {KG(grams)} · {ar(pack(grams))} ج</button>
        <button onClick={onClose} className="w-full text-sm underline text-roast">إلغاء</button>
      </div></div>);
}
