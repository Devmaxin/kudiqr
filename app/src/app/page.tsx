"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { connectWallet, createVoucher, redeemVoucher, refundVoucher } from "@/lib/stellar";
import { generateSecret, secretToCode, codeToSecret, sha256 } from "@/lib/voucher";
import { VOUCHER_CONTRACT_ID, EXPLORER_TX } from "@/lib/config";

type Mine = { id: string; code: string; amount: string; created: string; hash: string };

export default function Home() {
  const [address, setAddress] = useState("");
  const [amount, setAmount] = useState("10");
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ code: string; qr: string; tx: string } | null>(null);
  const [redeemCode, setRedeemCode] = useState("");
  const [redeemTx, setRedeemTx] = useState("");
  const [mine, setMine] = useState<Mine[]>([]);

  useEffect(() => { setMine(JSON.parse(localStorage.getItem("kudiqr-mine") ?? "[]")); }, []);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError("");
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(""); }
  }

  const connect = () => run("connect", async () => setAddress(await connectWallet()));

  const create = () => run("create", async () => {
    const secret = generateSecret();
    const code = secretToCode(secret);
    const hash = await sha256(secret);
    const { hash: tx, result } = await createVoucher(address, hash, amount, days);
    const qr = await QRCode.toDataURL(code, { width: 280, margin: 2 });
    setCreated({ code, qr, tx });
    const entry: Mine = { id: String(result), code, amount, created: new Date().toISOString(), hash: tx };
    const next = [entry, ...mine]; setMine(next);
    localStorage.setItem("kudiqr-mine", JSON.stringify(next));
  });

  const redeem = () => run("redeem", async () => {
    const secret = codeToSecret(redeemCode);
    const { hash: tx } = await redeemVoucher(address, secret, address);
    setRedeemTx(tx);
  });

  const refund = (id: string) => run("refund" + id, async () => {
    await refundVoucher(address, Number(id));
    alert("Refund submitted. Voucher #" + id + " returned to your wallet.");
  });

  return (
    <main>
      <p className="muted">STELLAR HACKS: FULL ORBIT · TESTNET</p>
      <h1>KudiQR</h1>
      <p>Hand over value with <strong>no internet</strong> — paper, SMS, Bluetooth. The recipient redeems later on Stellar. Built for markets, transport and bad-network areas.</p>
      {!VOUCHER_CONTRACT_ID && <p className="err">Contract ID not configured yet (NEXT_PUBLIC_VOUCHER_CONTRACT_ID). See README deployment step.</p>}
      <div className="row no-print">
        {address ? <p className="ok">Connected: {address.slice(0, 6)}…{address.slice(-6)}</p>
          : <button onClick={connect} disabled={!!busy}>Connect Freighter (Testnet)</button>}
      </div>
      {error && <p className="err">{error}</p>}

      <section className="card no-print">
        <h2>Create a voucher</h2>
        <p className="muted">Funds lock in a Soroban escrow against a secret code only you see. Give the code/QR to anyone, offline.</p>
        <label>Amount (XLM, testnet)</label>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
        <label>Expires in</label>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={1}>1 day</option><option value={7}>7 days</option><option value={30}>30 days</option>
        </select>
        <button onClick={create} disabled={!address || !!busy}>{busy === "create" ? "Locking funds…" : "Create voucher"}</button>
      </section>

      {created && (
        <section className="voucher">
          <h2>🎟️ KudiQR — {amount} XLM</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={created.qr} alt="Voucher QR code" width={280} height={280} />
          <p className="code">{created.code}</p>
          <p>Anyone with this code can redeem it once, before expiry. Treat it like cash.</p>
          <p className="no-print"><a href={EXPLORER_TX(created.tx)} target="_blank" rel="noreferrer">View creation transaction</a>{" "}
          <button className="secondary" onClick={() => window.print()}>Print voucher</button></p>
        </section>
      )}

      <section className="card no-print">
        <h2>Redeem a voucher</h2>
        <p className="muted">Got a code offline? Enter it here when you have network. Funds go to your connected wallet.</p>
        <label>Voucher code</label>
        <input value={redeemCode} onChange={(e) => setRedeemCode(e.target.value)} placeholder="KUDI-XXXX-XXXX-…" />
        <button onClick={redeem} disabled={!address || !!busy}>{busy === "redeem" ? "Redeeming…" : "Redeem to my wallet"}</button>
        {redeemTx && <p className="ok">Redeemed! <a href={EXPLORER_TX(redeemTx)} target="_blank" rel="noreferrer">View transaction</a></p>}
      </section>

      {mine.length > 0 && (
        <section className="card no-print">
          <h2>My vouchers (this device)</h2>
          {mine.map((v) => (
            <div key={v.hash} className="row">
              <span>#{v.id} · {v.amount} XLM · {new Date(v.created).toLocaleDateString()}</span>
              <span><a href={EXPLORER_TX(v.hash)} target="_blank" rel="noreferrer">tx</a>{" "}
              <button className="secondary" onClick={() => refund(v.id)} disabled={!address || !!busy}>Refund (after expiry)</button></span>
            </div>
          ))}
        </section>
      )}
      <p className="muted">Testnet only — no real funds. Bearer instrument: whoever holds the code can redeem, like cash.</p>
    </main>
  );
}
