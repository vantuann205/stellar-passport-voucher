import { NextResponse } from "next/server";
import { ledgerError } from "@/lib/ledger";

const buckets = new Map<string, { count: number; reset: number }>();

export function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

export function assertSameOrigin(request: Request) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  if (!origin) return;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    throw new Error("forbidden_origin");
  }
  const expected = request.headers.get("host");
  if (expected && host === expected) return;
  if (host === "perks.dpaii.id.vn" || host === "www.perks.dpaii.id.vn") return;
  if (host.endsWith(".vercel.app") && host.includes("stellar-passport-voucher")) return;
  if (host.startsWith("localhost:") || host.startsWith("127.0.0.1:")) return;
  if (host.endsWith(".workers.dev") && host.includes("passport-perks")) return;
  throw new Error("forbidden_origin");
}

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  if (current.count >= limit) throw new Error("rate_limited");
  current.count += 1;
}

export function guardMutate(request: Request, bucket: string, limit: number, windowMs: number) {
  assertSameOrigin(request);
  rateLimit(`${bucket}:${clientKey(request)}`, limit, windowMs);
}

export function failParts(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  if (text === "forbidden_origin") return { status: 403, error: "This request was blocked." };
  if (text === "rate_limited") return { status: 429, error: "Too many attempts. Wait a bit, then try again." };
  return { status: 400, error: ledgerError(error) };
}

export function apiFail(error: unknown) {
  console.error(error);
  const parts = failParts(error);
  return NextResponse.json({ error: parts.error }, { status: parts.status });
}

export function jsonCached(body: unknown, seconds: number, mode: "private" | "public" = "private") {
  const control = `${mode}, max-age=${seconds}, s-maxage=${seconds}, stale-while-revalidate=${seconds * 8}`;
  return NextResponse.json(body, {
    headers: {
      "cache-control": control,
      "cdn-cache-control": mode === "public" ? `max-age=${seconds}, stale-while-revalidate=${seconds * 8}` : "no-store",
    },
  });
}
