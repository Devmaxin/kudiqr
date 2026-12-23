// Multi-wallet via Stellar Wallets Kit v2 — Freighter/Varial, Albedo (works in
// mobile browsers, no extension), xBull, Hana, Lobstr, HOT and more via
// defaultModules(). WalletConnect (mobile QR/deep-link) is added only when
// NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is set, since it needs a Reown project id.
import { NETWORK_PASSPHRASE } from "./config";

export const WC_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "";
let inited = false;

async function kit() {
  const [{ StellarWalletsKit }, { defaultModules }, { Networks }] = await Promise.all([
    import("@creit.tech/stellar-wallets-kit/sdk"),
    import("@creit.tech/stellar-wallets-kit/modules/utils"),
    import("@creit.tech/stellar-wallets-kit/types"),
  ]);
  if (!inited) {
    const modules = [...defaultModules()];
    if (WC_PROJECT_ID) {
      const { WalletConnectModule, WalletConnectTargetChain } = await import(
        "@creit.tech/stellar-wallets-kit/modules/wallet-connect"
      );
      modules.push(
        new WalletConnectModule({
          projectId: WC_PROJECT_ID,
          metadata: {
            name: "KudiQR",
            description: "Offline money, handed over like cash, settled on Stellar",
            url: "https://usekudiqr.vercel.app",
            icons: ["https://usekudiqr.vercel.app/favicon.ico"],
          },
          allowedChains: [WalletConnectTargetChain.TESTNET],
        }) as never
      );
    }
    StellarWalletsKit.init({ modules, network: Networks.TESTNET });
    StellarWalletsKit.setNetwork(Networks.TESTNET);
    inited = true;
  }
  return StellarWalletsKit;
}

export async function connectWallet(): Promise<string> {
  const k = await kit();
  const { address } = await k.authModal();
  return address;
}

export async function disconnectWallet(): Promise<void> {
  const k = await kit();
  await k.disconnect();
}

export async function signWithWallet(xdr: string, address: string): Promise<string> {
  const k = await kit();
  const { signedTxXdr } = await k.signTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address,
  });
  return signedTxXdr;
}
