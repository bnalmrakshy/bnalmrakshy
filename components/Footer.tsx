"use client";
import { usePathname } from "next/navigation";
import { SOCIAL } from "@/lib/config";
const FB = "M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.026 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971h-1.513c-1.491 0-1.956.93-1.956 1.886v2.264h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z";
export default function Footer() {
  const p = usePathname();
  if (!SOCIAL.facebook || ["/pos", "/office", "/admin", "/checkin", "/scan", "/code", "/login", "/register"].some(x => p.startsWith(x))) return null;
  return (
    <footer className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 pt-10 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <p className="text-sm text-roast">المراكشي · <a href="/privacy" className="underline">الخصوصية</a></p>
        <a href={SOCIAL.facebook} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2.5 text-sm font-semibold hover:text-brand transition"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden><path d={FB} /></svg>تابعنا على فيسبوك</a>
      </div>
    </footer>);
}
