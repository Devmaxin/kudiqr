// Stellar testnet configuration. Contract ID is filled after deployment
// (see README / scripts/deploy output). Native XLM SAC on testnet:
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const NATIVE_TOKEN_CONTRACT =
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
export const VOUCHER_CONTRACT_ID =
  process.env.NEXT_PUBLIC_VOUCHER_CONTRACT_ID ?? "CABRWGLUBLRVPGPDIGM7AXZWEWBPFKFGLRQIRN4RMIY6JVL4RQEXAAAB";
export const EXPLORER_TX = (hash: string) =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;
