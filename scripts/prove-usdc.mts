import { Keypair } from "@stellar/stellar-sdk";
import { fundWithFriendbot, openEscrowAccount, readUsdcBalance, releaseUsdc } from "../lib/usdc.ts";

const escrow = await openEscrowAccount("0.5");
const claimant = Keypair.random();
await fundWithFriendbot(claimant.publicKey());
const { Horizon, Asset, BASE_FEE, Networks, Operation, TransactionBuilder } = await import("@stellar/stellar-sdk");
const server = new Horizon.Server("https://horizon-testnet.stellar.org");
const account = await server.loadAccount(claimant.publicKey());
const trust = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
  .addOperation(Operation.changeTrust({ asset: new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5") }))
  .setTimeout(180)
  .build();
trust.sign(claimant);
await server.submitTransaction(trust);
const txHash = await releaseUsdc(escrow.secret, claimant.publicKey(), "0.2");
const left = await readUsdcBalance(escrow.publicKey);
const received = await readUsdcBalance(claimant.publicKey());
console.log(JSON.stringify({
  escrow: escrow.publicKey,
  fundTx: escrow.fundTx,
  releaseTx: txHash,
  escrowUsdc: left,
  claimantUsdc: received,
}, null, 2));
if (Number(received) < 0.2) process.exit(1);
