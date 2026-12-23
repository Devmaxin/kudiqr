import {
  Contract, TransactionBuilder, rpc, nativeToScVal, scValToNative, xdr, Address,
} from "@stellar/stellar-sdk";
import { signWithWallet } from "./wallet";
import { NETWORK_PASSPHRASE, RPC_URL, VOUCHER_CONTRACT_ID } from "./config";

const server = new rpc.Server(RPC_URL);


async function invoke(source: string, method: string, args: xdr.ScVal[]): Promise<{ hash: string; result: unknown }> {
  if (!VOUCHER_CONTRACT_ID) throw new Error("Contract not deployed yet — set NEXT_PUBLIC_VOUCHER_CONTRACT_ID (see README).");
  const account = await server.getAccount(source);
  const contract = new Contract(VOUCHER_CONTRACT_ID);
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

export async function createVoucher(sender: string, hash: Uint8Array, amountXlm: string, expiryDays: number) {
  const expiry = Math.floor(Date.now() / 1000) + expiryDays * 86400;
  return invoke(sender, "create_voucher", [
    new Address(sender).toScVal(),
    nativeToScVal(Buffer.from(hash), { type: "bytes" }),
    nativeToScVal(toStroops(amountXlm), { type: "i128" }),
    nativeToScVal(BigInt(expiry), { type: "u64" }),
  ]);
}

export async function redeemVoucher(caller: string, secret: Uint8Array, recipient: string) {
  return invoke(caller, "redeem", [
    nativeToScVal(Buffer.from(secret), { type: "bytes" }),
    new Address(recipient).toScVal(),
  ]);
}

export async function refundVoucher(caller: string, id: number) {
  return invoke(caller, "refund", [nativeToScVal(BigInt(id), { type: "u64" })]);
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
