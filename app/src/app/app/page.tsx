"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import QRCode from "qrcode";
import { createVoucher, redeemVoucher, refundVoucher, getBalance, fundWithFriendbot, addUsdcTrustline, getUsdcBalance } from "@/lib/stellar";
import { connectWallet, connectWith, disconnectWallet, detectInjected, bitgetDeepLink, WC_PROJECT_ID, type WalletId } from "@/lib/wallet";
import { generateSecret, secretToCode, codeToSecret, sha256 } from "@/lib/voucher";
import { EXPLORER_TX, VOUCHER_CONTRACT_ID, USDC_VOUCHER_CONTRACT_ID, type AssetCode } from "@/lib/config";
import VoucherCard, { redeemUrl } from "@/components/VoucherCard";
import { toPng } from "html-to-image";
import { Banknote, CheckCircle2, Clock, Copy, Droplets, ExternalLink, History, Hourglass, LoaderCircle, LogOut, MessageCircle, MessageSquare, Printer, RefreshCcw, Sparkles, Share2, Download, ScanLine, Ticket, Undo2, Wallet, WalletCards, Smartphone, Link2, Info, ExternalLink as ExtIcon, type LucideIcon } from "lucide-react";

const TABS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "create", label: "Create", icon: Ticket },
  { id: "redeem", label: "Redeem", icon: Banknote },
  { id: "mine", label: "My vouchers", icon: WalletCards },
  { id: "activity", label: "Activity", icon: History },
];

type Voucher = { id: string; code: string; amount: string; asset?: AssetCode; note: string; created: string; expiry: number; tx: string; qr?: string; status: string };
type Toast = { id: number; msg: string; err?: boolean };
const PRESETS: Record<AssetCode, string[]> = { XLM: ["5", "10", "25", "50", "100"], USDC: ["1", "5", "10", "25", "50"] };
const FALLBACK_NGN = 520; // labelled estimate if price fetch fails

function AppInner() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") === "redeem" ? "redeem" : "create");
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState<string | null>(null);
  const [amount, setAmount] = useState("10");
  const [days, setDays] = useState(7);
  const [note, setNote] = useState("");
  const [batch, setBatch] = useState(1);
  const [busy, setBusy] = useState("");
  const [created, setCreated] = useState<Voucher[]>([]);
  const [redeemCode, setRedeemCode] = useState(params.get("code") ?? "");
  const [recipient, setRecipient] = useState("");
  const [redeemTx, setRedeemTx] = useState("");
  const [mine, setMine] = useState<Voucher[]>([]);
  const [activity, setActivity] = useState<{ msg: string; tx?: string; at: string }[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confetti, setConfetti] = useState(false);
  const [ngnRate, setNgnRate] = useState<number | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [asset, setAsset] = useState<AssetCode>("XLM");
  const [usdcBalance, setUsdcBalance] = useState<string | null>(null);
  const [demo, setDemo] = useState<Voucher | null>(null);
  const [demoStep, setDemoStep] = useState(0);
  const [demoRecipient, setDemoRecipient] = useState("");
  const [demoTx, setDemoTx] = useState("");
  const [injected, setInjected] = useState({ bitgetStellar: false, metamaskEvm: false, anyEvm: false });

  useEffect(() => {
    setMine(JSON.parse(localStorage.getItem("kudiqr-mine") ?? "[]"));
    setActivity(JSON.parse(localStorage.getItem("kudiqr-activity") ?? "[]"));
    setIsMobile(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
    setInjected(detectInjected());
    const t = setTimeout(() => setInjected(detectInjected()), 1200);
    fetch("https://api.coingecko.com/api/v3/simple/price?ids=stellar&vs_currencies=ngn")
      .then((r) => r.json()).then((j) => setNgnRate(j?.stellar?.ngn ?? null)).catch(() => {});
  }, []);
  useEffect(() => { if (address) { getBalance(address).then(setBalance); getUsdcBalance(address).then(setUsdcBalance); } }, [address, busy]);

  const toast = (msg: string, err = false) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, err }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5200);
  };
  const log = (msg: string, tx?: string) => {
    const next = [{ msg, tx, at: new Date().toISOString() }, ...activity].slice(0, 50);
    setActivity(next); localStorage.setItem("kudiqr-activity", JSON.stringify(next));
  };
  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    try { await fn(); } catch (e) { toast(e instanceof Error ? e.message : String(e), true); }
    finally { setBusy(""); }
  }
  const ngn = useMemo(() => {
    const v = parseFloat(amount || "0") * (asset === "USDC" ? 1550 : (ngnRate ?? FALLBACK_NGN));
    return isFinite(v) ? `≈ ₦${Math.round(v).toLocaleString()}${ngnRate ? "" : " (estimate)"}` : "";
  }, [amount, ngnRate, asset]);

  const connect = () => run("connect", async () => {
    const a = await connectWallet(); setAddress(a); toast("Wallet connected (testnet)");
  });
  const connectDirect = (id: WalletId, label: string) => run("connect", async () => {
    const a = await connectWith(id); setAddress(a); toast(`${label} connected (testnet)`);
  });
  const copyAppLink = async () => { await navigator.clipboard.writeText(window.location.href); toast("Link copied — paste it in your wallet app's browser"); };
  const create = () => run("create", async () => {
    const out: Voucher[] = [];
    for (let i = 0; i < batch; i++) {
      toast(batch > 1 ? `Creating voucher ${i + 1} of ${batch} — approve in wallet…` : "Approve in your wallet…");
      const secret = generateSecret(); const code = secretToCode(secret);
      const hash = await sha256(secret);
      const { hash: tx, result } = await createVoucher(address, hash, amount, days, asset);
      const qr = await QRCode.toDataURL(`https://usekudiqr.vercel.app/app?tab=redeem&code=${encodeURIComponent(code)}`, { width: 260, margin: 2 });
      out.push({ id: String(result), code, amount, asset, note, created: new Date().toISOString(), expiry: Date.now() + days * 86400000, tx, qr, status: "active" });
    }
    setCreated(out);
    const next = [...out.map(({ qr, ...v }) => v), ...mine];
    setMine(next); localStorage.setItem("kudiqr-mine", JSON.stringify(next));
    log(`Created ${out.length} voucher(s) of ${amount} ${asset}`, out[0]?.tx);
    toast(`${out.length} voucher(s) ready — hand over the code offline!`);
  });
  const redeem = () => run("redeem", async () => {
    const secret = codeToSecret(redeemCode);
    const dest = recipient.trim() || address;
    const { hash: tx } = await redeemVoucher(address, secret, dest, asset);
    setRedeemTx(tx); setConfetti(true); setTimeout(() => setConfetti(false), 3000);
    log(`Redeemed voucher to ${dest.slice(0, 6)}…`, tx);
    toast("Redeemed! Funds are in the wallet.");
  });
  const refund = (v: Voucher) => run("refund" + v.id, async () => {
    const { hash: tx } = await refundVoucher(address, Number(v.id), v.asset ?? "XLM");
    const next = mine.map((m) => (m.id === v.id && m.tx === v.tx ? { ...m, status: "refunded" } : m));
    setMine(next); localStorage.setItem("kudiqr-mine", JSON.stringify(next));
    log(`Refunded voucher #${v.id}`, tx); toast(`Voucher #${v.id} refunded to your wallet`);
  });
  const shareText = (v: Voucher) => encodeURIComponent(`KudiQR voucher: ${v.amount} ${v.asset ?? "XLM"}${v.note ? ` (${v.note})` : ""}\nCode: ${v.code}\nRedeem: https://usekudiqr.vercel.app/app?tab=redeem&code=${encodeURIComponent(v.code)}`);
  const [printTarget, setPrintTarget] = useState<"created" | "mine">("created");
  const printCards = (target: "created" | "mine") => {
    setPrintTarget(target);
    setTimeout(() => {
      document.body.classList.add("print-cards");
      const cleanup = () => { document.body.classList.remove("print-cards"); window.removeEventListener("afterprint", cleanup); };
      window.addEventListener("afterprint", cleanup);
      window.print();
      setTimeout(cleanup, 120000);
    }, 60);
  };
  const cardPng = async (v: Voucher): Promise<Blob> => {
    const el = document.getElementById(`kcard-${v.tx}`);
    if (!el) throw new Error("Card not ready yet");
    const url = await toPng(el, { pixelRatio: 3, cacheBust: true });
    return await (await fetch(url)).blob();
  };
  const shareCard = (v: Voucher) => run("share" + v.tx, async () => {
    const blob = await cardPng(v);
    const file = new File([blob], `kudiqr-voucher-${v.amount}${(v.asset ?? "XLM").toLowerCase()}.png`, { type: "image/png" });
    const text = `KudiQR voucher: ${v.amount} ${v.asset ?? "XLM"}${v.note ? ` (${v.note})` : ""}\nCode: ${v.code}\nRedeem: ${redeemUrl(v.code)}`;
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "KudiQR voucher", text });
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      await navigator.clipboard.writeText(text).catch(() => {});
      toast("Card image downloaded + redeem link copied — attach it in WhatsApp");
    }
  });
  const downloadCard = (v: Voucher) => run("dl" + v.tx, async () => {
    const blob = await cardPng(v);
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `kudiqr-voucher-${v.amount}${(v.asset ?? "XLM").toLowerCase()}.png`; a.click();
    toast("Voucher card image saved");
  });
  const demoCreate = () => run("demo-create", async () => {
    const r = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "create" }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? "Demo failed");
    const qr = await QRCode.toDataURL(`https://usekudiqr.vercel.app/app?tab=redeem&code=${encodeURIComponent(j.code)}`, { width: 260, margin: 2 });
    setDemo({ id: j.id, code: j.code, amount: j.amount, asset: "XLM", note: "Judge demo voucher", created: new Date().toISOString(), expiry: j.expiry, tx: j.tx, qr, status: "active" });
    setDemoStep(1); setDemoTx("");
    log("Demo voucher created (demo account)", j.tx);
    toast("Demo voucher created on-chain — now redeem it below");
  });
  const demoRedeem = () => run("demo-redeem", async () => {
    if (!demo) return;
    const r = await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "redeem", code: demo.code, recipient: demoRecipient.trim() || undefined }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error ?? "Demo redeem failed");
    setDemoTx(j.tx); setDemoStep(2); setConfetti(true); setTimeout(() => setConfetti(false), 3000);
    log("Demo voucher redeemed", j.tx);
    toast("Redeemed on Stellar — full loop complete, no wallet needed");
  });
  const daysLeft = (v: Voucher) => Math.max(0, Math.ceil(((v.expiry ?? 0) - Date.now()) / 86400000));

  return (
    <main className="wrap" style={{ padding: "36px 20px 72px", maxWidth: 920 }}>
      <p className="eyebrow">KudiQR app · Stellar testnet</p>
      <h1 className="display" style={{ fontSize: "clamp(2rem,5vw,3rem)", margin: "10px 0" }}>Create. Hand over. <span style={{ color: "var(--lime)" }}>Redeem.</span></h1>

      <div className="card no-print" style={{ marginTop: 18 }}>
        <div className="row">
          <div>
            <b className="icon-heading"><Wallet size={18} strokeWidth={2} aria-hidden /> {address ? "Wallet connected" : "Connect a wallet"}{address && <CheckCircle2 size={16} strokeWidth={2} color="var(--lime)" aria-hidden />}</b>
            <p className="muted" style={{ margin: "6px 0 0" }}>
              {address ? `${address.slice(0, 8)}…${address.slice(-6)}${balance ? ` · ${balance} XLM` : ""}`
                : "Freighter, Albedo (works on mobile browsers — no extension), xBull, Hana, Lobstr, HOT…"}
            </p>
            {!address && isMobile && <p className="muted" style={{ fontSize: ".85rem" }}><Info size={14} strokeWidth={2} aria-hidden /> On mobile, your browser can&apos;t detect wallet apps you have installed — that&apos;s why they show as &ldquo;install&rdquo;. Use <b>Albedo</b> or <b>xBull</b> below (they work right here), or open this page inside your wallet app&apos;s browser.</p>}
            {!address && injected.metamaskEvm && <p className="muted" style={{ fontSize: ".85rem" }}>MetaMask detected — note MetaMask is an EVM wallet and can&apos;t sign Stellar transactions, so it can&apos;t connect to KudiQR. Use a Stellar wallet below.</p>}
          </div>
          {address ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="btn ghost small" disabled={!!busy} onClick={() => run("fund", async () => { await fundWithFriendbot(address); toast("Friendbot sent test XLM"); })}><Droplets size={16} strokeWidth={2} aria-hidden /> Get test XLM</button>
              <button className="btn ghost small" onClick={async () => { await disconnectWallet().catch(() => {}); setAddress(""); }}><LogOut size={16} strokeWidth={2} aria-hidden /> Disconnect</button>
            </div>
          ) : <button className="btn" disabled={!!busy} onClick={connect}>{busy === "connect" ? "Opening wallets…" : "Connect wallet"}</button>}
        </div>
        {!address && isMobile && (
          <div style={{ marginTop: 16, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
            <b className="icon-heading"><Smartphone size={16} strokeWidth={2} aria-hidden /> Connect on this phone</b>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              <button className="btn small" disabled={!!busy} onClick={() => connectDirect("albedo", "Albedo")}>Albedo — works here</button>
              <button className="btn ghost small" disabled={!!busy} onClick={() => connectDirect("xbull", "xBull")}>xBull — works here</button>
              {injected.bitgetStellar
                ? <button className="btn ghost small" disabled={!!busy} onClick={() => connectDirect("BitgetWallet", "Bitget")}>Bitget detected — connect</button>
                : <a className="btn ghost small" href={typeof window !== "undefined" ? bitgetDeepLink(window.location.href) : "#"}>Open in Bitget Wallet <ExtIcon size={14} strokeWidth={2} aria-hidden /></a>}
              {WC_PROJECT_ID
                ? <button className="btn ghost small" disabled={!!busy} onClick={() => connectDirect("wallet_connect", "WalletConnect")}>Freighter / Lobstr (WalletConnect)</button>
                : <span className="muted" style={{ fontSize: ".82rem", alignSelf: "center" }}>Freighter Mobile / Lobstr via WalletConnect: coming once a project ID is configured.</span>}
              <button className="btn ghost small" onClick={copyAppLink}><Link2 size={15} strokeWidth={2} aria-hidden /> Copy link for wallet browser</button>
            </div>
            <p className="muted" style={{ fontSize: ".82rem", marginTop: 10 }}>Already have Bitget/Freighter/Lobstr installed? Tap &ldquo;Open in Bitget Wallet&rdquo; or copy this link and paste it into your wallet app&apos;s built-in browser — then connect there. Set the wallet network to <b>Testnet</b>.</p>
          </div>
        )}
        {!address && !isMobile && injected.bitgetStellar && (
          <p className="muted" style={{ fontSize: ".85rem", marginTop: 12 }}>Bitget Wallet detected in this browser. <button className="btn ghost small" disabled={!!busy} onClick={() => connectDirect("BitgetWallet", "Bitget")}>Connect Bitget directly</button></p>
        )}
      </div>

      <div className="card no-print" style={{ marginTop: 18, borderColor: "var(--lime)" }}>
        <b className="icon-heading"><Sparkles size={18} strokeWidth={2} aria-hidden /> Try the demo — no wallet needed (judges, start here)</b>
        <p className="muted" style={{ margin: "8px 0" }}>One click creates a <b>real 5 XLM testnet voucher</b> from our funded demo account. Then redeem it — to your own address, or back to the demo account. This is clearly a demo; use your own wallet below for your own vouchers.</p>
        {demoStep === 0 && <button className="btn" disabled={!!busy} onClick={demoCreate}>{busy === "demo-create" ? "Creating on-chain…" : "1 · Create my demo voucher"}</button>}
        {demo && demoStep >= 1 && (
          <div style={{ display: "grid", gap: 14, justifyItems: "center" }}>
            <VoucherCard amount={demo.amount} asset="XLM" code={demo.code} note={demo.note} expiry={demo.expiry} qr={demo.qr} ngnRate={ngnRate} status={demoStep === 2 ? "redeemed" : "active"} />
            <p className="muted" style={{ margin: 0, fontSize: ".88rem" }}>Created on-chain · <a href={EXPLORER_TX(demo.tx)} target="_blank" rel="noreferrer">view create tx <ExternalLink size={13} strokeWidth={2} aria-hidden /></a> · Imagine handing this card over offline — then:</p>
            {demoStep === 1 && (<>
              <input value={demoRecipient} onChange={(e) => setDemoRecipient(e.target.value)} placeholder="Your Stellar address G… (optional — empty = demo account)" style={{ width: "100%" }} />
              <button className="btn" disabled={!!busy} onClick={demoRedeem}>{busy === "demo-redeem" ? "Redeeming…" : "2 · Redeem it now"}</button>
            </>)}
            {demoStep === 2 && <p className="ok icon-heading"><CheckCircle2 size={18} strokeWidth={2} aria-hidden /> Loop complete: created → handed over → redeemed. <a href={EXPLORER_TX(demoTx)} target="_blank" rel="noreferrer">View redeem tx <ExternalLink size={14} strokeWidth={2} aria-hidden /></a> <button className="btn ghost small" onClick={() => { setDemo(null); setDemoStep(0); }}>Try again</button></p>}
          </div>
        )}
      </div>

      <div className="tabs no-print">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} className={`tab ${tab === id ? "on" : ""}`} onClick={() => setTab(id)}><Icon size={16} strokeWidth={2} aria-hidden /> {label}</button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
          {tab === "create" && (
            <section className="card" style={{ padding: 28 }}>
              <h2 style={{ marginTop: 0 }}>Create voucher{batch > 1 ? "s" : ""}</h2>
              <p className="muted">Funds lock in Soroban escrow against a secret code only you see. Give the code/QR to anyone, offline.</p>
              <label>Asset</label>
              <div className="presets">
                {(["XLM", "USDC"] as AssetCode[]).map((a) => (
                  <button key={a} className={`preset ${asset === a ? "on" : ""}`} onClick={() => { setAsset(a); setAmount(a === "USDC" ? "5" : "10"); }}>{a}{a === "USDC" ? " (stablecoin)" : ""}</button>
                ))}
              </div>
              {asset === "USDC" && (
                <p className="muted" style={{ fontSize: ".88rem" }}>
                  {USDC_VOUCHER_CONTRACT_ID ? <>USDC vouchers escrow in their own Soroban contract. You need a USDC trustline{address ? (usdcBalance !== null ? <> — yours is set, balance <b>{usdcBalance} USDC</b></> : <> — <button className="btn ghost small" disabled={!!busy} onClick={() => run("trustline", async () => { await addUsdcTrustline(address); toast("USDC trustline added — get testnet USDC from the Circle faucet (faucet.circle.com)"); })}>Add USDC trustline</button></>) : " (connect wallet first)"}. Get free testnet USDC at <a href="https://faucet.circle.com" target="_blank" rel="noreferrer">faucet.circle.com</a> (Stellar testnet).</>
                  : "USDC contract deployment pending — XLM vouchers work today."}
                </p>
              )}
              <label>Amount each ({asset}, testnet) · <span className="ok">{ngn}</span></label>
              <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
              <div className="presets">{PRESETS[asset].map((p) => <button key={p} className={`preset ${amount === p ? "on" : ""}`} onClick={() => setAmount(p)}>{p} {asset}</button>)}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div><label>Expires in</label>
                  <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
                    <option value={1}>1 day</option><option value={3}>3 days</option><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option>
                  </select></div>
                <div><label>How many? (batch)</label>
                  <select value={batch} onChange={(e) => setBatch(Number(e.target.value))}>
                    {[1, 2, 5, 10].map((n) => <option key={n} value={n}>{n} voucher{n > 1 ? "s" : ""}</option>)}
                  </select></div>
              </div>
              <label>Note on voucher (optional, shown to recipient)</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. For generator fuel — Room 12" maxLength={60} />
              <button className="btn" style={{ marginTop: 22 }} disabled={!address || !!busy} onClick={create}>
                {busy === "create" ? "Locking funds…" : address ? `Lock ${amount} ${asset} × ${batch} & create` : "Connect wallet first"}
              </button>
              {batch > 1 && <p className="muted" style={{ fontSize: ".85rem" }}>Batch = {batch} separate escrow transactions; approve each in your wallet. Perfect for events — print the sheet below.</p>}
            </section>
          )}

          {tab === "redeem" && (
            <section className="card" style={{ padding: 28 }}>
              <h2 style={{ marginTop: 0 }}>Redeem a voucher</h2>
              <p className="muted">Got a code offline? Enter it now that you have network. Funds go to your wallet — or paste someone else's address.</p>
              <div className="timeline">
                <div className="tl-step done"><div className="ball"><Ticket size={16} strokeWidth={2} aria-hidden /></div>Code received</div><div className="tl-line" />
                <div className={`tl-step ${redeemCode ? "done" : ""}`}><div className="ball"><ScanLine size={16} strokeWidth={2} aria-hidden /></div>Verify</div><div className="tl-line" />
                <div className={`tl-step ${redeemTx ? "done" : ""}`}><div className="ball"><Banknote size={16} strokeWidth={2} aria-hidden /></div>Paid</div>
              </div>
              <p className="muted" style={{ fontSize: ".88rem" }}>Redeeming a USDC voucher? Select USDC in the Create tab asset toggle first — or just redeem: we try the other contract automatically if needed. Recipient needs a USDC trustline for USDC vouchers.</p>
              <label>Voucher code</label>
              <input value={redeemCode} onChange={(e) => setRedeemCode(e.target.value)} placeholder="KUDI-XXXX-XXXX-…" style={{ fontFamily: "ui-monospace,monospace" }} />
              <label>Recipient address (optional — defaults to your wallet)</label>
              <input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="G… (leave empty for yourself)" />
              <button className="btn" style={{ marginTop: 22 }} disabled={!address || !redeemCode || !!busy} onClick={redeem}>
                {busy === "redeem" ? "Redeeming…" : address ? "Redeem now" : "Connect wallet first"}
              </button>
              {redeemTx && <p className="ok icon-heading"><CheckCircle2 size={18} strokeWidth={2} aria-hidden /> Redeemed! <a href={EXPLORER_TX(redeemTx)} target="_blank" rel="noreferrer">View transaction <ExternalLink size={14} strokeWidth={2} aria-hidden /></a></p>}
            </section>
          )}

          {tab === "mine" && (
            <section className="card" style={{ padding: 28 }}>
              <div className="row no-print"><h2 style={{ margin: 0 }}>My vouchers (this device)</h2>
                {mine.length > 0 && <button className="btn ghost small" onClick={() => printCards("mine")}><Printer size={15} strokeWidth={2} aria-hidden /> Print cards</button>}</div>
              {mine.length === 0 && <p className="muted">None yet — create your first voucher.</p>}
              <div className={printTarget === "mine" ? "mine-grid print-area" : "mine-grid"}>
              {mine.map((v) => (
                <div key={v.tx} className="voucher-wrap">
                  <VoucherCard id={`kcard-${v.tx}`} amount={v.amount} asset={v.asset ?? "XLM"} code={v.code} note={v.note} expiry={v.expiry} ngnRate={v.asset === "USDC" ? 1550 : ngnRate} status={v.status === "refunded" ? "refunded" : v.expiry && v.expiry < Date.now() ? "expired" : "active"} />
                  <div className="mine-actions no-print">
                    <span className="muted" style={{ fontSize: ".85rem" }}>#{v.id} · {v.status === "refunded" ? <span className="status-inline"><Undo2 size={14} strokeWidth={2} aria-hidden /> refunded</span> : v.expiry && v.expiry < Date.now() ? <span className="status-inline"><Hourglass size={14} strokeWidth={2} aria-hidden /> expired — refund available</span> : <span className="status-inline"><Clock size={14} strokeWidth={2} aria-hidden /> {daysLeft(v)} day(s) left</span>}</span>
                    <button className="btn small" disabled={!!busy} onClick={() => shareCard(v)}><Share2 size={15} strokeWidth={2} aria-hidden /> Share card</button>
                    <a className="btn ghost small" href={EXPLORER_TX(v.tx)} target="_blank" rel="noreferrer">tx <ExternalLink size={13} strokeWidth={2} aria-hidden /></a>
                    <button className="btn ghost small" disabled={!address || !!busy || v.status === "refunded"} onClick={() => refund(v)}>{busy === "refund" + v.id ? <LoaderCircle className="spin" size={15} strokeWidth={2} aria-hidden /> : <RefreshCcw size={15} strokeWidth={2} aria-hidden />} Refund</button>
                  </div>
                </div>
              ))}
              </div>
              <p className="muted no-print" style={{ fontSize: ".85rem" }}>Refund works after expiry; before that the contract rejects it (funds stay reserved for the holder).</p>
            </section>
          )}

          {tab === "activity" && (
            <section className="card" style={{ padding: 28 }}>
              <h2 style={{ marginTop: 0 }}>Activity (this device)</h2>
              {activity.length === 0 && <p className="muted">No activity yet.</p>}
              {activity.map((a, i) => (
                <div key={i} className="row" style={{ borderBottom: "1px solid var(--line)", padding: "12px 0" }}>
                  <span>{a.msg}<br /><span className="muted" style={{ fontSize: ".82rem" }}>{new Date(a.at).toLocaleString()}</span></span>
                  {a.tx && <a href={EXPLORER_TX(a.tx)} target="_blank" rel="noreferrer">tx <ExternalLink size={13} strokeWidth={2} aria-hidden /></a>}
                </div>
              ))}
              <p className="muted" style={{ fontSize: ".85rem" }}>Contract: <a href={`https://stellar.expert/explorer/testnet/contract/${VOUCHER_CONTRACT_ID}`} target="_blank" rel="noreferrer">{VOUCHER_CONTRACT_ID.slice(0, 10)}… <ExternalLink size={13} strokeWidth={2} aria-hidden /></a></p>
            </section>
          )}
        </motion.div>
      </AnimatePresence>

      {created.length > 0 && (
        <div className={printTarget === "created" ? "print-area" : ""} style={{ marginTop: 28 }}>
          <div className="row no-print"><h2 className="display icon-heading"><Ticket size={24} strokeWidth={2} aria-hidden /> Your voucher{created.length > 1 ? "s" : ""} — hand over like cash</h2>
            <button className="btn ghost small" onClick={() => printCards("created")}><Printer size={16} strokeWidth={2} aria-hidden /> Print {created.length > 1 ? "sheet of cards" : "card"}</button></div>
          <div className={created.length > 1 ? "sheet" : ""}>
            {created.map((v) => (
              <motion.div key={v.tx} className="voucher-wrap" initial={{ opacity: 0, scale: 0.94, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 160, damping: 18 }}>
                <VoucherCard id={`kcard-${v.tx}`} amount={v.amount} asset={v.asset ?? "XLM"} code={v.code} note={v.note} expiry={v.expiry} qr={v.qr} ngnRate={v.asset === "USDC" ? 1550 : ngnRate} status="active" />
                <p className="muted no-print" style={{ margin: 0, textAlign: "center" }}>Anyone with this card/code can redeem it once. Treat it like cash — share the card image or print it.</p>
                <div className="share-row no-print">
                  <button className="btn small" disabled={!!busy} onClick={() => shareCard(v)}><Share2 size={15} strokeWidth={2} aria-hidden /> Share card</button>
                  <button className="btn ghost small" disabled={!!busy} onClick={() => downloadCard(v)}><Download size={15} strokeWidth={2} aria-hidden /> Save image</button>
                  <button className="btn ghost small" onClick={() => { navigator.clipboard.writeText(v.code); toast("Code copied"); }}><Copy size={15} strokeWidth={2} aria-hidden /> Copy code</button>
                  <a className="btn ghost small" href={`https://wa.me/?text=${shareText(v)}`} target="_blank" rel="noreferrer"><MessageCircle size={15} strokeWidth={2} aria-hidden /> WhatsApp</a>
                  <a className="btn ghost small" href={`sms:?&body=${shareText(v)}`}><MessageSquare size={15} strokeWidth={2} aria-hidden /> SMS</a>
                  <a className="btn ghost small" href={EXPLORER_TX(v.tx)} target="_blank" rel="noreferrer">tx <ExternalLink size={13} strokeWidth={2} aria-hidden /></a>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      <p className="muted no-print" style={{ marginTop: 28, fontSize: ".88rem" }}>Testnet only — no real funds. Bearer instrument: whoever holds the code can redeem, like cash. NGN values are estimates.</p>

      {confetti && <div className="confetti">{Array.from({ length: 60 }).map((_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ["#b6f34c", "#ffb020", "#f4f1e4"][i % 3], animationDelay: `${(i % 12) * 0.12}s` }} />
      ))}</div>}
      <div className="toast-wrap">{toasts.map((t) => <div key={t.id} className={`toast ${t.err ? "err" : ""}`}>{t.msg}</div>)}</div>
    </main>
  );
}

export default function AppPage() {
  return <Suspense fallback={<main className="wrap" style={{ padding: 40 }}>Loading KudiQR…</main>}><AppInner /></Suspense>;
}
