import { Interface, AbiCoder, getAddress, keccak256, id, toQuantity } from "ethers";
import artifact from "./artifact.json" with { type: "json" };
import { insist, type Read } from "./rpc.ts";
import separate from "./separate.json" with { type: "json" };
export const v2 = new Interface(separate.abi);
export const separateData = (recipient: string, users: string[], close: number, deadline: number) =>
  separate.bytecode + v2.encodeDeploy([recipient, ...users, close, deadline]).slice(2);
export const iface = new Interface(artifact.abi);
export const policy =
  "FIVE/97/v1:direct;creator=seller=seat0;30/50 pieces;5 per set;6/10 sets;caps 3/5;B first;cyclic seats 0,1,2;fee included;mock inventory;public identities,lock,time,choice,fills,credits,claims";
export const lock = 3030000000000000n,
  prices = [1010000000000000n, 606000000000000n];
export const deployData = (users: string[], close: number, deadline: number) =>
  artifact.bytecode + iface.encodeDeploy([users[1], users[2], close, deadline]).slice(2);
export async function snapshot(read: Read, deploy: string) {
  const receipt = await read("eth_getTransactionReceipt", [deploy]);
  insist(
    receipt.status === "0x1" && receipt.transactionHash === deploy && receipt.contractAddress,
    "deployment",
  );
  const address = getAddress(receipt.contractAddress);
  const [tx, block] = await Promise.all([
    read("eth_getTransactionByHash", [deploy]),
    read("eth_getBlockByNumber", ["latest", false]),
  ]);
  const tag = block.number;
  const [code, raw, balance] = await Promise.all([
    read("eth_getCode", [address, tag]),
    read("eth_call", [{ to: address, data: iface.encodeFunctionData("state") }, tag]),
    read("eth_getBalance", [address, tag]),
  ]);
  const split = code === separate.runtime;
  insist(split || code === artifact.runtime, "runtime bytecode");
  const s = (split ? v2 : iface).decodeFunctionResult("state", raw)[0];
  const users = Array.from(s.users, String),
    close = Number(s.close),
    deadline = Number(s.deadline);
  insist(
    tx.input ===
      (split ? separateData(s.recipient, users, close, deadline) : deployData(users, close, deadline)) &&
      tx.blockHash === receipt.blockHash &&
      getAddress(tx.from) === (split ? s.creator : users[0]) &&
      Number(receipt.blockNumber) === Number(s.born) &&
      Number(tx.chainId ?? 97) === 97,
    "constructor",
  );
  const rules = split
    ? policy.replace("v1:direct;creator=seller=seat0", "v2:direct;separate-creator-and-recipient")
    : policy;
  const digest = keccak256(
    AbiCoder.defaultAbiCoder().encode(
      [
        "bytes32",
        "uint256",
        "address",
        ...(split ? ["address", "address"] : []),
        "address[3]",
        "uint64",
        "uint64",
        "uint256",
        "uint256",
        "uint256",
      ],
      [
        id(rules),
        97,
        address,
        ...(split ? [s.creator, s.recipient] : []),
        users,
        close,
        deadline,
        lock,
        ...prices,
      ],
    ),
  );
  insist(
    digest === s.digest &&
      iface.parseLog(
        receipt.logs.find((l: { address: string }) => l.address.toLowerCase() === address.toLowerCase()),
      )?.args[0] === digest,
    "rules fingerprint",
  );
  const joined = Array.from(s.joined, Boolean),
    count = Number(s.count),
    phase = Number(s.phase),
    winner = Number(s.winner),
    fills = Array.from(s.fills, Number),
    due = Array.from(s.due, String),
    claimed = Array.from(s.claimed, String),
    handles = Array.from(s.handles, String);
  const costs = fills.map((n) => BigInt(n) * (prices[winner - 1] || 0n)),
    seller = costs.reduce((a, b) => a + b, 0n);
  insist(
    joined.filter(Boolean).length === count &&
      fills.reduce((a, b) => a + b, 0) === [0, 6, 10][winner] &&
      fills.every((n) => n <= [0, 3, 5][winner]),
    "allocation",
  );
  const refunds = joined.map((yes, i) => (phase >= 2 && yes ? lock - costs[i] : 0n));
  for (let i = 0; i < 3; i++)
    insist(
      BigInt(due[i]) + BigInt(claimed[i]) === refunds[i] + (!split && i === 0 ? seller : 0n),
      "wallet " + (i + 1),
    );
  if (split) insist(BigInt(due[3]) + BigInt(claimed[3]) === seller, "recipient");
  const liabilities = phase < 2 ? lock * BigInt(count) : due.reduce((a, v) => a + BigInt(v), 0n);
  insist(BigInt(balance) >= liabilities, "escrow");
  return {
    version: split ? 2 : 1,
    ...(split ? { creator: String(s.creator), recipient: String(s.recipient) } : {}),
    mode: "Live testnet",
    chain: 97,
    address,
    deploy,
    deploymentBlock: Number(s.born),
    deploymentBlockHash: receipt.blockHash,
    compiler: artifact.compiler,
    runtimeHash: keccak256(code),
    digest,
    policy: rules,
    users,
    close,
    deadline,
    count,
    phase,
    joined,
    winner,
    fills,
    due,
    claimed,
    handles,
    depositWei: String(lock),
    costWei: costs.map(String),
    refundWei: refunds.map(String),
    sellerWei: String(seller),
    balanceWei: String(BigInt(balance)),
    excessWei: String(BigInt(balance) - liabilities),
    block: Number(tag),
    blockHash: block.hash,
    time: Number(block.timestamp),
  };
}
export type State = Awaited<ReturnType<typeof snapshot>>;
