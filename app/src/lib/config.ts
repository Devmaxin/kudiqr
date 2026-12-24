// Stellar testnet configuration. Contract ID is filled after deployment
// (see README / scripts/deploy output). Native XLM SAC on testnet:
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const NATIVE_TOKEN_CONTRACT =
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
export const VOUCHER_CONTRACT_ID =
  process.env.NEXT_PUBLIC_VOUCHER_CONTRACT_ID ?? "CABRWGLUBLRVPGPDIGM7AXZWEWBPFKFGLRQIRN4RMIY6JVL4RQEXAAAB";
export type AssetCode = "XLM" | "USDC";
// Circle USDC on Stellar testnet (issuer verified via Horizon) and its SAC.
export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export const USDC_SAC = process.env.NEXT_PUBLIC_USDC_SAC ?? "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
export const USDC_VOUCHER_CONTRACT_ID =
  process.env.NEXT_PUBLIC_USDC_VOUCHER_CONTRACT_ID ?? "CBEMQBMKYACJOSZ4GQV6I5OE3LITT4B6AECUSIXBSRUYATZ6CWA2MQLQ";
export const CONTRACT_FOR_ASSET: Record<AssetCode, string> = {
  XLM: VOUCHER_CONTRACT_ID,
  USDC: USDC_VOUCHER_CONTRACT_ID,
};
export const EXPLORER_TX = (hash: string) =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;
