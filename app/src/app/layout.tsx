import "./globals.css";
export const metadata = { title: "KudiQR — Offline money, handed over like cash, settled on Stellar", description: "Hand over value with no internet. Redeem later on Stellar." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
