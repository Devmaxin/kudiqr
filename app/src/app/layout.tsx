import "./globals.css";
import { Space_Grotesk, Inter } from "next/font/google";
import Link from "next/link";
import { ArrowRight, QrCode } from "lucide-react";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata = {
  metadataBase: new URL("https://usekudiqr.vercel.app"),
  title: "KudiQR — Offline money, handed over like cash, settled on Stellar",
  description: "Hand over value with no internet — paper, SMS, QR. Redeem later on Stellar.",
  openGraph: { title: "KudiQR voucher", description: "Offline money, handed over like cash, settled on Stellar. Scan or tap to redeem.", type: "website" },
  twitter: { card: "summary_large_image", title: "KudiQR voucher", description: "Offline money, handed over like cash, settled on Stellar." },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${grotesk.variable} ${inter.variable}`}>
      <body>
        <header className="nav no-print">
          <div className="wrap nav-in">
            <Link className="logo" href="/"><QrCode size={24} strokeWidth={2.25} aria-hidden /> Kudi<b>QR</b></Link>
            <span className="pill"><span className="dot" /> Stellar testnet · live</span>
            <nav style={{ display: "flex", gap: 10 }}>
              <Link className="btn ghost small" href="/#how">How it works</Link>
              <Link className="btn ghost small" href="/demo">Demo</Link>
              <Link className="btn small" href="/app">Open app <ArrowRight size={16} strokeWidth={2} aria-hidden /></Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="no-print">
          <div className="wrap row">
            <span><b style={{ color: "var(--cream)" }}>KudiQR</b> — offline money, handed over like cash, settled on Stellar.</span>
            <span>Stellar Hacks: Full Orbit · Testnet only, no real funds · <a href="https://github.com/Devmaxin/kudiqr" target="_blank" rel="noreferrer">GitHub</a></span>
          </div>
        </footer>
      </body>
    </html>
  );
}
