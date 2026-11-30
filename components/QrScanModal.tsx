"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
// كاميرا مسح QR في نافذة. بترجّع النص الخام للـ QR مرة واحدة.
export default function QrScanModal({ title, hint, onResult, onClose }: { title: string; hint?: string; onResult: (raw: string) => void; onClose: () => void }) {
  const v = useRef<HTMLVideoElement>(null); const [err, setErr] = useState(""); const [ready, setReady] = useState(false); const cb = useRef(onResult); cb.current = onResult;
  useEffect(() => {
    let stream: MediaStream | undefined, timer: ReturnType<typeof setTimeout>, done = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setErr("المتصفح ده مش بيدعم الكاميرا. افتح الموقع من Chrome أو Safari.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (done) return stream.getTracks().forEach(t => t.stop());
        const el = v.current!; el.srcObject = stream; await el.play(); setReady(true);
        const c = document.createElement("canvas"); const ctx = c.getContext("2d", { willReadFrequently: true })!;
        const tick = () => {
          if (done) return;
          if (el.videoWidth) {
            const s = Math.min(1, 640 / el.videoWidth); c.width = el.videoWidth * s; c.height = el.videoHeight * s; ctx.drawImage(el, 0, 0, c.width, c.height);
            const img = ctx.getImageData(0, 0, c.width, c.height); const r = jsQR(img.data, img.width, img.height);
            if (r?.data) { done = true; navigator.vibrate?.(30); cb.current(r.data); return; }
          }
          timer = setTimeout(tick, 150);
        };
        tick();
      } catch (e: any) { setErr(e?.name === "NotAllowedError" ? "لازم تسمح للموقع يستخدم الكاميرا من إعدادات المتصفح." : e?.name === "NotFoundError" ? "مش لاقي كاميرا على الجهاز ده." : "مقدرناش نفتح الكاميرا. جرّب تاني."); }
    })();
    return () => { done = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  return (
    <div className="fixed inset-0 z-50 bg-espresso/80 grid place-items-center p-5" role="dialog" aria-modal>
      <div className="bg-white rounded-3xl p-5 w-full max-w-sm text-center">
        <h2 className="text-xl font-black">{title}</h2>{hint && <p className="mt-1 text-sm text-roast">{hint}</p>}
        {err ? <p role="alert" className="mt-6 leading-8 text-caramel font-bold">{err}</p> : (
          <div className="relative mt-4 aspect-square overflow-hidden rounded-2xl bg-black"><video ref={v} playsInline muted className="w-full h-full object-cover" />
            {ready && <div className="absolute inset-8 border-2 border-brass/90 rounded-xl pointer-events-none" />}{!ready && <p className="absolute inset-0 grid place-items-center text-white/70">بنفتح الكاميرا...</p>}</div>)}
        <button onClick={onClose} className="mt-4 w-full border border-espresso py-3 font-bold">إلغاء</button>
      </div>
    </div>);
}
