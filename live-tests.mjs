import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEther, id, keccak256 } from "ethers";
import { lock, prices, iface, policy } from "./live/state.ts";
import { fresh, Conflict, insist } from "./live/rpc.ts";
import { settle, terms } from "./domain.ts";
import evidence from "./live/evidence.json" with { type: "json" };
import artifact from "./live/artifact.json" with { type: "json" };
import vectors from "./data.json" with { type: "json" };
import { bscTestnet } from "@zama-fhe/sdk/chains";
test("fee units, frozen policy and Zama network", () => {
  assert.equal(lock, parseEther("0.00303"));
  assert.equal(6n * prices[0], 10n * prices[1]);
  assert.equal(lock * 2n, 6n * prices[0]);
  const src = readFileSync("contracts/Five97.sol", "utf8");
  for (const s of [bscTestnet.aclContractAddress, bscTestnet.kmsContractAddress, policy])
    assert(src.includes(s));
  assert.equal(bscTestnet.id, 97);
  assert.deepEqual(
    iface.fragments
      .filter((x) => x.type === "function" && ["payable", "nonpayable"].includes(x.stateMutability))
      .map((x) => x.name)
      .sort(),
    ["claim", "expire", "finish", "join"],
  );
});
test("optimized encrypted schedule agrees with cyclic allocation for all 13,824 cap combinations", () => {
  const t = terms();
  for (let n = 0; n < 24 ** 3; n++) {
    const seats = [0, 1, 2].map((i) => Math.floor(n / 24 ** i) % 24).map((x) => [x % 4, Math.floor(x / 4)]);
    const { k, fills } = settle(t, seats);
    const cap = seats.map((a) => a[k] || 0);
    const reduced = cap.map((x) => Math.min(x, 2));
    let left = [6, 10][k] || 0;
    for (const x of reduced) left -= x;
    for (let pass = 2; pass < 5; pass++)
      for (let i = 0; i < 3; i++) {
        const take = Math.min(left, Number(cap[i] > pass));
        reduced[i] += take;
        left -= take;
      }
    assert.equal(left, 0);
    assert.deepEqual(reduced, fills);
  }
});
const urls = ["https://first.invalid", "https://fallback.invalid"];
test("HTTP 200 null, transport failure, provider fallback and hard mismatch", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, o) => {
    const { method } = JSON.parse(o.body);
    calls.push(url);
    assert.equal(o.cache, "no-store");
    return Response.json({ result: method === "eth_chainId" ? "0x61" : url === urls[0] ? null : "0x42" });
  });
  const a = await fresh((r) => r("eth_blockNumber"), urls);
  assert.equal(a.source, "fallback.invalid");
  assert.equal(a.value, "0x42");
  assert.deepEqual(a.failed, ["first.invalid"]);
  await assert.rejects(
    fresh((r) => r("eth_blockNumber"), urls.slice(0, 1)),
    /No complete fresh/,
  );
  const before = calls.length;
  await assert.rejects(
    fresh(async () => insist(false, "test"), urls),
    Conflict,
  );
  assert.equal(calls.length - before, 1);
});
test("timeouts cannot become cached success", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new DOMException("Timeout", "TimeoutError");
  });
  await assert.rejects(
    fresh((r) => r("eth_blockNumber"), urls),
    /No complete fresh/,
  );
});
for (const [i, { state: s, rows, balances }] of evidence.entries())
  test("chain 97 evidence " + i, () => {
    assert.equal(s.chain, 97);
    assert.equal(s.runtimeHash, keccak256(artifact.runtime));
    assert.equal(s.balanceWei, "0");
    assert.equal(new Set(rows.map((r) => r.hash)).size, rows.length);
    assert.equal(new Set(s.users).size, 3);
    assert.equal(
      rows.reduce((a, r) => a + BigInt(r.depositWei) - BigInt(r.paidWei), 0n),
      0n,
    );
    assert.equal(
      balances.reduce((a, b) => a + BigInt(b.endWei) - BigInt(b.startWei) + BigInt(b.gasWei), 0n),
      0n,
    );
    for (const [j, b] of balances.entries()) {
      assert.equal(BigInt(s.costWei[j]) + BigInt(s.refundWei[j]), s.joined[j] ? lock : 0n);
      assert.equal(BigInt(b.deltaWei) + BigInt(b.gasWei), BigInt(s.claimed[j]) - (s.joined[j] ? lock : 0n));
    }
    if (i < 5) {
      const c = vectors.vectors.proposed.cases[i];
      assert.deepEqual(s.fills, c.fills);
      assert.equal(["none", "A", "B"][s.winner], c.choice);
    } else if (i === 5 || i === 6) assert.equal(s.phase, 4);
    else if (i === 7) assert.equal(s.phase, 3);
  });
