import data from "./data.json" with { type: "json" };
import { getCreateAddress, Interface, toQuantity } from "ethers";
import assert from "node:assert/strict";
const { r } = data;
import { fresh, endpoints } from "./live/rpc.ts";
const providers = new Set();
const rpc = async (method, params = []) => {
  const historical = ["eth_getBalance", "eth_call"].includes(method);
  const a = await fresh(
    (read) => read(method, params),
    historical ? ["https://bsc-testnet.rpc.sentio.xyz", ...endpoints] : endpoints,
  );
  providers.add(a.source);
  return a.value;
};
assert.equal(Number(await rpc("eth_chainId")), 97);
const i = new Interface([
  "function done() view returns(bool)",
  "function pieces(address) view returns(uint256)",
  "function finish(bytes,bytes)",
  "event Filled(uint32 option,uint32[3] sets)",
]);
for (const [n, x] of r.tx.entries()) {
  const receipt = await rpc("eth_getTransactionReceipt", [x.transactionHash]);
  assert.equal(receipt.status, "0x1");
  assert.equal(receipt.blockHash, x.blockHash);
  assert.equal(Number(receipt.blockNumber), x.blockNumber);
  assert.equal((receipt.to || receipt.contractAddress).toLowerCase(), r.contract);
  assert.equal(BigInt(receipt.gasUsed) * BigInt(receipt.effectiveGasPrice), BigInt(x.gasWei));
  if (n === 4) {
    const event = receipt.logs.at(-1);
    assert.equal(event.address, r.contract);
    const [decision, fills] = i.parseLog(event).args;
    assert.equal(decision, 2n);
    assert.deepEqual(Array.from(fills, Number), r.fills);
    const finish = await rpc("eth_getTransactionByHash", [x.transactionHash]);
    assert.equal(i.decodeFunctionData("finish", finish.input)[1], r.proof);
  }
  console.log("Matched receipt", x.blockNumber, x.transactionHash);
}
const block = r.tx[4].blockNumber,
  sale = getCreateAddress({ from: r.contract, nonce: 1 });
const balance = async (address, n) => BigInt(await rpc("eth_getBalance", [address, toQuantity(n)]));
const read = async (to, name, args = []) =>
  i.decodeFunctionResult(
    name,
    await rpc("eth_call", [{ to, data: i.encodeFunctionData(name, args) }, toQuantity(block)]),
  )[0];
assert.equal(await read(r.contract, "done"), true);
assert.equal(await balance(r.contract, block - 1), 3n * BigInt(r.terms.depositWei));
assert.equal(await balance(r.contract, block), 0n);
for (const [j, address] of r.terms.wallets.entries()) {
  const diff = (await balance(address, block)) - (await balance(address, block - 1));
  const returned = diff + (j === 0 ? BigInt(r.tx[4].gasWei) - BigInt(r.sellerWei) : 0n);
  assert.equal(returned, BigInt(r.returnedWei[j]));
  assert.equal(await read(sale, "pieces", [address]), BigInt(r.fills[j] * 5));
}
console.log(
  "PASS · Recorded R4 receipts, proof bytes, event, credits and balance deltas. Signatures were checked by the historical contract.",
);

console.log("Fresh reads", new Date().toISOString(), [...providers]);
