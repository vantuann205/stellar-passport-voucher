import { Keypair } from "@stellar/stellar-sdk";

function signatureBytes(signature: string) {
  const trimmed = signature.trim();
  if (/^[0-9a-f]+$/i.test(trimmed) && trimmed.length % 2 === 0) return Buffer.from(trimmed, "hex");
  return Buffer.from(trimmed, "base64");
}

export function walletActionMessage(action: "claim" | "redeem", subject: string, address: string) {
  return `PassportPerks testnet\n${action}\n${subject}\n${address}`;
}

export function verifyStellarSignature(address: string, message: string, signature: string) {
  try {
    const key = Keypair.fromPublicKey(address);
    return key.verify(Buffer.from(message, "utf8"), signatureBytes(signature));
  } catch {
    return false;
  }
}
