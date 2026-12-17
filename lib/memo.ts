type Entry<T> = { value: T; exp: number };

const store = new Map<string, Entry<unknown>>();

export function memoPeek<T>(key: string): T | undefined {
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit && hit.exp > Date.now()) return hit.value;
}

export async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memoPeek<T>(key);
  if (hit !== undefined) return hit;
  const value = await load();
  store.set(key, { value, exp: Date.now() + ttlMs });
  return value;
}

export function memoClear(prefix?: string) {
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}
