import "./globals.css";
import { IBM_Plex_Sans_Arabic, Reem_Kufi } from "next/font/google";
import Nav from "@/components/Nav";
import { CartBar, CartProvider } from "@/components/Cart";
import Footer from "@/components/Footer";
import Frame from "@/components/Frame";
import LocationPrompt from "@/components/LocationPrompt";
const body = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "600", "700"], variable: "--font-body", display: "swap" });
const display = Reem_Kufi({ subsets: ["arabic", "latin"], weight: ["700"], variable: "--font-display", display: "swap" });
export const metadata = { title: "المراكشي", description: "نقاطك وفواتيرك ومنيو المراكشي", appleWebApp: { capable: true, title: "المراكشي", statusBarStyle: "black-translucent" as const } };
export const viewport = { themeColor: "#5C3317", viewportFit: "cover" as const };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${body.variable} ${display.variable}`}>
      <body className="font-sans antialiased"><CartProvider><Nav /><LocationPrompt /><Frame>{children}<Footer /></Frame><CartBar /></CartProvider></body>
    </html>
  );
}
