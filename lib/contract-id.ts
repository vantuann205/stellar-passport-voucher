const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function stellarContractId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(55));
  let id = "C";
  for (const byte of bytes) id += ALPHABET[byte % ALPHABET.length];
  return id;
}
