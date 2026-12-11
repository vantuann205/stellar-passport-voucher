import { PasskeyServer } from "passkey-kit/server";
import { STELLAR_NETWORK } from "@/lib/network";

export function passkeyServer() {
  const apiKey = process.env.RELAYER_API_KEY;
  if (!apiKey) throw new Error("RELAYER_API_KEY is not set");
  return new PasskeyServer({
    networkPassphrase: STELLAR_NETWORK.passphrase,
    rpcUrl: STELLAR_NETWORK.rpcUrl,
    relayer: {
      baseUrl: process.env.RELAYER_BASE_URL || STELLAR_NETWORK.relayerBaseUrl,
      apiKey,
    },
  });
}

export async function assertWalletBirth(contractId: string, keyId: string, creationTx: string) {
  const rpc = await fetch(STELLAR_NETWORK.rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTransaction",
      params: { hash: creationTx },
    }),
  });
  const body = (await rpc.json()) as { result?: { status?: string } };
  if (body.result?.status !== "SUCCESS") throw new Error("creation_unconfirmed");

  const server = passkeyServer();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const lookup = await server.getWalletCandidates({ keyId });
    if (lookup.complete) {
      const match = lookup.candidates.some(
        (candidate) => candidate.contractId === contractId && candidate.creationTransactionHash === creationTx,
      );
      if (!match) throw new Error("creation_unconfirmed");
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("signer_unindexed");
}
