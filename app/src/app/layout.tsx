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
          <div className="wrap">
            <div className="nav-in">
              <Link className="logo" href="/"><QrCode size={24} strokeWidth={2.25} aria-hidden /><span>Kudi<b>QR</b></span></Link>
              <nav className="nav-links" aria-label="Primary">
                <Link href="/#how">How it works</Link>
                <Link href="/#use">Use cases</Link>
                <Link href="/#security">Security</Link>
                <Link href="/#faq">FAQ</Link>
                <Link href="/demo">Demo</Link>
              </nav>
              <Link className="btn small" href="/app">Open app <ArrowRight size={16} strokeWidth={2} aria-hidden /></Link>
            </div>
          </div>
        </header>
        {children}
        <footer className="no-print">
          <div className="wrap">
            <div className="foot-grid">
              <div>
                <Link className="logo" href="/"><QrCode size={24} strokeWidth={2.25} aria-hidden /><span>Kudi<b>QR</b></span></Link>
                <p>Offline money, handed over like cash, settled on Stellar. Live on Stellar testnet with XLM &amp; USDC escrow.</p>
              </div>
              <div className="fcol"><b>Product</b><Link href="/app">Open app</Link><Link href="/demo">60-second demo</Link><Link href="/#how">How it works</Link></div>
              <div className="fcol"><b>Learn</b><Link href="/#use">Use cases</Link><Link href="/#security">Security</Link><Link href="/#faq">FAQ</Link></div>
              <div className="fcol"><b>Build</b><a href="https://github.com/Devmaxin/kudiqr" target="_blank" rel="noreferrer">GitHub</a><Link href="/app?tab=activity">Contracts &amp; activity</Link><span>Stellar testnet</span></div>
            </div>
            <div className="copy"><span>© 2026 KudiQR · Testnet only — vouchers hold test value · Stellar Hacks: Full Orbit · <a href="https://github.com/Devmaxin/kudiqr/blob/main/LICENSE" target="_blank" rel="noreferrer">AGPL-3.0</a></span><span>usekudiqr.vercel.app</span></div>
          </div>
        </footer>
      </body>
    </html>
  );
}
