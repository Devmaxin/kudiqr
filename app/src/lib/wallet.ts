// Multi-wallet via Stellar Wallets Kit v2 — Freighter/Varial, Albedo (works in
// mobile browsers, no extension), xBull, Hana, Lobstr, HOT and more via
// defaultModules(). WalletConnect (mobile QR/deep-link) is added only when
// NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is set, since it needs a Reown project id.
import { NETWORK_PASSPHRASE } from "./config";

export const WC_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "";
let inited = false;
let selectedWalletId = "";
export const getSelectedWalletId = () => selectedWalletId;
export const isMetaMaskSelected = () => /metamask/i.test(selectedWalletId);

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
  const mod = (k as unknown as { selectedModule?: { productId?: string; productName?: string } }).selectedModule;
  selectedWalletId = mod?.productId ?? mod?.productName ?? "";
  return address;
}

export const METAMASK_TESTNET_NOTE =
  "MetaMask's Stellar account is mainnet-only right now, but KudiQR runs on Stellar testnet - so MetaMask can't sign voucher transactions yet. Connect Freighter, Albedo, or xBull (set to Testnet) to create/redeem. You can still receive a voucher to your MetaMask Stellar address.";

export async function disconnectWallet(): Promise<void> {
  const k = await kit();
  selectedWalletId = "";
  await k.disconnect();
}

export async function signWithWallet(xdr: string, address: string): Promise<string> {
  if (isMetaMaskSelected()) throw new Error(METAMASK_TESTNET_NOTE);
  const k = await kit();
  const { signedTxXdr } = await k.signTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address,
  });
  return signedTxXdr;
}

export type WalletId = "albedo" | "xbull" | "BitgetWallet" | "wallet_connect";

/** Connect directly with a specific wallet, skipping the kit modal.
 *  Albedo/xBull work in any mobile browser; Bitget only when its provider is
 *  injected (desktop extension or Bitget in-app browser). */
export async function connectWith(id: WalletId): Promise<string> {
  const k = await kit();
  selectedWalletId = id;
  k.setWallet(id);
  const { address } = await k.fetchAddress();
  return address;
}

export type InjectedProviders = {
  bitgetStellar: boolean; // window.bitkeep.stellar — can connect directly
  metamaskEvm: boolean; // window.ethereum.isMetaMask — EVM only, cannot sign Stellar
  anyEvm: boolean;
};

export function detectInjected(): InjectedProviders {
  if (typeof window === "undefined") return { bitgetStellar: false, metamaskEvm: false, anyEvm: false };
  const w = window as unknown as Record<string, any>;
  return {
    bitgetStellar: !!w.bitkeep?.stellar,
    metamaskEvm: !!w.ethereum?.isMetaMask,
    anyEvm: !!w.ethereum,
  };
}

/** Bitget BKConnect deeplink that opens this page inside Bitget Wallet's
 *  DApp browser, where window.bitkeep.stellar gets injected.
 *  Android: https://bkcode.vip ; iOS: bitkeep://bkconnect (per Bitget docs). */
export function bitgetDeepLink(pageUrl: string): string {
  const params = new URLSearchParams({
    version: "1.0",
    dappName: "KudiQR",
    action: "DApp",
    actionID: Math.random().toString(36).slice(2),
    url: pageUrl,
  });
  const isAndroid = /Android/i.test(navigator.userAgent);
  return `${isAndroid ? "https://bkcode.vip" : "bitkeep://bkconnect"}?${params.toString()}`;
}
