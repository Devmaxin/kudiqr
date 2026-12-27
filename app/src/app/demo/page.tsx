"use client";
import { useEffect, useState } from "react";
import { errorMessage } from "@/lib/errors";
import Link from "next/link";
import { motion } from "framer-motion";
import QRCode from "qrcode";
import { EXPLORER_TX } from "@/lib/config";
import VoucherCard from "@/components/VoucherCard";
import { ArrowRight, Banknote, CheckCircle2, ExternalLink, HandCoins, ScanLine, ShieldCheck, Sparkles, Ticket, WifiOff } from "lucide-react";

type DemoVoucher = { id: string; code: string; amount: string; expiry: number; tx: string; qr?: string };
type Toast = { id: number; msg: string; err?: boolean };

const steps = [
  { icon: Ticket, title: "Create (online, once)", text: "Our funded demo account locks 5 testnet XLM in the Soroban escrow contract against a secret code. Only the hash of the secret goes on-chain." },
  { icon: WifiOff, title: "Hand over (offline)", text: "In real life this lime card is printed, sent by SMS, or read aloud — no internet, no wallet, no account needed at handover." },
  { icon: Banknote, title: "Redeem (back online)", text: "The holder enters the code; the contract verifies it, pays out, and marks the voucher spent. Double-spending is impossible." },
];

export default function DemoPage() {
  const [demo, setDemo] = useState<DemoVoucher | null>(null);
  const [step, setStep] = useState(0);
  const [recipient, setRecipient] = useState("");
  const [redeemTx, setRedeemTx] = useState("");
  const [busy, setBusy] = useState("");
  const [confetti, setConfetti] = useState(false);
  const [ngnRate, setNgnRate] = useState<number | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    fetch("https://api.coingecko.com/api/v3/simple/price?ids=stellar&vs_currencies=ngn")
      .then((r) => r.json()).then((j) => setNgnRate(j?.stellar?.ngn ?? null)).catch(() => {});
  }, []);

  const toast = (msg: string, err = false) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, err }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5200);
  };
  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    try { await fn(); } catch (e) { console.error("[KudiQR demo]", e); toast(errorMessage(e), true); }
    finally { setBusy(""); }
  }
  const demoCreate = () => run("demo-create", async () => {
    const r = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "create" }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? "Demo failed");
    const qr = await QRCode.toDataURL(`https://usekudiqr.vercel.app/app?tab=redeem&code=${encodeURIComponent(j.code)}`, { width: 260, margin: 2 });
    setDemo({ id: j.id, code: j.code, amount: j.amount, expiry: j.expiry, tx: j.tx, qr });
    setStep(1); setRedeemTx("");
    toast("Demo voucher created on-chain — now redeem it below");
  });
  const demoRedeem = () => run("demo-redeem", async () => {
    if (!demo) return;
    const r = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "redeem", code: demo.code, recipient: recipient.trim() || undefined }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? "Demo redeem failed");
    setRedeemTx(j.tx); setStep(2); setConfetti(true); setTimeout(() => setConfetti(false), 3000);
    toast("Redeemed on Stellar — full loop complete, no wallet needed");
  });

  return (
    <main className="wrap page-shell" style={{ padding: "36px 20px 72px", maxWidth: 920 }}>
      <p className="eyebrow">KudiQR demo · Stellar testnet · no wallet needed</p>
      <h1 className="display" style={{ fontSize: "clamp(2rem,5vw,3rem)", margin: "10px 0" }}>Try the whole loop <span style={{ color: "#65a30d" }}>in 60 seconds.</span></h1>
      <p className="lede" style={{ maxWidth: 680 }}>
        Judges, start here. One click creates a <b>real 5 XLM testnet voucher</b> from our funded demo
        account. Then redeem it — to your own address, or back to the demo account. This page is clearly
        a demo; the <Link href="/app">app</Link> is where you create vouchers with your own wallet.
      </p>

      <div className="grid3" style={{ margin: "28px 0" }}>
        {steps.map((s, i) => (
          <motion.div key={s.title} className="card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: i * 0.12 }}>
            <div className="icon"><s.icon size={26} strokeWidth={2} aria-hidden /></div>
            <h3>{i + 1}. {s.title}</h3><p>{s.text}</p>
          </motion.div>
        ))}
      </div>

      <div className="card" style={{ borderColor: "var(--lime)", padding: 28 }}>
        <b className="icon-heading"><Sparkles size={18} strokeWidth={2} aria-hidden /> Guided demo — create, hand over, redeem</b>
        <div className="timeline" style={{ marginTop: 18 }}>
          <div className={`tl-step ${step >= 1 ? "done" : ""}`}><div className="ball"><Ticket size={16} strokeWidth={2} aria-hidden /></div>Created</div><div className="tl-line" />
          <div className={`tl-step ${step >= 1 ? "done" : ""}`}><div className="ball"><HandCoins size={16} strokeWidth={2} aria-hidden /></div>Handed over</div><div className="tl-line" />
          <div className={`tl-step ${step >= 2 ? "done" : ""}`}><div className="ball"><Banknote size={16} strokeWidth={2} aria-hidden /></div>Redeemed</div>
        </div>
        {step === 0 && (
          <div style={{ display: "grid", gap: 12, justifyItems: "center", textAlign: "center" }}>
            <p className="muted" style={{ margin: 0, maxWidth: 560 }}>Rate-limited and testnet-only — it spends demo-account test XLM, never real funds. You&apos;ll get on-chain transaction links for both halves of the loop.</p>
            <button className="btn" disabled={!!busy} onClick={demoCreate}>{busy === "demo-create" ? "Creating on-chain…" : "1 · Create my demo voucher"}</button>
          </div>
        )}
        {demo && step >= 1 && (
          <div style={{ display: "grid", gap: 14, justifyItems: "center" }}>
            <VoucherCard amount={demo.amount} asset="XLM" code={demo.code} note="Judge demo voucher" expiry={demo.expiry} qr={demo.qr} ngnRate={ngnRate} status={step === 2 ? "redeemed" : "active"} />
            <p className="muted" style={{ margin: 0, fontSize: ".88rem", textAlign: "center" }}>
              Created on-chain · <a href={EXPLORER_TX(demo.tx)} target="_blank" rel="noreferrer">view create tx <ExternalLink size={13} strokeWidth={2} aria-hidden /></a>
              {step === 1 && <> · Imagine handing this card over offline — print it, SMS it, read the code aloud — then, back online:</>}
            </p>
            {step === 1 && (<>
              <input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Your Stellar address G… (optional — empty = demo account)" style={{ width: "100%", maxWidth: 560 }} />
              <button className="btn" disabled={!!busy} onClick={demoRedeem}>{busy === "demo-redeem" ? "Redeeming…" : "2 · Redeem it now"}</button>
              <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}><ScanLine size={14} strokeWidth={2} aria-hidden /> The QR on the card deep-links to the redeem tab in the app — scanning it is the real-world path.</p>
            </>)}
            {step === 2 && (
              <div style={{ display: "grid", gap: 14, justifyItems: "center", textAlign: "center" }}>
                <p className="ok icon-heading" style={{ margin: 0 }}><CheckCircle2 size={18} strokeWidth={2} aria-hidden /> Loop complete: created → handed over → redeemed. <a href={EXPLORER_TX(redeemTx)} target="_blank" rel="noreferrer">View redeem tx <ExternalLink size={14} strokeWidth={2} aria-hidden /></a></p>
                <p className="muted" style={{ margin: 0, maxWidth: 560 }}>Try redeeming the same code again in the app — the contract rejects it. That&apos;s the double-spend proof. Unredeemed vouchers refund to the sender after expiry.</p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                  <Link className="btn" href="/app">Create with your own wallet <ArrowRight size={16} strokeWidth={2} aria-hidden /></Link>
                  <button className="btn ghost" onClick={() => { setDemo(null); setStep(0); setRecipient(""); }}>Run the demo again</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h3 className="icon-heading" style={{ marginTop: 0 }}><ShieldCheck size={20} strokeWidth={2} aria-hidden /> What you just proved</h3>
        <p className="muted" style={{ margin: 0 }}>
          Value was locked in a Soroban escrow, changed hands as a code that needs no internet, and settled
          on Stellar when redeemed — with the voucher burned in the same transaction. The same contract
          escrows USDC too (toggle in the <Link href="/app">app</Link>), and on mainnet it can hold any Stellar asset.
        </p>
      </div>

      <p className="muted" style={{ marginTop: 28, fontSize: ".88rem" }}>Testnet only — no real funds. Bearer instrument: whoever holds the code can redeem, like cash. NGN values are estimates.</p>

      {confetti && <div className="confetti">{Array.from({ length: 60 }).map((_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ["#b6f34c", "#ffb020", "#f4f1e4"][i % 3], animationDelay: `${(i % 12) * 0.12}s` }} />
      ))}</div>}
      <div className="toast-wrap">{toasts.map((t) => <div key={t.id} className={`toast ${t.err ? "err" : ""}`}>{t.msg}</div>)}</div>
    </main>
  );
}
