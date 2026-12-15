import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const match = env.match(/^DATABASE_URL=(.*)$/m);
if (!match) throw new Error("DATABASE_URL is missing");
const sql = neon(match[1].trim());

const kept = await sql`
  SELECT label, mode, contract_id, credential_id, creation_tx, network
  FROM wallets
  WHERE mode IN ('passkey', 'stellar')
    AND contract_id IS NOT NULL
`;

const drops = [
  "DROP FUNCTION IF EXISTS redeem_voucher(text, text)",
  "DROP FUNCTION IF EXISTS claim_voucher(text, text, text)",
  "DROP TABLE IF EXISTS disbursements CASCADE",
  "DROP TABLE IF EXISTS vouchers CASCADE",
  "DROP TABLE IF EXISTS escrow_roles CASCADE",
  "DROP TABLE IF EXISTS escrow_signers CASCADE",
  "DROP TABLE IF EXISTS escrows CASCADE",
  "DROP TABLE IF EXISTS campaigns CASCADE",
  "DROP TABLE IF EXISTS passport_scores CASCADE",
  "DROP TABLE IF EXISTS passport_badges CASCADE",
  "DROP TABLE IF EXISTS passport_profiles CASCADE",
  "DROP TABLE IF EXISTS wallets CASCADE",
  "DROP TABLE IF EXISTS issuers CASCADE",
];

for (const statement of drops) await sql.query(statement);

const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
const statements = schema
  .split(";")
  .map((part) => part.trim())
  .filter(Boolean);
for (const statement of statements) await sql.query(statement);

for (const row of kept) {
  await sql`
    INSERT INTO wallets (label, mode, contract_id, credential_id, creation_tx, network)
    VALUES (${row.label}, ${row.mode}, ${row.contract_id}, ${row.credential_id}, ${row.creation_tx}, ${row.network})
  `;
}

const counts = await sql`SELECT (SELECT count(*) FROM wallets) AS wallets, (SELECT count(*) FROM campaigns) AS campaigns`;
console.log(JSON.stringify({ kept: kept.length, ...counts[0] }));
