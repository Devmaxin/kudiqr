"use client";
import Link from "next/link";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { useRef } from "react";
import VoucherCard from "@/components/VoucherCard";
import { VOUCHER_CONTRACT_ID, EXPLORER_TX } from "@/lib/config";
import { ArrowRight, ArrowUpRight, Banknote, BriefcaseBusiness, Bus, CheckCircle2, GraduationCap, HandCoins, Hash, Lock, MessageSquare, Play, Plus, Printer, QrCode, RotateCcw, ShieldCheck, Sparkles, Store, Ticket, Users, WifiOff, XCircle, type LucideIcon } from "lucide-react";

const I = ({ icon: Icon, size = 20 }: { icon: LucideIcon; size?: number }) => (
  <Icon size={size} strokeWidth={2} aria-hidden />
);

const fade = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.6, ease: [0.2, 0.8, 0.3, 1] as const },
};

const problems = [
  { icon: WifiOff, bg: "#dff2ff", title: "No signal, no transfer", text: "Bank apps, POS machines and mobile money need a live connection. In a blackout area or a crowded market, payment simply waits." },
  { icon: Banknote, bg: "#ffe9a8", title: "Cash runs out", text: "Exact change, ATM queues, and carrying notes around are their own risk. Value should travel like cash without being cash." },
  { icon: ShieldCheck, bg: "#ecffa6", title: "Trust needs proof", text: "A promise to “send it later” is not payment. Funds locked in escrow first means the voucher is already backed." },
];
const steps = [
  { n: "1", icon: Lock, title: "Create & lock", text: "Pick an amount in XLM or USDC, add a note and expiry, and lock it in a Stellar escrow contract. You get a lime voucher card with a QR code.", tag: "Online · about a minute" },
  { n: "2", icon: HandCoins, title: "Hand it over offline", text: "Show the card, share it as an image, print it, or read the code aloud. No network, no account, no app needed on the receiving side — like handing over cash.", tag: "Offline · anywhere" },
  { n: "3", icon: ArrowUpRight, title: "Redeem online", text: "Whoever holds the voucher scans it and redeems to any Stellar address. The escrow pays out once — then the voucher is spent for good.", tag: "Online · settled on Stellar" },
];
const security = [
  { icon: Lock, bg: "#0a1a10", fg: "#c9f73a", title: "Escrow-locked funds", text: "Money is locked in a Soroban contract before the voucher exists. It can only go to the redeemer — or back to you after expiry." },
  { icon: XCircle, bg: "#ecffa6", fg: "#0a1a10", title: "Double-spend impossible", text: "Redemption burns the voucher on-chain in the same transaction. A copied card after redemption is worth nothing." },
  { icon: Hash, bg: "#ffe9a8", fg: "#0a1a10", title: "Secret stays secret", text: "Only a SHA-256 hash of the voucher secret is stored on-chain. The chain can verify it without ever seeing it." },
  { icon: RotateCcw, bg: "#dff2ff", fg: "#0a1a10", title: "Refund after expiry", text: "Not redeemed in time? The full amount returns to the sender. Nothing gets stranded." },
];
const uses = [
  { icon: GraduationCap, cls: "u1", title: "Hostel & campus", text: "Split generator fuel, water, or food money with roommates — hand over a voucher, settle later." },
  { icon: Store, cls: "u2", title: "Markets & traders", text: "Pay a supplier when transfers are down. They redeem when the network returns." },
  { icon: Bus, cls: "u3", title: "Travel & transport", text: "Give a driver or agent value on the road, no signal required at the handover." },
  { icon: Users, cls: "u4", title: "Family support", text: "Send help home as a printed card through someone travelling — redeemable by whoever holds it." },
  { icon: Ticket, cls: "u5", title: "Events & giveaways", text: "Batch-create vouchers for prizes, airdrops, or community rewards, each with its own expiry." },
  { icon: BriefcaseBusiness, cls: "u6", title: "Agents & field work", text: "Disburse to field teams in low-connectivity areas and track redemption on-chain." },
];
const faqs = [
  ["Does the receiver need a wallet or app?", "No. Receiving is just holding the card, image, or printout. A Stellar address is only needed at redemption, and it can be any address — Freighter, Albedo on mobile, xBull, Lobstr, or a pasted address."],
  ["What if someone copies my voucher?", "A voucher is a bearer instrument, like cash: whoever redeems first gets paid, and the contract then marks it spent. Treat the code like banknotes. Recipient-locked vouchers are on the roadmap."],
  ["What happens when a voucher expires?", "After the expiry you choose (1–30 days), the sender reclaims the full amount from the escrow with one click. Unclaimed batch vouchers refund the same way."],
  ["Which assets and network?", "XLM and USDC vouchers, each escrowed in its own Soroban contract on Stellar testnet. USDC recipients need a USDC trustline — the app helps add one."],
  ["Is this real money?", "This runs on Stellar testnet with free test funds — no real money. The same contract is token-agnostic, so on mainnet it can escrow USDC or any Stellar asset."],
];

function HeroCard() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5), my = useMotionValue(0.5);
  const rotateY = useSpring(useTransform(mx, [0, 1], [-10, 10]), { stiffness: 140, damping: 16 });
  const rotateX = useSpring(useTransform(my, [0, 1], [8, -8]), { stiffness: 140, damping: 16 });
  const glareX = useTransform(mx, [0, 1], ["8%", "92%"]);
  const glareY = useTransform(my, [0, 1], ["-6%", "70%"]);
  const onMove = (e: React.PointerEvent) => {
    if (reduce || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  };
  const onLeave = () => { mx.set(0.5); my.set(0.5); };
  return (
    <div className="hero-card-wrap" ref={ref} onPointerMove={onMove} onPointerLeave={onLeave}>
      <motion.div className="hero-tilt" style={reduce ? undefined : { rotateX, rotateY, ["--gx" as string]: glareX, ["--gy" as string]: glareY }}>
        <VoucherCard amount="25" code="KUDI-7F3K-9QX2-…" qrCode="KUDI-7F3K-9QX2-M4HT-8KDP-2W6N-7QRS-TU" note="For generator fuel — Room 12" daysLeft={7} ngnRate={520} status="active" demo />
      </motion.div>
    </div>
  );
}

export default function Landing() {
  return (
    <main>
      <div className="hero">
        <div className="hero-blob" style={{ width: 380, height: 105, left: 30, top: 150 }} />
        <div className="hero-blob" style={{ width: 330, height: 95, right: 40, top: 185 }} />
        <div className="wrap" style={{ position: "relative" }}>
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <span className="pill"><span className="dot" /> Live on Stellar testnet · XLM &amp; USDC escrow</span>
            <h1>Offline money <span className="qr-chip"><QrCode size={22} strokeWidth={2.4} aria-hidden /> QR</span><br />handed over like <span className="mark">cash.</span></h1>
            <p className="lede">Lock funds in escrow, hand over a QR voucher card with no network at all, and whoever holds it redeems online. Settled on Stellar.</p>
            <div className="cta-row">
              <Link className="btn" href="/app">Create a voucher <ArrowRight size={18} strokeWidth={2} aria-hidden /></Link>
              <Link className="btn ghost" href="/demo"><Play size={17} strokeWidth={2} aria-hidden /> Try the 60-second demo</Link>
            </div>
          </motion.div>
          <motion.div className="hero-stage" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.15 }}>
            <div className="stage-back amber" /><div className="stage-back ink" />
            <div className="chip-float" style={{ top: 40, left: -150 }}><span className="ic"><WifiOff size={18} strokeWidth={2} aria-hidden /></span><span><b>No network needed</b><small>Hand it over anywhere</small></span></div>
            <div className="chip-float" style={{ top: 20, right: -150, animationDelay: "1.2s" }}><span className="ic amber"><ArrowUpRight size={18} strokeWidth={2} aria-hidden /></span><span><b>Redeem online</b><small>To any Stellar address</small></span></div>
            <div className="chip-float" style={{ bottom: 24, right: -120, animationDelay: "2s" }}><span className="ic lime"><RotateCcw size={18} strokeWidth={2} aria-hidden /></span><span><b>Refund after expiry</b><small>Back to the sender</small></span></div>
            <div className="vcard-scene"><HeroCard /></div>
          </motion.div>
          <div className="trust-row">
            <span><CheckCircle2 size={16} strokeWidth={2} aria-hidden /> Escrow-locked</span>
            <span><CheckCircle2 size={16} strokeWidth={2} aria-hidden /> Double-spend impossible</span>
            <span><CheckCircle2 size={16} strokeWidth={2} aria-hidden /> Print or share as image</span>
          </div>
          <p className="muted" style={{ marginTop: 22, fontSize: ".9rem", fontWeight: 600 }}>Works with Freighter, Albedo (mobile), xBull, Hana, Lobstr &amp; more · Free testnet funds via friendbot / Circle faucet · Contract {VOUCHER_CONTRACT_ID.slice(0, 8)}…{VOUCHER_CONTRACT_ID.slice(-4)}</p>
        </div>
      </div>

      <section className="sec-problem center">
        <div className="wrap">
          <motion.div {...fade}>
            <span className="kick">The problem</span>
            <h2 className="big">Money stops when<br />the network does.</h2>
            <p className="sub">Transfers fail, POS machines hang, and cash is not always at hand. KudiQR keeps value moving through the outage — the handover needs no signal at all.</p>
          </motion.div>
          <div className="grid3" style={{ textAlign: "left" }}>
            {problems.map((p, i) => (
              <motion.div key={p.title} className="card" {...fade} transition={{ ...fade.transition, delay: i * 0.12 }}>
                <div className="icon" style={{ background: p.bg }}><I icon={p.icon} size={26} /></div><h3>{p.title}</h3><p>{p.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="sec-how center">
        <div className="wrap">
          <motion.div {...fade}>
            <span className="kick">How it works</span>
            <h2 className="big">Lock it. Hand it over.<br />Redeem it.</h2>
            <p className="sub">Three steps, and only the first and last need internet.</p>
          </motion.div>
          <div className="grid3" style={{ textAlign: "left" }}>
            {steps.map((s, i) => (
              <motion.div key={s.n} className="card step-card" {...fade} transition={{ ...fade.transition, delay: i * 0.12 }}>
                <div className="step-num">{s.n}</div>
                <div className="icon"><I icon={s.icon} size={26} /></div><h3>{s.title}</h3><p>{s.text}</p>
                <span className="step-tag">{s.tag}</span>
              </motion.div>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 28, fontWeight: 600 }}>Proof on testnet: <a href={EXPLORER_TX("af8027d0781c5adaddf8ca8adb4c3ad56894baabefa2d796259bde65644064e6")} target="_blank" rel="noreferrer">voucher creation tx</a> · <a href={EXPLORER_TX("e729b971aaed11359a09275c33de5edc735cc8be1b6ce955487d4c308b77f1fa")} target="_blank" rel="noreferrer">redemption tx</a></p>
        </div>
      </section>

      <section className="sec-share">
        <div className="wrap share-grid">
          <motion.div {...fade}>
            <span className="kick">The voucher card</span>
            <h2 className="big">One card.<br />Share it, print it,<br />hand it over.</h2>
            <p className="sub">The same card carries the amount, your message, the code, and the QR — everything the holder needs, nothing they don’t.</p>
            <div className="feat"><span className="ic"><Sparkles size={20} strokeWidth={2} aria-hidden /></span><span><b>Share as image</b><p>Send the card on WhatsApp or SMS. The image is the voucher.</p></span></div>
            <div className="feat"><span className="ic"><Printer size={20} strokeWidth={2} aria-hidden /></span><span><b>Print it</b><p>A clean print layout turns any voucher into paper money you can hand over — batch sheets for events too.</p></span></div>
            <div className="feat"><span className="ic"><MessageSquare size={20} strokeWidth={2} aria-hidden /></span><span><b>Message on the card</b><p>“For generator fuel — Room 12.” The note travels with the money.</p></span></div>
          </motion.div>
          <motion.div className="share-card-tilt" {...fade}>
            <VoucherCard amount="10" asset="USDC" code="KUDI-8M2P-4RT7-…" qrCode="KUDI-8M2P-4RT7-M4HT-8KDP-2W6N-7QRS-TU" note="For generator fuel — Room 12" daysLeft={3} ngnRate={1550} status="active" demo />
          </motion.div>
        </div>
      </section>

      <section id="security" className="sec-security center">
        <div className="wrap">
          <motion.div {...fade}>
            <span className="kick">Security</span>
            <h2 className="big">Bearer value,<br />backed by escrow.</h2>
            <p className="sub">The secret lives in the voucher; only its hash sits on-chain. Holding the card is holding the value — so guard it like cash.</p>
          </motion.div>
          <div className="grid2" style={{ textAlign: "left" }}>
            {security.map((s, i) => (
              <motion.div key={s.title} className="card" {...fade} transition={{ ...fade.transition, delay: (i % 2) * 0.1 }} style={{ display: "flex", gap: 18 }}>
                <div className="icon" style={{ background: s.bg, color: s.fg, flex: "none" }}><I icon={s.icon} size={24} /></div>
                <div><h3 style={{ marginTop: 4 }}>{s.title}</h3><p>{s.text}</p></div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="use" className="sec-use center">
        <div className="wrap">
          <motion.div {...fade}>
            <span className="kick">Use cases</span>
            <h2 className="big">Built for the moments<br />networks fail.</h2>
          </motion.div>
          <div className="grid3" style={{ textAlign: "left" }}>
            {uses.map((u, i) => (
              <motion.div key={u.title} className={`card ucard ${u.cls}`} {...fade} transition={{ ...fade.transition, delay: (i % 3) * 0.1 }}>
                <div className="icon"><I icon={u.icon} size={26} /></div><h3>{u.title}</h3><p>{u.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="sec-faq center">
        <div className="wrap">
          <motion.div {...fade}>
            <span className="kick">FAQ</span>
            <h2 className="big">Questions, answered.</h2>
            <div className="faq-wrap">
              {faqs.map(([q, a], i) => (
                <details key={q} open={i === 0}><summary>{q}<Plus className="faq-icon" size={20} strokeWidth={2} aria-hidden /></summary><p>{a}</p></details>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <div className="wrap">
        <motion.div className="cta-panel" {...fade}>
          <h2>Hand over money,<br />even offline.</h2>
          <p>Create your first voucher in about a minute, or try the 60-second demo — no wallet needed to see it work.</p>
          <div className="cta-row" style={{ justifyContent: "center", marginTop: 0 }}>
            <Link className="btn" href="/app">Create a voucher <ArrowRight size={18} strokeWidth={2} aria-hidden /></Link>
            <Link className="btn ghost" href="/demo"><Play size={17} strokeWidth={2} aria-hidden /> Try the demo</Link>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
