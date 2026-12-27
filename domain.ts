import { formatEther, parseEther, getAddress, id, ZeroAddress } from "ethers";
export const fmt = (n: bigint) => formatEther(n).replace(/\.0$/, "");
export function wei(s: string) {
  try {
    return /^\d{1,6}(\.\d{0,18})?$/.test(s) ? parseEther(s) : -1n;
  } catch {
    return -1n;
  }
}
export function plan(groups: bigint[][], price: bigint) {
  let able = 0,
    cap = 0,
    total = 0;
  for (const [count, budget] of groups) {
    const n = Number(count),
      q = Number(budget / price);
    if (q) able += n;
    if (q >= 20) cap += n;
    total += n * Math.min(q, 20);
  }
  return { able, cap, total };
}
export function split(count: number, amount: bigint) {
  if (!Number.isInteger(count) || count < 1 || count >= 1200 || amount < 0 || amount > wei("12.3"))
    throw Error("Enter 1 to 1,199 wallets and 0 to 12.3 BNB.");
  return [
    [BigInt(count), amount],
    [1200n - BigInt(count), wei("12.3") - amount],
  ]
    .flatMap(([n, v]) => [
      [n - (v % n), v / n],
      [v % n, v / n + 1n],
    ])
    .filter(([n]) => n > 0);
}
export type Terms = {
  version: 1;
  mode: "Practice";
  nonce: string;
  name: string;
  creator: string;
  wallets: string[];
  close: number;
  deadline: number;
  target: string;
  pieces: number[];
  rule: string;
};
export const rule =
  "B first · one set per pass in listed order · fee included · creator receives cost · unused deposit refundable · addresses and fills public";
export const hash = (v: unknown) => id(JSON.stringify(v));
export function terms(name = "Copper Works"): Terms {
  const now = Math.ceil(Date.now() / 60000) * 60000;
  return {
    version: 1,
    mode: "Practice",
    nonce: crypto.randomUUID(),
    name,
    creator: "0x" + "a1".repeat(20),
    wallets: ["b1", "c2", "d3"].map((x) => "0x" + x.repeat(20)),
    close: now + 86400000,
    deadline: now + 90000000,
    target: "0.00606",
    pieces: [30, 50],
    rule,
  };
}
export function economics(t: Terms) {
  const cost = wei(t.target),
    sets = t.pieces.map((n) => n / 5),
    deposit = cost / 2n;
  if (
    cost <= 0n ||
    cost % 2n ||
    sets.length !== 2 ||
    sets[0] >= sets[1] ||
    sets.some((s) => !Number.isInteger(s) || s < 2 || s > 40 || cost % BigInt(s))
  )
    throw Error(
      "Use increasing multiples of five from 10 to 200. The target must divide exactly into both set counts and two deposits in wei.",
    );
  const prices = sets.map((n) => cost / BigInt(n));
  return { sets, deposit, prices, max: prices.map((p) => Math.min(20, Number(deposit / p))) };
}
export function validate(t: Terms) {
  const a = [t.creator, ...t.wallets].map((x) => getAddress(x));
  if (a.includes(ZeroAddress) || new Set(a).size !== 4 || a.length !== 4)
    throw Error("Use four distinct nonzero addresses.");
  if (
    !t.name.trim() ||
    t.name.length > 60 ||
    !Number.isFinite(t.close) ||
    !Number.isFinite(t.deadline) ||
    t.deadline <= t.close ||
    t.rule !== rule ||
    t.mode !== "Practice" ||
    t.version !== 1
  )
    throw Error("Check the name, closing time and later proof deadline.");
  return economics(t);
}
export function settle(t: Terms, inputs: number[][]) {
  const { prices, max, sets } = economics(t);
  if (inputs.length !== 3 || inputs.some((x) => x.length !== 2)) throw Error("Missing slot");
  const caps = inputs.map((a) => a.map((v, k) => (Number.isInteger(v) && v >= 0 && v <= max[k] ? v : 0)));
  const k = [1, 0].find((i) => caps.reduce((n, x) => n + x[i], 0) >= sets[i]) ?? -1;
  const fills = [0, 0, 0];
  let left = sets[k] ?? 0;
  for (let p = 0; p < 20; p++)
    for (let j = 0; j < 3; j++)
      if (left && fills[j] < caps[j][k]) {
        fills[j]++;
        left--;
      }
  return { k, fills, price: String(prices[k] ?? 0n) };
}
