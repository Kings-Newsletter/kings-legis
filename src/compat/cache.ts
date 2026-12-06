const entries = new Map<string, { expires: number; value: Promise<unknown> }>();

export function unstable_cache<T extends (...args: any[]) => any>(fn: T, ...options: unknown[]): T {
  const keyParts = options.find(Array.isArray) as unknown[] | undefined;
  const config = options.find((value) => typeof value === "object" && value !== null && "revalidate" in value) as { revalidate?: number | false } | undefined;
  const ttl = config?.revalidate === false ? Number.POSITIVE_INFINITY : Math.max(1, config?.revalidate ?? 300) * 1000;
  return ((...args: unknown[]) => {
    const key = JSON.stringify([keyParts ?? [], args]);
    const current = entries.get(key);
    if (current && current.expires > Date.now()) return current.value;
    const value = Promise.resolve().then(() => fn(...args));
    entries.set(key, { expires: Date.now() + ttl, value });
    value.catch(() => { if (entries.get(key)?.value === value) entries.delete(key); });
    return value;
  }) as T;
}
