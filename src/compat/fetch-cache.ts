type ExtendedRequestInit = RequestInit & { cacheTtl?: number | false };
const cache = new Map<string, { expires: number; response: Response }>();

export function installFetchCache() {
  const original = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (async (input: RequestInfo | URL, init?: ExtendedRequestInit) => {
    const seconds = init?.cacheTtl;
    const { cacheTtl: _cacheTtl, ...nativeInit } = init ?? {};
    if (seconds === undefined || seconds === 0 || seconds === false || init?.cache === "no-store") {
      return original(input, nativeInit);
    }
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (method !== "GET") return original(input, nativeInit);
    const key = `${url}:${JSON.stringify(init?.headers ?? {})}`;
    const current = cache.get(key);
    if (current && current.expires > Date.now()) return current.response.clone();
    const response = await original(input, nativeInit);
    if (response.ok) cache.set(key, { expires: Date.now() + Math.max(1, seconds) * 1000, response: response.clone() });
    return response;
  }) as typeof fetch;
}
