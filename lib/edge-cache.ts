import { getCloudflareContext } from "@opennextjs/cloudflare";

function cacheStore(): Cache | undefined {
  const stores = globalThis as unknown as { caches?: { default?: Cache } };
  return stores.caches?.default;
}

function cacheKey(request: Request, path: string) {
  return new Request(new URL(path, request.url).toString(), { method: "GET" });
}

export async function edgeMatch(request: Request, path: string) {
  try {
    return await cacheStore()?.match(cacheKey(request, path));
  } catch {
    return undefined;
  }
}

export async function edgePut(request: Request, path: string, response: Response) {
  const store = cacheStore();
  if (!store) return;
  const key = cacheKey(request, path);
  const copy = response.clone();
  try {
    const { ctx } = getCloudflareContext();
    ctx.waitUntil(store.put(key, copy));
  } catch {
    try {
      await store.put(key, copy);
    } catch {
      /* next dev has no Cache API */
    }
  }
}

export async function edgeDrop(request: Request, path: string) {
  try {
    await cacheStore()?.delete(cacheKey(request, path));
  } catch {
    /* ignore */
  }
}
