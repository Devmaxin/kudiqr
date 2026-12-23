# KudiQR — Offline money, handed over like cash, settled on Stellar

**Live demo:** https://usekudiqr.vercel.app (Stellar testnet)

**Stellar Hacks: Full Orbit submission.** *Kudi* is Nigerian slang for money. Hand over value with no internet —
paper, SMS, Bluetooth — and let the recipient redeem later on Stellar.

## The problem

In Nigerian markets, motor parks, campuses and rural areas, network failure is
routine. Card payments fail, bank transfers hang, and mobile money needs signal
at the exact moment of handover. Cash works offline but is unsafe to carry and
impossible to send ahead. Crypto normally needs both parties online.

## How it works

1. **Create (online):** Sender locks XLM (or any Stellar token) in a Soroban
   escrow contract against `sha256(secret)`. The app generates the secret
   client-side and shows it as a short code + QR. Only the hash goes on-chain.
2. **Hand over (offline):** Print the voucher, read the code aloud, send it by
   SMS, or show the QR. No internet, no wallet, no account needed at handover.
3. **Redeem (online, later):** Recipient enters/scans the code. The contract
   verifies the hash, pays the recipient, and marks the voucher spent —
   double-spending is impossible, even if the code was copied.
4. **Refund:** If nobody redeems before expiry, the sender reclaims the funds.

It behaves like cash (bearer instrument) with bank-grade settlement.

## Architecture

- `contracts/voucher/` — Soroban (Rust) escrow: `init(token)`,
  `create_voucher(sender, hash, amount, expiry)`, `redeem(secret, recipient)`,
  `refund(id)`, `get_voucher(id)`, `get_by_hash(hash)`, events on every
  transition, duplicate-hash and double-spend protection, expiry enforcement.
- `app/` — Next.js + TypeScript. Landing page (`/`) + app (`/app`):
  multi-wallet via Stellar Wallets Kit v2 (Freighter/Varial, Albedo — works in
  mobile browsers with no extension — xBull, Hana, Lobstr, HOT; WalletConnect
  mobile QR activates when `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` is set),
  batch voucher creation, denominations + NGN estimate, recipient notes,
  WhatsApp/SMS share, printable voucher sheet, redeem to any address,
  expiry countdown + refunds, activity history, friendbot helper.
  Secret never leaves the device until redemption.

- `app/deploy.mjs`, `app/e2e.mjs` — testnet deployment + end-to-end proof scripts.

## Live on Stellar testnet

- **Contract:** `CABRWGLUBLRVPGPDIGM7AXZWEWBPFKFGLRQIRN4RMIY6JVL4RQEXAAAB`
- Token: native XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
- Wasm upload tx: `08cb68447fc0a054cfb79173667366beb97664182c4bc97904928ff54059bb11`
- Deploy tx: `6744a6a22d459ec772178b1f77f882d95a134016924a6ad0ad9cee759593f965`
- Init tx: `318e2fe5ab236f373e854221690d1f5ea67cad30756e853f2cbf826a75ef2bb4`
- Proof — create 5 XLM voucher #0: `af8027d0781c5adaddf8ca8adb4c3ad56894baabefa2d796259bde65644064e6`
- Proof — redeem to fresh account: `e729b971aaed11359a09275c33de5edc735cc8be1b6ce955487d4c308b77f1fa`

## Run it

```bash
# Contract tests
cd contracts/voucher && cargo test

# Frontend (Freighter extension, Testnet, fund via friendbot)
cd app && pnpm install && pnpm dev   # http://localhost:3000
```

Optional env: `NEXT_PUBLIC_VOUCHER_CONTRACT_ID` overrides the deployed contract; `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (Reown) enables WalletConnect mobile wallets.

## Honest limitations

- Bearer risk: anyone who sees the code can redeem first — treat like cash.
  (Roadmap: optional recipient-locked vouchers, PIN second factor.)
- Creation and redemption each need internet once; only the handover is offline.
- Testnet XLM only in the UI today; contract is token-agnostic (USDC-ready).
- No SMS/USSD gateway yet — codes are short enough to SMS manually.
- Unaudited hackathon code. Testnet only, no real funds.
