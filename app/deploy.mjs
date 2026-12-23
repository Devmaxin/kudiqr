// Deploy KudiQR voucher contract to Stellar testnet via SDK (stellar CLI RPC is blocked in this env).
// Secret is read from the stellar CLI identity file, never printed or committed.
import { readFileSync } from "fs";
import { Keypair, TransactionBuilder, Operation, rpc, Address, nativeToScVal, xdr, hash } from "@stellar/stellar-sdk";

const secret = process.env.DEPLOYER_SECRET;
const kp = Keypair.fromSecret(secret);
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const PASS = "Test SDF Network ; September 2015";
const wasm = readFileSync(new URL("../contracts/voucher/target/wasm32v1-none/release/orbit_voucher.wasm", import.meta.url));

async function submit(op) {
  const account = await server.getAccount(kp.publicKey());
  let tx = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: PASS })
    .addOperation(op).setTimeout(120).build();
  tx = await server.prepareTransaction(tx);
  tx.sign(kp);
  const sent = await server.sendTransaction(tx);
  let st = await server.getTransaction(sent.hash);
  for (let i = 0; i < 30 && st.status === "NOT_FOUND"; i++) {
    await new Promise(r => setTimeout(r, 2000));
    st = await server.getTransaction(sent.hash);
  }
  if (st.status !== "SUCCESS") throw new Error("tx failed " + sent.hash + " " + st.status);
  return { hash: sent.hash, returnValue: st.returnValue };
}

const upload = await submit(Operation.uploadContractWasm({ wasm }));
console.log("wasm upload tx:", upload.hash);
const wasmHash = hash(wasm);
const create = await submit(Operation.createCustomContract({
  address: new Address(kp.publicKey()),
  wasmHash,
  salt: Buffer.alloc(32, 7),
}));
const contractId = Address.fromScVal(create.returnValue).toString();
console.log("deploy tx:", create.hash);
console.log("CONTRACT_ID:", contractId);

// init with native XLM SAC
const { Contract } = await import("@stellar/stellar-sdk");
const init = await submit(new Contract(contractId).call("init",
  new Address("CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC").toScVal()));
console.log("init tx:", init.hash);
