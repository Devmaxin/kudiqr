"use client";
import Link from "next/link";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { useRef } from "react";
import VoucherCard from "@/components/VoucherCard";
import { VOUCHER_CONTRACT_ID, EXPLORER_TX } from "@/lib/config";
import { Ambulance, ArrowRight, ArrowUpRight, BriefcaseBusiness, Bus, CheckCircle2, Gift, GraduationCap, Plus, ShieldCheck, ShoppingCart, Sparkles, Store, Ticket, Users, WifiOff, type LucideIcon } from "lucide-react";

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
  { icon: ShoppingCart, title: "The market stall", text: "Transfer hangs, POS says “network error”, queue grows. The seller can't wait for your bank app to wake up." },
  { icon: Bus, title: "The motor park", text: "Conductors and drivers move fast and signal drops between towns. Cash is king — and a robbery risk." },
  { icon: GraduationCap, title: "The hostel corridor", text: "Splitting generator fuel, food runs and printing money among roommates shouldn't need everybody online at once." },
];
const steps = [
  { n: "01", title: "Lock it online", text: "Sender locks XLM in a Soroban escrow contract against a secret code generated on their device. Only the hash of the secret goes on-chain." },
  { n: "02", title: "Hand it over offline", text: "Print it, read the code aloud, send it by SMS, show the QR. No internet, no wallet, no account needed at the moment of handover." },
  { n: "03", title: "Redeem when back online", text: "Recipient enters the code in any Stellar wallet. The contract verifies it, pays out, and marks the voucher spent — double-spending is impossible." },
];
const uses = [
  { icon: Ticket, title: "Event & campus bounties", text: "Batch-create 10 vouchers, print the sheet, hand them out at the door. Unclaimed ones refund automatically after expiry." },
  { icon: Users, title: "Family support, sent ahead", text: "Create vouchers before you travel. Your people redeem when they reach network — no “send account number” dance." },
  { icon: BriefcaseBusiness, title: "Pay helpers & riders", text: "A code by SMS is payment they can collect later, even if their phone is dead right now." },
  { icon: Store, title: "Market-day float", text: "Traders accept voucher codes all day offline and redeem the stack in the evening in one session." },
  { icon: Gift, title: "Gifts that feel like cash", text: "A printed KudiQR card in an envelope — bearer value with bank-grade settlement behind it." },
  { icon: Ambulance, title: "Emergency value", text: "Pre-made vouchers in a drawer. Whoever holds one can redeem it when it matters, no PINs to remember." },
];
const faqs = [
  ["Is this real money?", "This demo runs on Stellar testnet with free test XLM — no real funds. The same contract is token-agnostic, so on mainnet it can escrow USDC or any Stellar asset."],
  ["What if someone copies my code?", "A voucher is a bearer instrument, like cash: whoever redeems first gets paid, and the contract then marks it spent. Treat the code like banknotes. Recipient-locked vouchers are on the roadmap."],
  ["Do I need a wallet to receive?", "Not at handover — you just hold the paper/SMS code. To redeem you need any Stellar wallet (Freighter, Lobstr, Albedo on mobile…) or you can paste an address."],
  ["What if nobody redeems it?", "After the expiry you choose (1–30 days), the sender reclaims the full amount from the escrow with one click."],
  ["How is this different from a bank transfer?", "A transfer needs both sides and the network alive at the same moment. KudiQR separates the handover from settlement: value changes hands offline, Stellar settles it later."],
];

function HeroCard() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5), my = useMotionValue(0.5);
  const rotateY = useSpring(useTransform(mx, [0, 1], [-16, 16]), { stiffness: 140, damping: 16 });
  const rotateX = useSpring(useTransform(my, [0, 1], [12, -12]), { stiffness: 140, damping: 16 });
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
        <div className="wrap hero-grid">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <span className="pill"><span className="dot" /> Built for bad-network Nigeria · Stellar Hacks: Full Orbit</span>
            <h1>Offline money,<br />handed over <span className="hl">like cash</span>,<br />settled on <span className="hl2">Stellar</span>.</h1>
            <p className="lede">KudiQR turns crypto into a paper voucher. Lock value in a Soroban escrow, hand over a code or QR with zero internet, and let the recipient redeem later — double-spend proof, refundable if unclaimed.</p>
            <div className="cta-row">
              <Link className="btn" href="/demo"><Sparkles size={18} strokeWidth={2} aria-hidden /> Try the demo — no wallet needed <ArrowRight size={18} strokeWidth={2} aria-hidden /></Link>
              <Link className="btn ghost" href="/app"><Ticket size={18} strokeWidth={2} aria-hidden /> Create a voucher</Link>
              <Link className="btn ghost" href="/app?tab=redeem">Redeem a code</Link>
            </div>
            <p className="muted" style={{ marginTop: 18, fontSize: ".9rem" }}>XLM + USDC vouchers · Works with Freighter, Albedo (mobile), xBull, Hana, Lobstr & more · Free testnet funds via friendbot/Circle faucet</p>
          </motion.div>
          <motion.div className="vcard-scene" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.15 }}>
            <div className="chip-float" style={{ top: 0, left: 0 }}><WifiOff size={16} strokeWidth={2} aria-hidden /> No network? No problem.</div>
            <div className="chip-float" style={{ bottom: 6, right: 0, animationDelay: "1.2s" }}><CheckCircle2 size={16} strokeWidth={2} aria-hidden /> Redeemed on Stellar</div>
            <HeroCard />
          </motion.div>
        </div>
      </div>

      <section style={{ paddingTop: 8 }}>
        <div className="wrap">
          <div className="stats">
            <div className="stat"><b>0</b><span>internet needed at handover</span></div>
            <div className="stat"><b>~5s</b><span>Stellar settlement when redeeming</span></div>
            <div className="stat"><b>6/6</b><span>contract tests passing (double-spend, expiry…)</span></div>
            <div className="stat"><b>Live</b><span>contract {VOUCHER_CONTRACT_ID.slice(0, 8)}…{VOUCHER_CONTRACT_ID.slice(-4)} on testnet</span></div>
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <motion.div {...fade}>
            <p className="eyebrow">The problem</p>
            <h2 className="big">Payments die exactly where<br />people need them most.</h2>
            <p className="sub">Card machines, bank apps and mobile money all demand signal at the moment of payment. Cash works offline but is unsafe to carry and impossible to send ahead. Crypto normally needs both parties online. KudiQR breaks that assumption.</p>
          </motion.div>
          <div className="grid3">
            {problems.map((p, i) => (
              <motion.div key={p.title} className="card" {...fade} transition={{ ...fade.transition, delay: i * 0.12 }}>
                <div className="icon"><I icon={p.icon} size={26} /></div><h3>{p.title}</h3><p>{p.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" style={{ background: "var(--ink2)", borderBlock: "1px solid var(--line)" }}>
        <div className="wrap">
          <motion.div {...fade}>
            <p className="eyebrow">How it works</p>
            <h2 className="big">Online once. Offline handover.<br />Settled forever.</h2>
          </motion.div>
          <div className="grid3">
            {steps.map((s, i) => (
              <motion.div key={s.n} className="card" {...fade} transition={{ ...fade.transition, delay: i * 0.12 }}>
                <div className="step-num">{s.n}</div><h3>{s.title}</h3><p>{s.text}</p>
              </motion.div>
            ))}
          </div>
          <motion.div className="card" {...fade} style={{ marginTop: 18 }}>
            <h3 className="icon-heading"><ShieldCheck size={22} strokeWidth={2} aria-hidden /> How the escrow protects everyone</h3>
            <p>The secret code is generated on the sender's device; only its SHA-256 hash is stored in the Soroban contract with the locked funds. Redemption reveals the secret, the contract checks the hash, pays the recipient and burns the voucher in the same transaction. Wrong codes fail, copied codes can't be spent twice, expired vouchers refund to the sender. Proof on testnet: <a href={EXPLORER_TX("af8027d0781c5adaddf8ca8adb4c3ad56894baabefa2d796259bde65644064e6")} target="_blank" rel="noreferrer">voucher creation tx</a> · <a href={EXPLORER_TX("e729b971aaed11359a09275c33de5edc735cc8be1b6ce955487d4c308b77f1fa")} target="_blank" rel="noreferrer">redemption tx</a>.</p>
          </motion.div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <motion.div {...fade}>
            <p className="eyebrow">Use cases</p>
            <h2 className="big">Made for real life,<br />not just demos.</h2>
          </motion.div>
          <div className="grid3">
            {uses.map((u, i) => (
              <motion.div key={u.title} className="card" {...fade} transition={{ ...fade.transition, delay: (i % 3) * 0.1 }}>
                <div className="icon"><I icon={u.icon} size={26} /></div><h3>{u.title}</h3><p>{u.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ paddingTop: 0 }}>
        <div className="wrap" style={{ maxWidth: 820 }}>
          <motion.div {...fade}>
            <p className="eyebrow">FAQ</p>
            <h2 className="big">Questions, answered straight.</h2>
            {faqs.map(([q, a]) => (
              <details key={q}><summary>{q}<Plus className="faq-icon" size={20} strokeWidth={2} aria-hidden /></summary><p>{a}</p></details>
            ))}
            <div className="cta-row" style={{ marginTop: 36 }}>
              <Link className="btn" href="/demo">Try the demo on testnet <ArrowRight size={18} strokeWidth={2} aria-hidden /></Link>
              <a className="btn ghost" href="https://github.com/Devmaxin/kudiqr" target="_blank" rel="noreferrer">Read the code <ArrowUpRight size={16} strokeWidth={2} aria-hidden /></a>
            </div>
          </motion.div>
        </div>
      </section>
    </main>
  );
}
