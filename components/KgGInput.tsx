"use client";
// خانتين: كجم + جرام. القيمة بالجرام (رقم صحيح) وبترجع بالجرام.
export default function KgGInput({ value, onChange, className = "" }: { value: number; onChange: (grams: number) => void; className?: string }) {
  const v = Math.round(Number(value) || 0), kg = Math.trunc(v / 1000), g = v % 1000;
  return (
    <span className={`flex items-center gap-1.5 ${className}`} dir="rtl">
      <label className="flex-1 text-[11px] text-roast">كجم<input type="number" inputMode="numeric" className="mt-0.5 w-full" value={kg} onChange={e => onChange((Number(e.target.value) || 0) * 1000 + g)} /></label>
      <label className="flex-1 text-[11px] text-roast">جرام<input type="number" inputMode="numeric" className="mt-0.5 w-full" value={g} onChange={e => onChange(kg * 1000 + (Number(e.target.value) || 0))} /></label>
    </span>);
}
