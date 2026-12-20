import { neon } from "@neondatabase/serverless";
import { envVar } from "@/lib/cf-env";

export function sql() {
  const url = envVar("DATABASE_URL");
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}
