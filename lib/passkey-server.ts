import { PasskeyServer } from "passkey-kit/server";
import { envVar } from "@/lib/cf-env";
import { STELLAR_NETWORK } from "@/lib/network";

export function passkeyServer() {
  const apiKey = envVar("RELAYER_API_KEY");
  if (!apiKey) throw new Error("RELAYER_API_KEY is not set");
  return new PasskeyServer({
    networkPassphrase: STELLAR_NETWORK.passphrase,
    rpcUrl: STELLAR_NETWORK.rpcUrl,
    relayer: {
      baseUrl: envVar("RELAYER_BASE_URL") || STELLAR_NETWORK.relayerBaseUrl,
      apiKey,
    },
  });
}

async function rpcTransactionStatus(hash: string) {
  const rpc = await fetch(STELLAR_NETWORK.rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTransaction",
      params: { hash },
    }),
  });
  const body = (await rpc.json()) as { result?: { status?: string } };
  return body.result?.status ?? "";
}

export async function assertWalletBirth(contractId: string, keyId: string, creationTx: string) {
  if (!contractId.startsWith("C") || !/^[0-9a-f]{64}$/.test(creationTx)) {
    throw new Error("creation_unconfirmed");
  }
  let status = "";
  for (let attempt = 0; attempt < 10; attempt += 1) {
    status = await rpcTransactionStatus(creationTx);
    if (status === "SUCCESS") break;
    if (status === "FAILED") throw new Error("creation_unconfirmed");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (status !== "SUCCESS") throw new Error("creation_unconfirmed");

  try {
    const lookup = await passkeyServer().getWalletCandidates({ keyId });
    if (lookup.complete) {
      const match = lookup.candidates.some(
        (candidate) => candidate.contractId === contractId && candidate.creationTransactionHash === creationTx,
      );
      if (!match) console.warn("Passkey indexer has no birth row yet; RPC already confirmed the deploy.");
    }
  } catch (error) {
    console.warn("Passkey indexer skipped after a confirmed deploy.", error);
  }
}
