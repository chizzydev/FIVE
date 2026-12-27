import { iface, lock } from "../live/state.ts";
import { rpc, endpoints } from "../live/rpc.ts";
import { toBeHex, toQuantity, Interface } from "ethers";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const records = JSON.parse(readFileSync("live/evidence.json")),
  a = records[0];
const users = a.state.users;
const main = rpc(endpoints[0]);
const receipt = (h) => main("eth_getTransactionReceipt", [h]);
const tx = (h) => main("eth_getTransactionByHash", [h]);
const d = await receipt(a.deploy),
  addr = d.contractAddress;
const joins = a.actions.filter((x) => x.action === "join");
const input = (await tx(joins[0].hash)).input;
const first = (await receipt(joins[0].hash)).blockNumber;
const archive = "https://bsc-testnet.rpc.sentio.xyz";
assert.equal(Number(await rpc(archive)("eth_chainId")), 97);
async function simulate(method, params) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(archive, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(10000),
    });
    const v = await r.json();
    if (v.result != null || v.error?.message?.includes("revert") || v.error?.data?.startsWith?.("0x"))
      return v;
  }
  throw Error("Archive missing");
}
async function reject(
  name,
  { data = input, from = users[0], to = addr, value = lock, block = d.blockNumber, extra = [] } = {},
  why = "",
) {
  const r = await simulate("eth_call", [{ data, from, to, value: toQuantity(value) }, block, ...extra]);
  assert(r.error, "unexpected acceptance " + name);
  const reason = String(r.error.message) + " " + String(r.error.data).slice(0, 10);
  assert(reason.includes(why), reason);
  console.log("PASS rejected", name, reason.slice(0, 115));
}
assert(
  (
    await simulate("eth_call", [
      { from: users[0], to: addr, data: input, value: toQuantity(lock) },
      d.blockNumber,
    ])
  ).result === "0x",
);
await reject("one wei short", { value: lock - 1n }, "deposit");
await reject("duplicate", { block: first }, "duplicate");
await reject("sender binding", { from: users[1] }, "0xbf18af43");
await reject(
  "outside allowlist",
  { from: "0x0000000000000000000000000000000000000001", value: 0n },
  "not invited",
);
await reject("early expiry", { data: iface.encodeFunctionData("expire"), value: 0n }, "not expired");
if (records[1]) {
  const next = await receipt(records[1].deploy);
  await reject("cross-round proof", { to: next.contractAddress, block: next.blockNumber }, "0xbf18af43");
}
if (joins.length === 3) {
  const b = (await receipt(joins[2].hash)).blockNumber;
  const result = a.actions.find((x) => x.action === "finish");
  if (result) {
    const f = await tx(result.hash),
      [clear, proof] = iface.decodeFunctionData("finish", f.input);
    const bad = iface.encodeFunctionData("finish", [
      clear.slice(0, -1) + (clear.endsWith("0") ? "1" : "0"),
      proof,
    ]);
    await reject("tampered fill", { data: bad, value: 0n, block: b }, "revert");
    await reject(
      "invalid signature",
      { data: iface.encodeFunctionData("finish", [clear, "0x00"]), value: 0n, block: b },
      "revert",
    );
    await reject("settlement replay", { data: f.input, value: 0n, block: f.blockNumber }, "not pending");
    const claim = iface.encodeFunctionData("claim");
    await reject(
      "receiver failure",
      { data: claim, value: 0n, block: f.blockNumber, extra: [{ [users[0]]: { code: "0x60006000fd" } }] },
      "transfer failed",
    );
    const independent = await simulate("eth_call", [
      { from: users[1], to: addr, data: claim },
      f.blockNumber,
      { [users[0]]: { code: "0x60006000fd" } },
    ]);
    assert.equal(independent.result, "0x");
    console.log("PASS independent receiver can claim");
    const [, state] = [
      null,
      iface.decodeFunctionResult(
        "state",
        await main("eth_call", [{ to: addr, data: iface.encodeFunctionData("state") }, "latest"]),
      )[0],
    ];
    // Some nodes silently ignore the fourth eth_call argument. Measure block time first.
    const extraTime = { time: toQuantity(state.deadline + 1n) };
    const probe = await simulate("eth_call", [
      { to: addr },
      b,
      { [addr]: { code: "0x4260005260206000f3" } },
      extraTime,
    ]);
    const actual = BigInt(probe.result);
    const header = await main("eth_getBlockByNumber", [b, false]);
    const time = BigInt(header.timestamp);
    assert(actual === time || actual === state.deadline + 1n);
    assert.equal((await simulate("eth_call", [{ to: addr, from: users[0], data: f.input }, b])).result, "0x");
    const override = actual !== time;
    // v1 PublicState slot 3 contains close, deadline and birth block. Retain the two other fields.
    const packed = state.close | ((time - 1n) << 64n) | (state.born << 128n);
    const shifted = { [addr]: { stateDiff: { [toBeHex(3, 32)]: toBeHex(packed, 32) } } };
    if (!override) {
      const res = await simulate("eth_call", [
        { to: addr, data: iface.encodeFunctionData("state") },
        b,
        shifted,
      ]);
      const test = iface.decodeFunctionResult("state", res.result)[0];
      assert.equal(test.deadline, time - 1n);
      assert.equal(test.phase, 1n);
      assert.equal(test.close, state.close);
      assert.equal(test.born, state.born);
      console.log(
        "Node ignored time override. Exercising deadline guard via verified temporary storage override.",
      );
    }
    await reject(
      "late valid proof",
      { data: f.input, value: 0n, block: b, extra: override ? [{}, extraTime] : [shifted] },
      "not pending",
    );
    const kms = new Interface([
      "function verifyDecryptionEIP712KMSSignatures(bytes32[],bytes,bytes) returns(bool)",
    ]);
    const handles = [...state.handles];
    [handles[0], handles[1]] = [handles[1], handles[0]];
    const res = await simulate("eth_call", [
      {
        from: addr,
        to: "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB",
        data: kms.encodeFunctionData("verifyDecryptionEIP712KMSSignatures", [handles, clear, proof]),
      },
      "latest",
    ]);
    assert(res.error || BigInt(res.result) === 0n);
    console.log("PASS reordered output rejected");
    await reject(
      "second claim",
      { data: iface.encodeFunctionData("claim"), value: 0n, block: "latest" },
      "nothing due",
    );
  }
}
