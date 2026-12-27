import retail from "./retail.json" with { type: "json" };
import first from "./evidence.json" with { type: "json" };
import second from "./v2.json" with { type: "json" };
export const rounds = [
  retail,
  ...second.slice().sort((a, b) => a.state.deploymentBlock - b.state.deploymentBlock),
  ...first,
];
export const flagship = retail;
export const role = (i: number) => (i === 4 ? "Creator" : i === 3 ? "Recipient" : "Seat " + (i + 1));
export const totals = rounds.reduce(
  (t, { rows, state }) => {
    t.receipts += rows.length;
    t.deposits += rows.reduce((n, r) => n + BigInt(r.depositWei), 0n);
    t.proceeds += BigInt(state.sellerWei);
    t.refunds += state.refundWei.reduce((n, v) => n + BigInt(v), 0n);
    t.escrow += BigInt(state.balanceWei);
    return t;
  },
  { receipts: 0, deposits: 0n, proceeds: 0n, refunds: 0n, escrow: 0n },
);
