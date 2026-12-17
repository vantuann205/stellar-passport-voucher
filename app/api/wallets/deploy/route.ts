import { NextResponse } from "next/server";
import { passkeyServer } from "@/lib/passkey-server";
import { apiFail, guardMutate } from "@/lib/http";

export async function POST(request: Request) {
  try {
    guardMutate(request, "deploy", 12, 60 * 60 * 1000);
    const body = (await request.json()) as { signedTx?: string };
    const signedTx = body.signedTx?.trim() ?? "";
    if (signedTx.length < 100 || signedTx.length > 20000) {
      return NextResponse.json({ error: "The deployment transaction is missing." }, { status: 400 });
    }
    const result = await passkeyServer().send(signedTx);
    if (!result.success || !result.hash) {
      const message = result.success ? "The relayer did not return a transaction hash." : result.error.message;
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json({ hash: result.hash.toLowerCase() });
  } catch (error) {
    return apiFail(error);
  }
}
