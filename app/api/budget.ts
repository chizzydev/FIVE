// Absolute per-process limits. No caller identifiers or request contents are stored.
type Gate = { tokens: number; at: number; active: number };
export function budget(capacity: number, concurrency: number, now = Date.now) {
  const gate: Gate = { tokens: capacity, at: now(), active: 0 };
  return async (run: () => Promise<Response>) => {
    const time = now();
    gate.tokens = Math.min(capacity, gate.tokens + (Math.max(0, time - gate.at) * capacity) / 60000);
    gate.at = time;
    if (gate.active >= concurrency || gate.tokens < 1) {
      const message = "Service busy. Try again shortly. No fresh result available.";
      return Response.json(
        { message, error: message },
        { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "10" } },
      );
    }
    gate.active++;
    gate.tokens--;
    try {
      return await run();
    } finally {
      gate.active--;
    }
  };
}
