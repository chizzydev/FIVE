import test from "node:test";
import assert from "node:assert/strict";
import { candidate } from "./terms.ts";
import { inspect, replay, pinned } from "./read.ts";
import { Conflict } from "../live/rpc.ts";
import data from "../data.json" with { type: "json" };
const [a, b] = data.r.terms.wallets;
const now = Date.now(),
  base = {
    at: new Date(now).toISOString(),
    time: Math.floor(now / 1000),
    result: {
      pieces: 1000,
      remaining: 21,
      targetWei: "12100000000000000000",
      quote: { base: "60500000000000000", fee: "605000000000000", pay: "61105000000000000" },
      active: true,
      createEnabled: true,
      schemas: [
        {
          fields: ["saleAmount", "maxSupply", "raiseAmount", "quoteAsset", "buyFeeRate", "sellFeeRate"].map(
            (name) => ({ name }),
          ),
        },
      ],
    },
  };
test("new sale uses full supply and exact fees, explicitly unbound", () => {
  const v = candidate(base, a, b, now);
  assert.deepEqual(v.issues, []);
  assert.equal(v.executable, false);
  assert.equal(v.launchAddress, null);
  assert.equal(v.estimatedGrossWei, "12221000000000000000");
  assert.equal(v.sets, 200);
  assert.notEqual(v.fingerprint, candidate(base, b, a, now).fingerprint);
});
test("creator gate rejects expired readings, overlap, partial sets, paused sales and changed schemas", () => {
  for (const change of [
    { pieces: 1001 },
    { paused: true },
    { quote: null },
    { createEnabled: false },
    { antiSniper: true },
    { schemas: [] },
  ])
    assert(candidate({ ...base, result: { ...base.result, ...change } }, a, b, now).issues.length);
  assert(candidate(base, a, a, now).issues.length);
  assert(candidate(base, a, b, now + 120001).issues.length);
});
test("adapter excludes arbitrary indices, addresses and replay inputs", async () => {
  for (const i of [-1, 1.3, 1e9, a]) await assert.rejects(inspect(i), Conflict);
  for (const i of [3, 4, 7, "0"]) await assert.rejects(replay(i), Conflict);
});
const urls = ["https://first.invalid", "https://second.invalid"];
for (const fault of ["stale", "conflict", "chain", "missing"])
  test("read-only provider boundary " + fault, async (t) => {
    let n = 0;
    t.mock.method(globalThis, "fetch", async (url, { body }) => {
      const { method, params } = JSON.parse(body);
      assert(["eth_chainId", "eth_getBlockByNumber"].includes(method));
      if (url === urls[1]) n++;
      if (fault === "missing") throw Error();
      return Response.json({
        result:
          method === "eth_chainId"
            ? fault === "chain"
              ? "0x61"
              : "0x38"
            : {
                timestamp: fault === "stale" && !n ? 1 : base.time,
                number: "0x1",
                hash: "0x" + (fault === "conflict" && params[0] !== "latest" ? "b" : "a").repeat(64),
              },
      });
    });
    const p = pinned(false, async () => 1, urls);
    if (fault === "stale") assert.deepEqual((await p).failed, ["first.invalid (stale)"]);
    else if (fault === "missing") await assert.rejects(p, /No complete/);
    else {
      await assert.rejects(p, Conflict);
      assert.equal(n, 0);
    }
  });
