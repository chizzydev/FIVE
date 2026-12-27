import test from "node:test";
import a from "node:assert/strict";
import { terms, wei, split, plan, economics, validate, settle, hash } from "./domain.ts";
import data from "./data.json" with { type: "json" };
import { Interface } from "ethers";
const { vectors, quotes, r, delivery } = data,
  t = terms(),
  { deposit, prices } = economics(t);
for (const [i, c] of vectors.planning.cases.entries())
  test("planner " + i, () => {
    const g = c.groups.map(([n, b]) => [BigInt(n), BigInt(b) * 10000000000n]);
    a.equal(
      g.reduce((s, [n, b]) => s + n * b, 0n),
      wei("12.3"),
    );
    a.equal(
      g.reduce((s, [n]) => s + n, 0n),
      1200n,
    );
    const counts = quotes.map((q) => plan(g, BigInt(q.pays)).total);
    a.deepEqual(counts, c.counts);
    a.equal(Number(quotes.filter((q, j) => +q.cap <= counts[j] * 5).at(-1)?.cap || 0), c.pieces);
  });
for (const c of vectors.proposed.cases)
  test("settle " + c.choice + c.fills, () => {
    const v = settle(
      t,
      c.limits.map((n) => prices.map((p) => Number((BigInt(n) * 1000000000000n) / p))),
    );
    a.equal(["none", "A", "B"][v.k + 1], c.choice);
    a.deepEqual(v.fills, c.fills);
    const costs = v.fills.map((n) => BigInt(n) * BigInt(v.price));
    a(costs.every((x) => x <= deposit));
    a.equal(costs.reduce((s, n) => s + deposit - n, 0n) + (v.k < 0 ? 0n : wei(t.target)), deposit * 3n);
  });
test("wei boundaries and cap", () => {
  for (const p of [...prices, ...quotes.map((q) => BigInt(q.pays))])
    for (const d of [-1n, 0n, 1n]) a.equal(plan([[1n, p + d]], p).total, d < 0n ? 0 : 1);
  a.equal(plan([[1n, wei("12")]], 1n).total, 20);
  a.equal(wei("1e-2"), -1n);
});
test("custom residual", () => {
  for (let n = 1; n < 1200; n++) {
    const g = split(n, wei("5.123456789123456789"));
    a.equal(
      g.reduce((s, [c, b]) => s + c * b, 0n),
      wei("12.3"),
    );
  }
  a.throws(() => split(0, 0n));
});
test("bad terms and inputs", () => {
  a.throws(() => validate({ ...t, pieces: [31, 50] }));
  a.throws(() => validate({ ...t, wallets: t.wallets.map(() => t.creator) }));
  a.notEqual(hash(t), hash(terms()));
  a.equal(
    settle(t, [
      [3, 0],
      [2, 0],
      [99, 0],
    ]).k,
    -1,
  );
});
test("recorded R4 log", () => {
  const [k, f] = new Interface(["event Filled(uint32 option,uint32[3] sets)"]).parseLog(r.event).args;
  a.equal(k, 2n);
  a.deepEqual(Array.from(f, Number), r.fills);
  a.equal(
    r.returnedWei.reduce((s, v) => s + BigInt(v), BigInt(r.sellerWei)),
    3n * BigInt(r.terms.depositWei),
  );
});
test("R5 atomic failure", () => {
  const [a1, b] = delivery;
  a.equal(new Set(a1.ids).size, 45);
  a.equal(new Set(a1.account).size, 3);
  a.deepEqual(a1.held, ["15", "20", "10"]);
  a.equal(b.ids.length, 0);
  a(b.refunds.every((x) => x === r.terms.depositWei));
});
