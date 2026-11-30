"use client";
import Gate from "@/components/Gate";
import MemberQR from "@/components/MemberQR";
export default function Page() {
  return <Gate>{me => me.role !== "member"
    ? <main className="mx-auto max-w-md px-5 py-16 text-center leading-8">الكود ده للعملاء. الموظفين بيستخدموا شاشة الكاشير.</main>
    : <main className="mx-auto max-w-md px-5 pt-6 pb-6"><MemberQR id={me.id} /></main>}</Gate>;
}
