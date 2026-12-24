"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { WifiOff } from "lucide-react";

export const SITE = "https://usekudiqr.vercel.app";
export const redeemUrl = (code: string) =>
  `${SITE}/app?tab=redeem&code=${encodeURIComponent(code)}`;

export type VoucherCardProps = {
  amount: string;
  code?: string;
  note?: string;
  expiry?: number; // epoch ms
  daysLeft?: number;
  ngnRate?: number | null;
  status?: string; // active | refunded | expired | redeemed
  qr?: string; // pre-generated data URL
  qrCode?: string; // code encoded in QR if display code is truncated (demo)
  id?: string;
  demo?: boolean;
  asset?: "XLM" | "USDC";
};

export function expiryLabel(expiry?: number, daysLeft?: number, status?: string) {
  if (status === "refunded") return "Refunded to sender";
  if (status === "redeemed") return "Redeemed on Stellar";
  const d = daysLeft ?? (expiry ? Math.ceil((expiry - Date.now()) / 86400000) : undefined);
  if (d === undefined) return "Bearer value";
  if (d <= 0) return "Expired — sender can refund";
  return `Bearer value · expires in ${d} day${d === 1 ? "" : "s"}`;
}

/** The lime KudiQR voucher card — same everywhere: app, share image, print. */
export default function VoucherCard(p: VoucherCardProps) {
  const [qr, setQr] = useState(p.qr ?? "");
  useEffect(() => {
    if (p.qr) { setQr(p.qr); return; }
    if (!p.code) return;
    let live = true;
    QRCode.toDataURL(redeemUrl(p.qrCode ?? p.code), { width: 320, margin: 1, errorCorrectionLevel: "M" })
      .then((u) => { if (live) setQr(u); }).catch(() => {});
    return () => { live = false; };
  }, [p.code, p.qr, p.qrCode]);

  const ngn = p.ngnRate ? Math.round(parseFloat(p.amount || "0") * p.ngnRate) : null;
  const spent = p.status === "refunded" || p.status === "redeemed";

  return (
    <div className={`kcard${spent ? " spent" : ""}`} id={p.id} role="img"
      aria-label={`KudiQR voucher, ${p.amount} ${p.asset ?? "XLM"}${p.note ? `, note: ${p.note}` : ""}`}>
      <div className="kcard-shine" aria-hidden />
      <div className="kcard-head">
        <span className="kcard-brand">KudiQR</span>
        <span className="kcard-kind">VOUCHER</span>
      </div>
      <div className="kcard-amt">{p.amount} <span>{p.asset ?? "XLM"}</span></div>
      {ngn !== null && isFinite(ngn) && <div className="kcard-ngn">≈ ₦{ngn.toLocaleString()} estimate · Stellar testnet</div>}
      {p.note && <div className="kcard-note">&ldquo;{p.note}&rdquo;</div>}
      <div className="kcard-code">{p.code ?? "KUDI-••••-••••-••••"}</div>
      <div className="kcard-bottom">
        <div className="kcard-foot">
          <span className="kcard-bearer"><WifiOff size={14} strokeWidth={2.25} aria-hidden /> {expiryLabel(p.expiry, p.daysLeft, p.status)}</span>
          <span className="kcard-redeem">Scan to redeem</span>
        </div>
        <div className="kcard-qr" aria-hidden>
          {qr
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={qr} alt="" width={104} height={104} />
            : <span className="kcard-qr-fallback">QR</span>}
        </div>
      </div>
      {spent && <div className="kcard-stamp">{p.status === "refunded" ? "REFUNDED" : "REDEEMED"}</div>}
    </div>
  );
}
