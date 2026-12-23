// Voucher secret handling. The secret is 16 random bytes, shown to the user as
// a grouped base32 code (easy to read aloud / send by SMS / print). Only
// sha256(secret) goes on-chain at creation time.
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; // RFC4648 base32

export function generateSecret(): Uint8Array {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function secretToCode(secret: Uint8Array): string {
  let bits = 0, value = 0, out = "";
  for (const byte of secret) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return "KUDI-" + out.match(/.{1,4}/g)!.join("-");
}

export function codeToSecret(code: string): Uint8Array {
  const clean = code.toUpperCase().replace(/^(KUDI|ORBIT)-?/, "").replace(/[^A-Z2-7]/g, "");
  let bits = 0, value = 0; const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | ALPHABET.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  if (out.length !== 16) throw new Error("Invalid voucher code");
  return new Uint8Array(out);
}

export async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return new Uint8Array(digest);
}
