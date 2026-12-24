import {
  Contract, TransactionBuilder, rpc, nativeToScVal, scValToNative, xdr, Address,
} from "@stellar/stellar-sdk";
import { signWithWallet } from "./wallet";
import { NETWORK_PASSPHRASE, RPC_URL, VOUCHER_CONTRACT_ID, CONTRACT_FOR_ASSET, USDC_ISSUER, HORIZON_URL, type AssetCode } from "./config";

const server = new rpc.Server(RPC_URL);


async function invoke(source: string, method: string, args: xdr.ScVal[], contractId: string = VOUCHER_CONTRACT_ID): Promise<{ hash: string; result: unknown }> {
  if (!contractId) throw new Error("Contract for this asset is not deployed yet (see README).");
  const account = await server.getAccount(source);
  const contract = new Contract(contractId);
  let tx = new TransactionBuilder(account, { fee: "100000", networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(contract.call(method, ...args))
    .setTimeout(120)
    .build();
  tx = await server.prepareTransaction(tx);
  const signedTxXdr = await signWithWallet(tx.toXDR(), source);
  const { Transaction } = await import("@stellar/stellar-sdk");
  const signedTx = new Transaction(signedTxXdr, NETWORK_PASSPHRASE);
  const sent = await server.sendTransaction(signedTx);
  if (sent.status === "ERROR") throw new Error("Transaction rejected by network");
  let status = await server.getTransaction(sent.hash);
  for (let i = 0; i < 30 && status.status === "NOT_FOUND"; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    status = await server.getTransaction(sent.hash);
  }
  if (status.status !== "SUCCESS") throw new Error(`Transaction failed: ${status.status}`);
  return { hash: sent.hash, result: status.returnValue ? scValToNative(status.returnValue) : null };
}

export const toStroops = (xlm: string) => BigInt(Math.round(parseFloat(xlm) * 10_000_000));

/** Preflight: friendly errors before asking the wallet to sign. */
export async function preflightCreate(sender: string, amount: string, asset: AssetCode = "XLM"): Promise<void> {
  const r = await fetch(`${HORIZON_URL}/accounts/${sender}`);
  if (r.status === 404) throw new Error("This account is not funded on Stellar testnet yet - tap Get test XLM (friendbot), then try again.");
  if (!r.ok) return;
  const j = await r.json();
  const balances = (j.balances ?? []) as { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string }[];
  const xlm = Number(balances.find((b) => b.asset_type === "native")?.balance ?? 0);
  const amt = parseFloat(amount) || 0;
  if (asset === "XLM" && xlm < amt + 1) throw new Error(`Insufficient testnet XLM: balance ${xlm.toFixed(2)}, voucher needs ${amt} plus about 1 XLM reserve/fees - tap Get test XLM or reduce the amount.`);
  if (asset === "USDC") {
    const line = balances.find((b) => b.asset_code === "USDC" && b.asset_issuer === USDC_ISSUER);
    if (!line) throw new Error("No USDC trustline on this account - add it with the trustline button, then get testnet USDC from faucet.circle.com.");
    if (Number(line.balance) < amt) throw new Error(`Insufficient testnet USDC: balance ${Number(line.balance).toFixed(2)}, voucher needs ${amt}.`);
    if (xlm < 1.5) throw new Error("You need a little testnet XLM for fees/reserve too - tap Get test XLM.");
  }
}

export async function createVoucher(sender: string, hash: Uint8Array, amountXlm: string, expiryDays: number, asset: AssetCode = "XLM") {
  const expiry = Math.floor(Date.now() / 1000) + expiryDays * 86400;
  return invoke(sender, "create_voucher", [
    new Address(sender).toScVal(),
    nativeToScVal(Buffer.from(hash), { type: "bytes" }),
    nativeToScVal(toStroops(amountXlm), { type: "i128" }),
    nativeToScVal(BigInt(expiry), { type: "u64" }),
  ], CONTRACT_FOR_ASSET[asset]);
}

export async function redeemVoucher(caller: string, secret: Uint8Array, recipient: string, asset: AssetCode = "XLM") {
  const args = [
    nativeToScVal(Buffer.from(secret), { type: "bytes" }),
    new Address(recipient).toScVal(),
  ];
  try {
    return await invoke(caller, "redeem", args, CONTRACT_FOR_ASSET[asset]);
  } catch (e) {
    // Codes don't encode the asset: if the chosen contract doesn't know the
    // secret, try the other asset's contract before giving up.
    const other: AssetCode = asset === "XLM" ? "USDC" : "XLM";
    if (!CONTRACT_FOR_ASSET[other]) throw e;
    return invoke(caller, "redeem", args, CONTRACT_FOR_ASSET[other]);
  }
}

export async function refundVoucher(caller: string, id: number, asset: AssetCode = "XLM") {
  return invoke(caller, "refund", [nativeToScVal(BigInt(id), { type: "u64" })], CONTRACT_FOR_ASSET[asset]);
}

/** Add a USDC trustline (classic changeTrust) signed by the connected wallet. */
export async function addUsdcTrustline(address: string): Promise<string> {
  const { Asset, Operation } = await import("@stellar/stellar-sdk");
  const account = await server.getAccount(address);
  const tx = new TransactionBuilder(account, { fee: "100000", networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(Operation.changeTrust({ asset: new Asset("USDC", USDC_ISSUER) }))
    .setTimeout(120).build();
  const signed = await signWithWallet(tx.toXDR(), address);
  // Classic operations must go through Horizon, not Soroban RPC.
  const res = await fetch(`${HORIZON_URL}/transactions`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ tx: signed }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.extras?.result_codes?.operations?.join(", ") ?? "Trustline transaction rejected");
  return j.hash as string;
}

export async function getUsdcBalance(address: string): Promise<string | null> {
  try {
    const r = await fetch(`${HORIZON_URL}/accounts/${address}`);
    if (!r.ok) return null;
    const j = await r.json();
    const line = (j.balances ?? []).find((b: { asset_code?: string; asset_issuer?: string }) => b.asset_code === "USDC" && b.asset_issuer === USDC_ISSUER);
    return line ? Number(line.balance).toFixed(2) : null;
  } catch { return null; }
}

export async function getBalance(address: string): Promise<string | null> {
  try {
    const r = await fetch(`https://horizon-testnet.stellar.org/accounts/${address}`);
    if (!r.ok) return null;
    const j = await r.json();
    const native = (j.balances ?? []).find((b: { asset_type: string }) => b.asset_type === "native");
    return native ? Number(native.balance).toFixed(2) : null;
  } catch { return null; }
}
export async function fundWithFriendbot(address: string): Promise<void> {
  const r = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(address)}`);
  if (!r.ok) throw new Error("Friendbot funding failed (already funded?)");
}
