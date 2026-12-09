export interface PasskeySession {
  label: string;
  mode: "passkey" | "demo";
  contractId: string;
  credentialId?: string;
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function stellarContractId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(55));
  let id = "C";
  for (const byte of bytes) id += ALPHABET[byte % ALPHABET.length];
  return id;
}

function bufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export async function createPasskeySession(): Promise<PasskeySession> {
  const contractId = stellarContractId();
  if (typeof window === "undefined" || !window.PublicKeyCredential) {
    return { label: "Demo passkey", mode: "demo", contractId };
  }

  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "PassportPerks" },
        user: {
          id: crypto.getRandomValues(new Uint8Array(16)),
          name: "builder@passportperks.app",
          displayName: "Stellar Builder",
        },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        authenticatorSelection: {
          residentKey: "preferred",
          userVerification: "preferred",
        },
        timeout: 60000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;

    if (!credential) return { label: "Demo passkey", mode: "demo", contractId };
    return {
      label: "Passkey wallet",
      mode: "passkey",
      contractId,
      credentialId: bufferToBase64(credential.rawId),
    };
  } catch {
    return { label: "Demo passkey", mode: "demo", contractId };
  }
}

export async function confirmPasskey(credentialId?: string): Promise<"passkey" | "demo"> {
  if (typeof window === "undefined" || !window.PublicKeyCredential || !credentialId) return "demo";
  try {
    const raw = Uint8Array.from(atob(credentialId), (char) => char.charCodeAt(0));
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: "public-key", id: raw }],
        userVerification: "preferred",
        timeout: 60000,
      },
    });
    return assertion ? "passkey" : "demo";
  } catch {
    return "demo";
  }
}
