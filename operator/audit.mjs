import { fresh, endpoints, rpc } from "../live/rpc.ts";
import { iface, snapshot, lock } from "../live/state.ts";
import { AbiCoder, getAddress, toQuantity, keccak256, Interface } from "ethers";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const receiptsOnly = process.argv.includes("--receipts");
if (receiptsOnly) console.log("Receipt ledger only. Historical start and end balances are excluded.");
const second = process.argv.includes("--v2");
const list = second
  ? [JSON.parse(readFileSync("live/retail.json")), ...JSON.parse(readFileSync("live/v2.json"))]
  : JSON.parse(readFileSync("live/evidence.json"));
const out = [];
const seen = new Set();
const sleep = (n) => new Promise((ok) => setTimeout(ok, n));
async function read(method, params) {
  for (let pass = 0; pass < 2; pass++) {
    for (const url of method === "eth_getBalance"
      ? ["https://bsc-testnet.rpc.sentio.xyz", ...endpoints]
      : endpoints) {
      const request = rpc(url);
      try {
        if (Number(await request("eth_chainId")) !== 97) continue;
        const result = await request(method, params);
        if (result !== null) return result;
      } catch {}
    }
    await sleep(700);
  }
  throw Error(method + " unavailable");
}
async function audit(item) {
  const { deploy, actions } = item;
  const { value: s, source, at } = await fresh((read) => snapshot(read, deploy));
  const address = s.address;
  assert(!seen.has(address));
  seen.add(address);
  assert(s.phase >= 2);
  assert.equal(s.balanceWei, "0");
  assert.equal(s.version, second ? 2 : 1);
  const actors = second ? [...s.users, s.recipient, s.creator] : s.users;
  assert.equal(new Set(actors).size, actors.length);
  const rows = [],
    deltas = actors.map(() => 0n),
    fees = actors.map(() => 0n);
  const done = new Set();
  for (const { hash, i, action } of [{ hash: deploy, i: second ? 4 : 0, action: "create" }, ...actions]) {
    assert(!done.has(action + i));
    done.add(action + i);
    const [tx, r] = await Promise.all([
      read("eth_getTransactionByHash", [hash]),
      read("eth_getTransactionReceipt", [hash]),
    ]);
    assert.equal(tx.hash, hash);
    assert.equal(tx.blockHash, r.blockHash);
    assert.equal(r.status, "0x1");
    assert.equal(getAddress(tx.from), actors[i]);
    const value = BigInt(tx.value),
      gas = BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice);
    const block = Number(r.blockNumber);
    let paid = 0n;
    const event = (name) => {
      const e = r.logs
        .filter((x) => getAddress(x.address) === address)
        .map((x) => iface.parseLog(x))
        .find((v) => v?.name === name);
      assert(e, name);
      return e.args;
    };
    if (action !== "create") {
      assert.equal(getAddress(tx.to), address);
      const decoded = iface.parseTransaction({ data: tx.input });
      assert.equal(decoded.name, action);
      if (action === "join") {
        assert.equal(value, lock);
        assert.equal(event("Joined")[0], actors[i]);
        assert.equal((tx.input.length - 2) / 2, 420);
        if (r.logs.some((x) => getAddress(x.address) === address && iface.parseLog(x)?.name === "Ready"))
          assert.deepEqual([...event("Ready")[0]], s.handles);
      } else if (action === "claim") {
        const [user, amount] = event("Claimed");
        assert.equal(user, actors[i]);
        paid = amount;
        assert.equal(paid, BigInt(s.claimed[i]));
      } else {
        assert(["finish", "expire"].includes(action));
        const [phase, winner, fills] = event("Resolved");
        assert.equal(Number(phase), s.phase);
        assert.equal(Number(winner), s.winner);
        assert.deepEqual(Array.from(fills, Number), s.fills);
        if (action === "finish") {
          const [clear, proof] = decoded.args;
          assert.equal(
            clear,
            AbiCoder.defaultAbiCoder().encode(["uint32", "uint32[3]"], [s.winner, s.fills]),
          );
          const verifier = "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB";
          const abi = new Interface([
            "function verifyDecryptionEIP712KMSSignatures(bytes32[],bytes,bytes) returns(bool)",
          ]);
          const checked = await read("eth_call", [
            {
              from: address,
              to: verifier,
              data: abi.encodeFunctionData("verifyDecryptionEIP712KMSSignatures", [s.handles, clear, proof]),
            },
            "latest",
          ]);
          assert.equal(BigInt(checked), 1n);
        }
      }
    } else assert.equal(event("Opened")[0], s.digest);
    if (action !== "join") assert.equal(value, 0n);
    deltas[i] += paid - value - gas;
    fees[i] += gas;
    rows.push({
      hash,
      action,
      i,
      block,
      blockHash: r.blockHash,
      gasWei: String(gas),
      depositWei: String(value),
      paidWei: String(paid),
      calldataHash: keccak256(tx.input),
    });
  }
  assert.equal(rows.filter((x) => x.action === "finish" || x.action === "expire").length, 1);
  const first = Math.min(...rows.map((x) => x.block)) - 1,
    last = Math.max(...rows.map((x) => x.block));
  const balances = [];
  for (let i = 0; i < actors.length; i++) {
    const user = actors[i];
    assert.equal(done.has("join" + i), !!s.joined[i]);
    assert.equal(done.has("claim" + i), BigInt(s.claimed[i] || 0) > 0n);
    if (receiptsOnly) {
      const credit =
        i >= 3
          ? 0n
          : await read("eth_call", [
              { to: address, data: iface.encodeFunctionData("pieces", [user]) },
              "latest",
            ]);
      assert.equal(BigInt(credit), BigInt((s.fills[i] || 0) * 5));
      balances.push({ user, deltaWei: String(deltas[i]), gasWei: String(fees[i]) });
      continue;
    }
    const [start, end, credit] = await Promise.all([
      read("eth_getBalance", [user, toQuantity(first)]),
      read("eth_getBalance", [user, toQuantity(last)]),
      i >= 3
        ? 0n
        : read("eth_call", [{ to: address, data: iface.encodeFunctionData("pieces", [user]) }, "latest"]),
    ]);
    assert.equal(BigInt(credit), BigInt((s.fills[i] || 0) * 5));
    assert.equal(BigInt(end) - BigInt(start), deltas[i], "balance delta " + i);
    balances.push({
      user,
      startWei: String(BigInt(start)),
      endWei: String(BigInt(end)),
      gasWei: String(fees[i]),
      deltaWei: String(deltas[i]),
    });
  }
  const { block, blockHash, time, ...state } = s;
  const result = { deploy, actions, state, rows, balances };
  if (receiptsOnly)
    assert.deepEqual(result, {
      ...item,
      balances: item.balances.map(({ user, deltaWei, gasWei }) => ({ user, deltaWei, gasWei })),
    });
  else assert.deepEqual(result, item);
  console.log(
    "PASS",
    address,
    s.winner,
    s.fills,
    "gas wei",
    String(fees.reduce((a, b) => a + b, 0n)),
    source,
    at,
  );
  return result;
}
const filter = process.argv.find((x) => x.startsWith("--index="));
for (const [i, item] of list.entries()) {
  if (filter && i !== Number(filter.split("=")[1])) continue;
  const x = await audit(item);
  out.push(x);
}
assert(out.length > 0);
