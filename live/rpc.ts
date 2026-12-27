export const endpoints = [
  "https://bsc-testnet.bnbchain.org",
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
  "https://bsc-testnet-rpc.publicnode.com",
];
export type Read = (method: string, params?: unknown[]) => Promise<any>;
export class Conflict extends Error {}
export function insist(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Conflict("Mismatch in " + field + ". Stop and inspect the evidence.");
}
export function rpc(url: string, signal?: AbortSignal): Read {
  return async (method, params = []) => {
    if (
      !/^eth_(chainId|getBalance|getBlockByNumber|getCode|getTransactionReceipt|getTransactionByHash|call|getLogs|gasPrice|blockNumber|getTransactionCount)$/.test(
        method,
      )
    )
      throw Error("Read only");
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "cache-control": "no-cache" },
      body: JSON.stringify({ method, params, id: 1, jsonrpc: "2.0" }),
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(6500)]) : AbortSignal.timeout(6500),
    });
    if (!r.ok) throw Error("HTTP " + r.status);
    const a = await r.json();
    if (
      method === "eth_getBlockByNumber" &&
      params[0] === "latest" &&
      (!a.result?.timestamp || Math.abs(Date.now() / 1000 - Number(a.result.timestamp)) > 120)
    )
      throw Error("Stale block");
    if (a.error || a.result == null) throw Error(method + " unavailable");
    return a.result;
  };
}
export async function fresh<T>(check: (read: Read) => Promise<T>, sources = endpoints) {
  const failed: string[] = [];
  for (const url of sources) {
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 18000);
    try {
      const read = rpc(url, controller.signal);
      insist(Number(await read("eth_chainId")) === 97, "network");
      const value = await check(read);
      return { value, source: new URL(url).hostname, at: new Date().toISOString(), failed };
    } catch (e) {
      if (e instanceof Conflict) throw e;
      failed.push(new URL(url).hostname);
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }
  throw Error("No complete fresh response from " + failed.join(", ") + ".");
}
