import { Keypair } from "@stellar/stellar-sdk";

function signatureBytes(signature: string) {
  const trimmed = signature.trim();
  if (/^[0-9a-f]+$/i.test(trimmed) && trimmed.length % 2 === 0) return Buffer.from(trimmed, "hex");
  return Buffer.from(trimmed, "base64");
}

export function walletActionMessage(action: "claim" | "redeem" | "fund", subject: string, address: string) {
  return `PassportPerks testnet\n${action}\n${subject}\n${address}`;
}

function snapChallengeBytes(message: string) {
  return Buffer.concat([Buffer.from("__challenge__", "utf8"), Buffer.from(message, "utf8")]);
}

export function verifyStellarSignature(address: string, message: string, signature: string) {
  try {
    const key = Keypair.fromPublicKey(address);
    const sig = signatureBytes(signature);
    const payloads = [
      Buffer.from(message, "utf8"),
      snapChallengeBytes(message),
      Buffer.from(`Stellar Signed Message:\n${message}`, "utf8"),
    ];
    return payloads.some((payload) => {
      try {
        return key.verify(payload, sig);
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}
