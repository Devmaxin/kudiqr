import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import {
  Keypair, TransactionBuilder, rpc, Address, nativeToScVal, Contract, scValToNative, StrKey,
} from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL, VOUCHER_CONTRACT_ID } from "@/lib/config";
import { secretToCode, codeToSecret } from "@/lib/voucher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Judge-proof demo: a funded TESTNET demo account (secret only in env
// DEMO_ACCOUNT_SECRET, never committed) creates a real 5 XLM voucher and can
// redeem demo vouchers, so judges need no wallet setup to see the full loop.
// Basic in-memory rate limit per IP.
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  list.push(now); hits.set(ip, list);
  return list.length > 6;
}

const server = new rpc.Server(RPC_URL);
const contract = new Contract(VOUCHER_CONTRACT_ID);

async function submit(kp: Keypair, op: ReturnType<Contract["call"]>) {
  const account = await server.getAccount(kp.publicKey());
  let tx = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(op).setTimeout(120).build();
  tx = await server.prepareTransaction(tx);
  tx.sign(kp);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") throw new Error("Transaction rejected by network");
  let st = await server.getTransaction(sent.hash);
  for (let i = 0; i < 30 && st.status === "NOT_FOUND"; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    st = await server.getTransaction(sent.hash);
  }
  if (st.status !== "SUCCESS") throw new Error(`Transaction failed: ${st.status}`);
  return { hash: sent.hash, result: st.returnValue ? scValToNative(st.returnValue) : null };
}

export async function POST(req: NextRequest) {
  const secret = process.env.DEMO_ACCOUNT_SECRET;
  if (!secret) return NextResponse.json({ error: "Demo is not configured on this deployment (DEMO_ACCOUNT_SECRET unset)." }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip)) return NextResponse.json({ error: "Demo rate limit — please wait a few minutes or use your own wallet." }, { status: 429 });
  let body: { action?: string; code?: string; recipient?: string };
  try { body = await req.json(); } catch { body = {}; }
  const kp = Keypair.fromSecret(secret);
  try {
    if (body.action === "create") {
      const voucherSecret = randomBytes(16);
      const code = secretToCode(new Uint8Array(voucherSecret));
      const hash = createHash("sha256").update(voucherSecret).digest();
      const expiry = Math.floor(Date.now() / 1000) + 7 * 86400;
      const created = await submit(kp, contract.call("create_voucher",
        new Address(kp.publicKey()).toScVal(),
        nativeToScVal(hash, { type: "bytes" }),
        nativeToScVal(50_000_000n, { type: "i128" }), // 5 XLM
        nativeToScVal(BigInt(expiry), { type: "u64" })));
      return NextResponse.json({
        code, id: String(created.result), tx: created.hash, amount: "5", asset: "XLM",
        expiry: expiry * 1000, demoAccount: kp.publicKey(),
      });
    }
    if (body.action === "redeem") {
      if (!body.code) return NextResponse.json({ error: "Missing voucher code" }, { status: 400 });
      const recipient = (body.recipient ?? "").trim() || kp.publicKey();
      if (!StrKey.isValidEd25519PublicKey(recipient))
        return NextResponse.json({ error: "Recipient must be a valid Stellar address (G…)" }, { status: 400 });
      const voucherSecret = codeToSecret(body.code);
      const redeemed = await submit(kp, contract.call("redeem",
        nativeToScVal(Buffer.from(voucherSecret), { type: "bytes" }),
        new Address(recipient).toScVal()));
      return NextResponse.json({ tx: redeemed.hash, id: String(redeemed.result), recipient });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Demo request failed - please retry." }, { status: 500 });
  }
}
