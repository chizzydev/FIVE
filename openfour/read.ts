import { Interface, AbiCoder, ZeroHash, keccak256, toQuantity, ZeroAddress } from "ethers";
import { rpc, fresh, insist, Conflict, type Read } from "../live/rpc.ts";
import abis from "./abi.json" with { type: "json" };
import schema from "./schema.json" with { type: "json" };
import batch from "./batch.json" with { type: "json" };
import data from "../data.json" with { type: "json" };
const registry = "0x912CEf0C3aE9Ab6eB3Ec87cab69371cFb317Ab94",
  factory = "0xa8d687fC59647f25A7c45c17753505f629468f4f",
  preset = 1778027615734,
  unit = 10n ** 18n;
const blast = "https://bsc-mainnet.public.blastapi.io",
  seed = "https://bsc-dataseed.bnbchain.org",
  pub = "https://bsc-rpc.publicnode.com";
const abi = new Interface([
  ...schema,
  ...Object.values(abis).flat(),
  ...["openFourCore", "openFourTool", "projectToken", "nandNFT", "wrappedNative", "feeRouter"].map(
    (n) => "function " + n + "() view returns(address)",
  ),
  "function projectAt(uint) view returns(address)",
  "function buyFeeRate() view returns(uint)",
  "function sellFeeRate() view returns(uint)",
]);
export async function pinned<T>(
  historical: boolean,
  run: (read: Read, b: string) => Promise<T>,
  sources = historical ? [blast, pub, seed] : [seed, blast, pub],
) {
  const failed: string[] = [];
  for (const url of sources) {
    const host = new URL(url).hostname;
    try {
      const read = rpc(url, AbortSignal.timeout(32000));
      insist(Number(await read("eth_chainId")) === 56, "BSC network");
      const block = await read("eth_getBlockByNumber", [historical ? "0x8713084" : "latest", false]);
      if (historical)
        insist(
          block.hash === "0x991e17cdadbab62dc22c7bf7d176001ba5ba3e7cdd7086edd5001dbe43562cc3" &&
            block.number === "0x8713084",
          "archive header",
        );
      const result = await run(read, block.number);
      const check = await read("eth_getBlockByNumber", [block.number, false]);
      insist(
        check.hash === block.hash && check.number === block.number && /^0x[0-9a-f]{64}$/.test(check.hash),
        "block continuity",
      );
      return {
        chain: 56,
        source: host,
        failed,
        at: new Date().toISOString(),
        block: Number(block.number),
        blockHash: block.hash,
        time: Number(block.timestamp),
        result,
      };
    } catch (e) {
      if (e instanceof Conflict) throw e;
      failed.push(host + (e instanceof Error && e.message === "Stale block" ? " (stale)" : ""));
    }
  }
  throw Error(
    "No complete " +
      (historical ? "archive execution" : "project read") +
      " from " +
      failed.join(", ") +
      ". " +
      (historical ? "Historical state and overrides required." : "Check the factory index and retry."),
  );
}
async function templateConfig() {
  const url = "https://four.meme/meme-api/v1/public/token_template/config?templateId=" + preset;
  try {
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    const json = await response.json();
    if (!response.ok || Number(json.code) !== 0 || !Array.isArray(json.data)) return null;
    const options = json.data.map((x: Record<string, unknown>) => ({
      symbol: String(x.symbol),
      address: String(x.symbolAddress).toLowerCase(),
      supply: String(x.totalSupply),
      decimals: Number(x.decimals),
      createFee: String(x.createFee),
      defaultSale: String(x.saleAmount),
      defaultRaise: String(x.raisedAmount),
      saltType: String(x.saltType),
    }));
    return {
      url,
      at: new Date().toISOString(),
      options: options as {
        symbol: string;
        address: string;
        supply: string;
        decimals: number;
        createFee: string;
        defaultSale: string;
        defaultRaise: string;
        saltType: string;
      }[],
    };
  } catch {
    return null;
  }
}
export async function inspect(index: number) {
  insist(Number.isInteger(index) && index >= 0 && index <= 999999, "factory index");
  const config = templateConfig();
  return pinned(false, async (read, b) => {
    const call = async (to: string, name: string, ...args: unknown[]) =>
      abi.decodeFunctionResult(
        name,
        await read("eth_call", [{ to, data: abi.encodeFunctionData(name, args) }, b]),
      );
    const one = async (to: string, name: string, ...args: unknown[]) => (await call(to, name, ...args))[0];
    const [project, core, tools, p] = await Promise.all([
      one(factory, "projectAt", index),
      one(registry, "openFourCore"),
      one(registry, "openFourTool"),
      one(registry, "getPreset", preset),
    ]);
    insist(project !== ZeroAddress && Number(p.id) === preset, "factory or registry");
    const [token, nft, wrapped, feeRouter] = await Promise.all([
      one(project, "projectToken"),
      one(project, "nandNFT"),
      one(core, "wrappedNative"),
      one(core, "feeRouter"),
    ]);
    const t = await call(core, "tokens", token);
    insist(
      t.exists && t.token === token && Number(t.presetId) === preset && nft !== ZeroAddress,
      "TapeFour membership",
    );
    insist(
      t.quoteAsset === wrapped && wrapped.toLowerCase() === "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c",
      "WBNB quote",
    );
    const [baseSchema, moduleSchemas, left, buy, sell] = await Promise.all([
      one(tools, "getTokenBaseSchema"),
      call(tools, "getPresetEncodeSchemas", preset),
      one(t.vault, "remainingForSale"),
      one(token, "buyFeeRate"),
      one(token, "sellFeeRate"),
    ]);
    insist(
      left <= t.saleAmount &&
        left % unit === 0n &&
        t.saleAmount % unit === 0n &&
        t.saleAmount / unit <= BigInt(Number.MAX_SAFE_INTEGER) &&
        t.saleAmount > 0n &&
        t.raiseAmount > 0n,
      "inventory",
    );
    const trader = data.r.terms.wallets[0];
    let quote = null;
    if (left >= 5n * unit && !t.paused && p.active) {
      const q = await one(tools, "estimateBuy", token, trader, 5n * unit, 0, "0x");
      insist(
        q.tokenAmount === 5n * unit && q.userPays === q.curveQuote + q.totalFee && q.curveQuote > 0n,
        "complete set estimate",
      );
      quote = { base: String(q.curveQuote), fee: String(q.totalFee), pay: String(q.userPays) };
    }
    const fields = (list: any[]) =>
      list.map((x) => ({
        name: x.name,
        type: x.abiType,
        optional: x.optional,
        decimals: Number(x.decimals),
        min: x.minValue,
        max: x.maxValue,
        defaultValue: x.defaultValue,
        hint: x.hint,
      }));
    const schemas = [
      { kind: "base", fields: fields(baseSchema) },
      ...moduleSchemas.map((x) => ({ kind: x.kind, version: Number(x.version), fields: fields(x.params) })),
    ];
    return {
      config: await config,
      schemas,
      index,
      project,
      token,
      nft,
      vault: t.vault,
      creator: t.creator,
      name: String(t.name).slice(0, 80),
      symbol: String(t.symbol).slice(0, 24),
      created: Number(t.createBlock),
      registry,
      factory,
      core,
      tools,
      wrapped,
      feeRouter,
      preset,
      version: p.version,
      active: Boolean(p.active),
      createEnabled: Boolean(p.createEnabled),
      paused: Boolean(t.paused),
      antiSniper: Boolean(t.antiSniperEnabled),
      supplyWei: String(t.maxSupply),
      pieces: Number(t.saleAmount / unit),
      targetWei: String(t.raiseAmount),
      remaining: Number(left / unit),
      buyBps: Number(buy),
      sellBps: Number(sell),
      quote,
      trader,
      options: 0,
    };
  });
}
export async function replay(mode: number, historical = true) {
  insist([0, 1, 2, 5, 6].includes(mode), "lab case");
  const source = await fresh(async (read) => {
    await read("eth_getBlockByNumber", ["latest", false]);
    const tx = data.r.tx[4],
      receipt = await read("eth_getTransactionReceipt", [tx.transactionHash]),
      log = receipt.logs.at(-1);
    insist(
      receipt.transactionHash === tx.transactionHash &&
        receipt.status === "0x1" &&
        receipt.blockHash === tx.blockHash &&
        log.address === data.r.contract &&
        log.topics[0] === data.r.event.topics[0] &&
        log.data === data.r.event.data,
      "source allocation",
    );
    return tx.transactionHash;
  });
  return pinned(historical, async (read, b) => {
    const { to, from } = data.delivery[0],
      owners = data.r.terms.wallets,
      n = data.r.fills,
      price = BigInt(data.r.terms.priceWei),
      coder = AbiCoder.defaultAbiCoder(),
      i = new Interface(batch.abi);
    insist(data.r.event.data === coder.encode(["uint32", "uint32[3]"], [2, n]), "source event");
    const args = i.encodeFunctionData("test", [
      owners,
      mode === 2 ? [4, 3, 2] : n,
      mode,
      0,
      ZeroHash,
      ZeroHash,
    ]);
    const raw = await read("eth_call", [
      { to, from, data: args, value: toQuantity(15n * price) },
      b,
      {
        [to]: {
          nonce: "0x1",
          code: batch.code,
          stateDiff: { [ZeroHash]: keccak256(coder.encode(["uint32[3]"], [n])) },
        },
        [from]: { balance: toQuantity(unit) },
      },
    ]);
    const r = i.decodeFunctionResult("test", raw)[0],
      ok = mode === 0;
    insist(
      r.ok === ok &&
        Number(r.sold) === (ok ? 45 : 0) &&
        r.ids.length === Number(r.sold) &&
        new Set(r.ids).size === r.ids.length,
      "ownership",
    );
    const reason =
      mode === 1
        ? "0x09d703a0"
        : mode === 0
          ? "0x"
          : "0x08c379a0" +
            coder
              .encode(["string"], [mode === 2 ? "decision" : mode === 5 ? "terms" : "authorization"])
              .slice(2);
    insist(r.errorData === reason, "revert reason");
    let offset = 0;
    const seats = n.map((x, j) => {
      const count = ok ? 5 * x : 0;
      insist(
        Number(r.held[j]) === count && r.refunds[j] === BigInt(ok ? 5 - x : 5) * price,
        "seat reconciliation",
      );
      const ids = r.ids.slice(offset, offset + count).map(String);
      offset += count;
      return {
        owner: owners[j],
        account: r.account[j],
        ids,
        refundWei: String(r.refunds[j]),
        costWei: String(BigInt(ok ? x : 0) * price),
      };
    });
    if (historical && ok)
      insist(JSON.stringify(r.ids.map(String)) === JSON.stringify(data.delivery[0].ids), "historical IDs");
    return {
      mode,
      historical,
      source,
      ok,
      seats,
      gas: String(r.gasUsed),
      sold: Number(r.sold),
      reason,
      adapterHash: keccak256(batch.code),
    };
  });
}
export type Project = Awaited<ReturnType<typeof inspect>>;
export type Run = Awaited<ReturnType<typeof replay>>;
