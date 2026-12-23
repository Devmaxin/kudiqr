// End-to-end testnet proof: create voucher (5 XLM) then redeem to a fresh account.
import { createHash, randomBytes } from "crypto";
import { Keypair, TransactionBuilder, rpc, Address, nativeToScVal, Contract, scValToNative } from "@stellar/stellar-sdk";
const kp = Keypair.fromSecret(process.env.DEPLOYER_SECRET);
const recipient = Keypair.random();
await fetch("https://friendbot.stellar.org/?addr=" + recipient.publicKey());
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const PASS = "Test SDF Network ; September 2015";
const contract = new Contract("CABRWGLUBLRVPGPDIGM7AXZWEWBPFKFGLRQIRN4RMIY6JVL4RQEXAAAB");
async function submit(op) {
  const account = await server.getAccount(kp.publicKey());
  let tx = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: PASS }).addOperation(op).setTimeout(120).build();
  tx = await server.prepareTransaction(tx); tx.sign(kp);
  const sent = await server.sendTransaction(tx);
  let st = await server.getTransaction(sent.hash);
  for (let i = 0; i < 30 && st.status === "NOT_FOUND"; i++) { await new Promise(r => setTimeout(r, 2000)); st = await server.getTransaction(sent.hash); }
  if (st.status !== "SUCCESS") throw new Error(sent.hash + " " + st.status);
  return { hash: sent.hash, result: st.returnValue ? scValToNative(st.returnValue) : null };
}
const secret = randomBytes(16);
const hash = createHash("sha256").update(secret).digest();
const expiry = Math.floor(Date.now() / 1000) + 86400;
const created = await submit(contract.call("create_voucher",
  new Address(kp.publicKey()).toScVal(),
  nativeToScVal(hash, { type: "bytes" }),
  nativeToScVal(50_000_000n, { type: "i128" }),
  nativeToScVal(BigInt(expiry), { type: "u64" })));
console.log("create tx:", created.hash, "voucher id:", String(created.result));
const redeemed = await submit(contract.call("redeem",
  nativeToScVal(secret, { type: "bytes" }),
  new Address(recipient.publicKey()).toScVal()));
console.log("redeem tx:", redeemed.hash, "to:", recipient.publicKey());
