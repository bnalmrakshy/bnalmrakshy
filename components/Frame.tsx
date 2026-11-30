"use client";
import { usePathname } from "next/navigation";
export const NO_SIDEBAR = ["/pos", "/office", "/admin", "/delivery"];
// على الشاشات الكبيرة: القايمة الجانبية ثابتة على اليمين، والمحتوى بياخد باقي العرض
export default function Frame({ children }: { children: React.ReactNode }) {
  const p = usePathname(); const hide = NO_SIDEBAR.some(x => p.startsWith(x));
  return <div className={hide ? "" : "lg:pr-64"}>{children}</div>;
}
