// Human-readable error extraction: wallet/RPC errors are often plain objects
// ({code, message, ...}) — String(e) renders "[object Object]". Never show that.
export function errorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return clean(e.message);
  if (typeof e === "string") return clean(e);
  if (e && typeof e === "object") {
    const o = e as Record<string, unknown>;
    const nested = (o.error ?? o.data ?? o.cause) as Record<string, unknown> | undefined;
    const msg = [o.message, o.reason, o.detail, nested?.message, nested?.reason]
      .find((v) => typeof v === "string" && v.trim()) as string | undefined;
    const code = o.code ?? nested?.code;
    if (msg) return clean(code !== undefined ? `${msg} (code ${String(code)})` : msg);
    try {
      const j = JSON.stringify(e);
      if (j && j !== "{}") return clean(j.slice(0, 300));
    } catch { /* fall through */ }
  }
  return "Something went wrong — check the wallet popup and try again.";
}

function clean(s: string): string {
  const t = s.trim();
  if (/user (rejected|denied|cancel)/i.test(t)) return "Request rejected in wallet — nothing was sent.";
  if (/not found|account.*not.*exist|404/i.test(t) && /account/i.test(t))
    return "This account isn't funded on Stellar testnet yet — tap “Get test XLM” (friendbot), then try again.";
  if (/insufficient|underfunded|balance/i.test(t))
    return "Insufficient testnet balance for this voucher plus fees — reduce the amount or tap “Get test XLM”.";
  if (/pubnet|mainnet|network.*mismatch|wrong network/i.test(t))
    return "Wallet is on mainnet but KudiQR runs on Stellar testnet — switch the wallet network to Testnet and retry.";
  return t.length > 320 ? t.slice(0, 320) + "…" : t;
}

export function logError(context: string, e: unknown) {
  console.error(`[KudiQR] ${context}:`, e);
}
