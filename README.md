# KudiQR — Offline money, handed over like cash, settled on Stellar

**Live:** https://usekudiqr.vercel.app · **Judge demo:** https://usekudiqr.vercel.app/demo · **App:** https://usekudiqr.vercel.app/app (Stellar testnet)

**Stellar Hacks: Full Orbit submission.** *Kudi* is Nigerian slang for money. Hand over value with no internet —
paper, SMS, Bluetooth — and let the recipient redeem later on Stellar.

![KudiQR landing page — offline money handed over like cash](docs/landing.png)
*The landing page: lock funds in escrow, hand over the lime QR voucher card offline, redeem online.*

## Judges: test it in 60 seconds (no wallet setup)

1. Open https://usekudiqr.vercel.app/demo (separate from the app — no wallet needed).
   One click creates a **real 5 XLM testnet voucher** from our funded demo account
   (server-side, rate-limited, clearly labelled demo). The lime card appears with its code + QR.
2. Tap **“Redeem it now”** — optionally paste your own Stellar address, or leave empty to
   redeem back to the demo account. You get create + redeem transaction links on stellar.expert.
![KudiQR 60-second judge demo](docs/demo.png)
*The guided demo: create a real testnet voucher in one click, then redeem it — no wallet needed.*

3. Or redeem this **pre-made judge voucher (10 XLM, voucher #3, expires ~30 days after creation)**:
   - Code: `KUDI-WLZ3-YZFL-3ACF-ANQR-ZK5G-2BRC-4Q`
   - Redeem link: https://usekudiqr.vercel.app/app?tab=redeem&code=KUDI-WLZ3-YZFL-3ACF-ANQR-ZK5G-2BRC-4Q
   - Create tx: `e548849b6d446240660f310f31a5316d21da7cbadd0c3839975d5343621bd102`
   - First judge to redeem gets it — that is the bearer property working as designed. The demo
     button above always mints a fresh one.

## The problem

In Nigerian markets, motor parks, campuses and rural areas, network failure is routine.
Card payments fail, bank transfers hang, and mobile money needs signal at the exact moment
of handover. Cash works offline but is unsafe to carry and impossible to send ahead.
Crypto normally needs both parties online.

## How it works

1. **Create (online):** Sender locks XLM **or USDC** in a Soroban escrow contract against
   `sha256(secret)`. The app generates the secret client-side and shows it as a short code + QR
   on a lime voucher card. Only the hash goes on-chain.
2. **Hand over (offline):** Print the card, share it as an image on WhatsApp, read the code
   aloud, or send it by SMS. No internet, no wallet, no account needed at handover.
3. **Redeem (online, later):** Recipient scans/enters the code. The contract verifies the
   hash, pays the recipient, and marks the voucher spent — double-spending is impossible,
   even if the code was copied. (USDC recipients need a USDC trustline; the app helps add one.)
4. **Refund:** If nobody redeems before expiry, the sender reclaims the full amount.

It behaves like cash (bearer instrument) with bank-grade settlement.

![KudiQR app — create, hand over, redeem](docs/app.png)
*The app: connect a Stellar testnet wallet, pick XLM or USDC, amount, expiry and a note — the voucher card is ready to share or print.*

## Architecture

```mermaid
flowchart LR
  S[Sender wallet] -->|create_voucher hash, amount, expiry| C[Soroban escrow contract]
  C -->|locks| T[XLM SAC / USDC SAC]
  S -->|code + QR card, offline| R[Recipient]
  R -->|redeem secret| C
  C -->|pays recipient, marks spent| R
  C -->|refund after expiry| S
  D[Judge demo API route] -->|demo account signs| C
```

- `contracts/voucher/` — Soroban (Rust) escrow: `init(token)`,
  `create_voucher(sender, hash, amount, expiry)`, `redeem(secret, recipient)`,
  `refund(id)`, `get_voucher(id)`, `get_by_hash(hash)`, events on every transition,
  duplicate-hash and double-spend protection, expiry enforcement. One instance per asset.
- `app/` — Next.js + TypeScript. Landing (`/`) + judge demo (`/demo`) + app (`/app`) + demo API (`/api/demo`):
  multi-wallet via Stellar Wallets Kit v2, XLM/USDC asset toggle, USDC trustline helper,
  batch creation, denominations + NGN estimate, recipient notes, share-card image
  (Web Share/WhatsApp), printable voucher sheet, redeem to any address, expiry countdown
  + refunds, activity history, friendbot helper. Secret never leaves the device until redemption
  (demo flow excepted: the demo secret is generated server-side for the demo voucher only).
- `app/deploy.mjs`, `app/e2e.mjs` — testnet deployment + end-to-end proof scripts.
- CI workflow (contract tests + frontend build) is at `.github/workflows/ci.yml` locally and
  mirrored at `docs/ci-workflow.yml` — the GitHub integration used for pushes lacks
  `workflows` permission, so move it into place from a normal git push to activate.

## Features

- XLM **and USDC** vouchers (separate escrow contract per asset), NGN estimates on the card
- Judge-proof one-click demo (no wallet) + pre-made judge voucher above
- Lime voucher card everywhere: app, share image, print sheet, link previews (OG image)
- Batch vouchers (1/2/5/10) with printable sheet — events, promos, campus bounties
- Recipient notes on the card, expiry picker + countdown, refund after expiry
- Redeem to any address; redeem auto-tries the other asset contract if needed
- Mobile-first: Albedo/xBull connect in mobile browsers, Bitget deep link, WalletConnect-ready

## Wallet support

| Wallet | Desktop | Mobile |
|---|---|---|
| Freighter / Varial | Extension | Via WalletConnect (needs Reown project ID) |
| Albedo | Web popup | ✅ Mobile browser, no extension |
| xBull | Extension/PWA | ✅ Mobile browser |
| Hana, Lobstr, HOT, Bitget, Klever, OneKey | Via Wallets Kit | In-app browser / WalletConnect |
| MetaMask | ⚠️ Stellar account is mainnet-only, so it cannot sign KudiQR's Stellar testnet transactions; it can still receive a voucher at its Stellar address | ⚠️ Same mainnet-only limitation |

## Live on Stellar testnet

### XLM vouchers
- **Contract:** `CABRWGLUBLRVPGPDIGM7AXZWEWBPFKFGLRQIRN4RMIY6JVL4RQEXAAAB`
- Token: native XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
- Deploy tx: `6744a6a22d459ec772178b1f77f882d95a134016924a6ad0ad9cee759593f965`
- Init tx: `318e2fe5ab236f373e854221690d1f5ea67cad30756e853f2cbf826a75ef2bb4`
- Proof — create 5 XLM voucher #0: `af8027d0781c5adaddf8ca8adb4c3ad56894baabefa2d796259bde65644064e6`
- Proof — redeem to fresh account: `e729b971aaed11359a09275c33de5edc735cc8be1b6ce955487d4c308b77f1fa`
- Judge voucher #3 (10 XLM) create tx: `e548849b6d446240660f310f31a5316d21da7cbadd0c3839975d5343621bd102`

### USDC vouchers
- **Contract:** `CBEMQBMKYACJOSZ4GQV6I5OE3LITT4B6AECUSIXBSRUYATZ6CWA2MQLQ`
- Token: Circle testnet USDC SAC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`
  (issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`, 7 decimals)
- Deploy tx: `9e33e5b7fdc50eb5f3fddd22b99f00179107b07041f56116cd5f0eb13b09abd4` · Init tx: `15ca093d571cae8823f0e86819df58f476ecdccc68fb58e9c40c719b8e21da96`
- Demo account obtained testnet USDC via DEX path payment (10 XLM → ~20.24 USDC): `fbe31b1a1203eb94daa3e8d56eeda2c3559a83df0b40cc5b9cf3a48fc6f3cb6f`
  (manual route: trustline + https://faucet.circle.com, Stellar testnet)
- Proof — create 5 USDC voucher #0: `9dbfe59cb6882ddb420cbf53e5bdff24f9bfa052c2a94f00dbc57939a0c58109`
- Proof — redeem to fresh trustlined account: `7ea3fc9327e7eea1955466f2bbffac6759d37e78b79f9ca46c80055df30b928b`

## How is this different?

- **vs Stellar claimable balances:** claimable balances are addressed to a specific account
  and need the recipient to have/know that account; KudiQR is a bearer code anyone can hold
  on paper and redeem to any address later, with notes, batch printing, expiry refunds and a
  card people understand. The secret never appears on-chain until redemption.
- **vs gift cards / prepaid codes:** no central issuer holding your money or able to freeze it —
  funds sit in a public Soroban escrow with on-chain proof, and unclaimed value refunds to the sender.
- **vs bank transfer / mobile money:** handover needs no network, no account number, no signal
  at the moment value changes hands; settlement happens whenever the recipient is back online.

## Run it (one command for the app)

```bash
cd app && pnpm install && pnpm dev   # http://localhost:3000
```

Contract tests:

```bash
cd contracts/voucher && cargo test
```

Optional env (see [`app/.env.example`](app/.env.example)):
`NEXT_PUBLIC_VOUCHER_CONTRACT_ID`, `NEXT_PUBLIC_USDC_VOUCHER_CONTRACT_ID`,
`NEXT_PUBLIC_USDC_SAC`, `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (Reown, enables
WalletConnect mobile wallets), and server-only `DEMO_ACCOUNT_SECRET` (funded
testnet demo account for the judge demo — never commit a real secret). The
optional `DEPLOYER_SECRET` is only for the local deploy/e2e scripts.

## Honest limitations

- Bearer instrument: anyone who sees the code can redeem first — treat like cash.
  (Roadmap: optional recipient-locked vouchers, PIN second factor.)
- Creation and redemption each need internet once; only the handover is offline.
- USDC redemption needs the recipient to have a USDC trustline (app helps add one).
- Demo endpoint is rate-limited and testnet-only; it spends demo-account test XLM.
- No SMS/USSD gateway yet — codes are short enough to SMS manually.
- Unaudited hackathon code. Testnet only, no real funds.

## License

GNU Affero General Public License v3.0 (AGPL-3.0) — see [LICENSE](LICENSE). Copyright © 2026 Maxin / Devmaxin. If you run a modified version of KudiQR as a network service, the AGPL requires you to offer its source code to your users.
