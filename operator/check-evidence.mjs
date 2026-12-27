import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const base = process.env.FIVE_URL || "http://127.0.0.1:3515";
const entries = [JSON.parse(readFileSync("live/retail.json")),
  ...JSON.parse(readFileSync("live/evidence.json")),
  ...JSON.parse(readFileSync("live/v2.json")),
];
for (const [i, x] of entries.entries()) {
  const r = await fetch(base + "/api/audit?deploy=" + x.deploy, { cache: "no-store" });
  assert(r.headers.get("cache-control")?.includes("no-store"));
  const result = await r.json();
  assert(!result.error, result.error);
  assert.equal(result.value.count, x.rows.length);
  assert.equal(result.value.signed, x.state.phase !== 4);
  assert.equal(result.value.paidWei, String(BigInt(x.state.depositWei) * BigInt(x.state.count)));
  assert.equal(result.value.gasWei, String(x.rows.reduce((v, row) => v + BigInt(row.gasWei), 0n)));
  console.log("PASS browser endpoint", i, result.source, result.at, result.value.block);
}
const check = await (await fetch(base + "/api/check")).json();
assert.match(check.message, /Fresh read/);
console.log(check.message);
