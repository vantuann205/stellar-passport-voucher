import { getCloudflareContext } from "@opennextjs/cloudflare";

const SECRET_KEYS = [
  "DATABASE_URL",
  "PLATFORM_SECRET",
  "RELAYER_API_KEY",
  "RELAYER_BASE_URL",
  "TRUSTLESS_WORK_API_KEY",
  "TRUSTLESS_WORK_API_URL",
] as const;

function copyWorkerEnv(env: Record<string, unknown>) {
  for (const key of SECRET_KEYS) {
    const value = env[key];
    if (typeof value === "string" && value) process.env[key] = value;
  }
}

export function envVar(name: string) {
  const fromProcess = process.env[name];
  if (fromProcess) return fromProcess;
  try {
    const env = getCloudflareContext().env as Record<string, unknown>;
    copyWorkerEnv(env);
    const value = process.env[name] || (typeof env[name] === "string" ? env[name] : undefined);
    if (value) return value;
  } catch {
    // next dev without a Worker context
  }
  return undefined;
}
