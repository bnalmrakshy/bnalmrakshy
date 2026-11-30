"use client";
import { useEffect, useState } from "react";
// عدّاد خفيف من غير مكتبات: بيطلع من صفر للرقم في ثانية تقريبًا (وبيقف لو الجهاز مفعّل تقليل الحركة)
export default function Counter({ to }: { to: number }) {
  const [v, set] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !to) { set(to); return; }
    let raf = 0; const t0 = performance.now(), d = 900;
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / d); set(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span className="num">{v.toLocaleString("ar-EG")}</span>;
}
