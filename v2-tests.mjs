import assert from "node:assert/strict";
import test from "node:test";
import { AbiCoder, id, keccak256 } from "ethers";
import records from "./live/v2.json" with { type: "json" };
import artifact from "./live/separate.json" with { type: "json" };
import { prices, lock } from "./live/state.ts";
test("v2 funded pair has opposite outcomes, immutable role order and complete accounting", () => {
  assert.deepEqual(records.map((x) => x.state.winner).sort(), [0, 2]);
  for (const { state: s, rows, balances } of records) {
    const users = [...s.users, s.recipient, s.creator];
    assert.equal(new Set(users).size, 5);
    assert.equal(s.version, 2);
    assert.equal(s.runtimeHash, keccak256(artifact.runtime));
    assert.equal(
      s.digest,
      keccak256(
        AbiCoder.defaultAbiCoder().encode(
          [
            "bytes32",
            "uint256",
            "address",
            "address",
            "address",
            "address[3]",
            "uint64",
            "uint64",
            "uint256",
            "uint256",
            "uint256",
          ],
          [
            id(s.policy),
            97,
            s.address,
            s.creator,
            s.recipient,
            s.users,
            s.close,
            s.deadline,
            lock,
            ...prices,
          ],
        ),
      ),
    );
    assert.deepEqual(s.fills, s.winner ? [4, 3, 3] : [0, 0, 0]);
    assert.equal(s.balanceWei, "0");
    assert(s.due.every((v) => v === "0"));
    assert.equal(rows.filter((r) => r.action === "join" && BigInt(r.depositWei) === lock).length, 3);
    assert.equal(rows.filter((r) => r.action === "finish").length, 1);
    assert.equal(rows.filter((r) => r.action === "claim" && r.i === 3).length, s.winner ? 1 : 0);
    assert.equal(s.sellerWei, s.claimed[3]);
    assert.equal(
      s.claimed.reduce((n, x) => n + BigInt(x), 0n),
      3n * lock,
    );
    for (const [i, user] of users.entries()) {
      const b = balances[i],
        txs = rows.filter((x) => x.i === i);
      assert.equal(b.user, user);
      assert.equal(
        BigInt(b.endWei) - BigInt(b.startWei),
        txs.reduce((n, x) => n + BigInt(x.paidWei) - BigInt(x.depositWei) - BigInt(x.gasWei), 0n),
      );
      if (i < 3) assert.equal(BigInt(s.claimed[i]) + BigInt(s.costWei[i]), lock);
    }
  }
});

import { rounds, totals, flagship } from "./live/records.ts";
import { budget } from "./app/api/budget.ts";
test("Every funded receipt is unique and amounts reconcile including the retail buyer", () => {
  const hashes = new Set(rounds.flatMap((e) => e.rows.map((r) => r.hash)));
  assert.equal(hashes.size, totals.receipts);
  assert.equal(rounds.length, 11);
  assert.equal(totals.receipts, 85);
  assert.equal(totals.deposits, totals.proceeds + totals.refunds);
  assert.equal(totals.escrow, 0n);
  for (const { state, rows } of rounds) {
    assert.equal(
      BigInt(state.sellerWei) + state.refundWei.reduce((n, x) => n + BigInt(x), 0n),
      rows.reduce((n, x) => n + BigInt(x.depositWei), 0n),
    );
    assert(state.due.every((v) => v === "0"));
  }
  assert.deepEqual(flagship.state.fills, [3, 4, 3]);
  assert.equal(flagship.rows.filter((r) => r.i === 0 && r.action === "join").length, 1);
  assert.equal(flagship.rows.find((r) => r.i === 0 && r.action === "claim").paidWei, "1212000000000000");
});
test("RPC budget bounds concurrent calls, frees slots after errors and refills", async () => {
  let time = 0;
  const guard = budget(2, 1, () => time);
  let done;
  const pending = guard(() => new Promise((r) => (done = r)));
  const read = () => guard(async () => new Response(""));
  assert.equal((await read()).status, 429);
  done(new Response(""));
  await pending;
  await assert.rejects(
    guard(async () => {
      throw Error("offline");
    }),
  );
  const busy = await read();
  assert.equal(busy.status, 429);
  assert.equal(busy.headers.get("cache-control"), "no-store");
  time += 30000;
  assert.equal((await read()).status, 200);
});
