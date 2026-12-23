import { ImageResponse } from "next/og";
export const alt = "KudiQR voucher — offline money, handed over like cash, settled on Stellar";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#07110c", fontFamily: "sans-serif" }}>
        <div style={{ width: 980, height: 540, borderRadius: 44, padding: "52px 60px", display: "flex", flexDirection: "column", color: "#0a1606", background: "linear-gradient(128deg,#e4ff8f,#a8ec2e 60%,#8fe01f)", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 44, fontWeight: 800 }}>
            <span>KudiQR</span><span style={{ letterSpacing: 6, fontSize: 34 }}>VOUCHER</span>
          </div>
          <div style={{ fontSize: 118, fontWeight: 800, marginTop: 56, letterSpacing: -3 }}>25 XLM</div>
          <div style={{ fontSize: 36, fontWeight: 700, marginTop: 18, fontFamily: "monospace" }}>KUDI-7F3K-9QX2-…</div>
          <div style={{ fontSize: 34, fontWeight: 700, marginTop: 14 }}>Bearer value · No network? No problem.</div>
          <div style={{ position: "absolute", right: 56, bottom: 48, width: 150, height: 150, borderRadius: 28, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44, fontWeight: 900 }}>QR</div>
          <div style={{ position: "absolute", left: 60, bottom: 48, fontSize: 30, fontWeight: 600, opacity: 0.75 }}>Offline money, settled on Stellar</div>
        </div>
      </div>
    ),
    size,
  );
}
