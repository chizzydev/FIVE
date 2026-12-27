import { AbiCoder, getAddress, Interface, keccak256 } from "ethers";
import { iface, lock, snapshot } from "./state.ts";
import { insist, type Read } from "./rpc.ts";
export type Entry = {
  deploy: string;
  rows: {
    action: string;
    i: number;
    hash: string;
    block: number;
    blockHash: string;
    gasWei: string;
    depositWei: string;
    paidWei: string;
    calldataHash: string;
  }[];
  balances: { user: string; startWei: string; endWei: string; gasWei: string; deltaWei: string }[];
};
const kms = new Interface([
  "function verifyDecryptionEIP712KMSSignatures(bytes32[],bytes,bytes) returns(bool)",
]);
export async function verifyProof(read: Read, entry: Entry) {
  const s = await snapshot(read, entry.deploy);
  const actors = s.version === 2 ? [...s.users, s.recipient, s.creator] : s.users;
  insist(new Set(actors).size === actors.length, "roles");
  const got = new Set<string>();
  let paid = 0n,
    gas = 0n,
    total = 0n;
  insist(s.phase >= 2, "final state");
  for (let start = 0; start < entry.rows.length; start += 2) {
    await Promise.all(
      entry.rows.slice(start, start + 2).map(async (row) => {
        const { hash, action, i } = row;
        const [tx, r] = await Promise.all([
          read("eth_getTransactionByHash", [hash]),
          read("eth_getTransactionReceipt", [hash]),
        ]);
        insist(
          r.status === "0x1" &&
            r.transactionHash === hash &&
            r.blockHash === row.blockHash &&
            tx.blockHash === row.blockHash &&
            Number(r.blockNumber) === row.block,
          "receipt " + hash,
        );
        const fee = BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice);
        insist(
          fee === BigInt(row.gasWei) &&
            BigInt(row.depositWei) === BigInt(tx.value) &&
            tx.hash === hash &&
            getAddress(tx.from) === actors[i] &&
            keccak256(tx.input) === row.calldataHash,
          "transaction " + hash,
        );
        gas += fee;
        const key = action + i;
        insist(!got.has(key), "duplicate receipt");
        got.add(key);
        if (action === "create") {
          insist(hash === s.deploy && tx.to == null && BigInt(tx.value) === 0n, "creation");
          return;
        }
        const decoded = iface.parseTransaction({ data: tx.input });
        insist(
          getAddress(tx.to) === s.address &&
            decoded?.name === action &&
            BigInt(tx.value) === (action === "join" ? lock : 0n),
          "action",
        );
        const events = r.logs
          .filter((l: { address: string }) => getAddress(l.address) === s.address)
          .map((l: { topics: string[]; data: string }) => iface.parseLog(l));
        const event = events.find(
          (e: { name: string }) =>
            e.name ===
            (
              { join: "Joined", finish: "Resolved", expire: "Resolved", claim: "Claimed" } as Record<
                string,
                string
              >
            )[action],
        );
        insist(event, "event");
        if (action === "join") {
          insist(event.args[0] === actors[i], "member");
          total += lock;
          const ready = events.find((e: { name: string }) => e.name === "Ready");
          if (ready) {
            insist(JSON.stringify([...ready.args[0]]) === JSON.stringify(s.handles), "ordered handles");
            got.add("ready");
          }
        } else if (action === "claim") {
          insist(event.args[0] === actors[i] && String(event.args[1]) === s.claimed[i], "claim");
          insist(String(event.args[1]) === row.paidWei, "payout");
          paid += BigInt(event.args[1]);
        } else {
          insist(
            Number(event.args[0]) === s.phase &&
              Number(event.args[1]) === s.winner &&
              Array.from(event.args[2], Number).every((v, j) => v === s.fills[j]),
            "result",
          );
          got.add("resolved");
          if (action === "finish") {
            const [clear, proof] = decoded.args;
            insist(
              clear === AbiCoder.defaultAbiCoder().encode(["uint32", "uint32[3]"], [s.winner, s.fills]),
              "cleartext binding",
            );
            const result = await read("eth_call", [
              {
                from: s.address,
                to: "0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB",
                data: kms.encodeFunctionData("verifyDecryptionEIP712KMSSignatures", [
                  s.handles,
                  clear,
                  proof,
                ]),
              },
              "latest",
            ]);
            insist(BigInt(result) === 1n, "KMS verification");
            got.add("verified");
          } else insist(s.phase === 4, "expiry");
        }
      }),
    );
  }
  insist(
    got.has(s.version === 2 ? "create4" : "create0") &&
      got.has("resolved") &&
      (s.phase === 4 || (got.has("ready") && got.has("verified"))) &&
      total === BigInt(s.count) * lock &&
      paid === total &&
      BigInt(s.balanceWei) === BigInt(s.excessWei),
    "money conservation",
  );
  return {
    count: entry.rows.length,
    gasWei: String(gas),
    paidWei: String(paid),
    signed: got.has("verified"),
    block: s.block,
  };
}
