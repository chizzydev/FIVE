import { budget } from "../budget";
import data from "../../../data.json";
import { Interface } from "ethers";
import { fresh, insist, Conflict } from "../../../live/rpc";
export const dynamic = "force-dynamic";
const limited = budget(24, 4);
export async function GET(req: Request) {
  if (req.url.length > 512)
    return Response.json(
      { error: "Invalid request." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  if (new URL(req.url).search) return Response.json({ message: "Unexpected parameters." }, { status: 400 });
  return limited(() => handle());
}
async function handle() {
  const reply = (message: string) =>
    Response.json({ message }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  const { r } = data;
  try {
    const a = await fresh(async (read) => {
      await read("eth_getBlockByNumber", ["latest", false]);
      for (const [i, x] of r.tx.entries()) {
        const v = await read("eth_getTransactionReceipt", [x.transactionHash]);
        insist(
          v.blockHash === x.blockHash &&
            Number(v.blockNumber) === x.blockNumber &&
            v.status === "0x1" &&
            v.transactionHash === x.transactionHash &&
            (v.to || v.contractAddress).toLowerCase() === r.contract &&
            String(BigInt(v.gasUsed) * BigInt(v.effectiveGasPrice)) === x.gasWei,
          "receipt " + (i + 1),
        );
        if (i === 4) {
          const e = v.logs.at(-1);
          insist(
            e?.address === r.contract && e.data === r.event.data && e.topics[0] === r.event.topics[0],
            "Filled event",
          );
          const tx = await read("eth_getTransactionByHash", [x.transactionHash]);
          insist(
            tx.blockHash === x.blockHash &&
              new Interface(["function finish(bytes,bytes)"]).decodeFunctionData("finish", tx.input)[1] ===
                r.proof,
            "proof bytes",
          );
        }
      }
    });
    return reply(
      "Fresh read · " +
        a.source +
        " · " +
        new Date(a.at).toUTCString() +
        " · Chain 97, all five receipts, gas, Filled event and proof bytes match. Signatures were checked by the historical contract." +
        (a.failed.length ? " Fallback after " + a.failed.join(", ") + "." : ""),
    );
  } catch (e) {
    return reply(
      e instanceof Conflict
        ? e.message
        : "Fresh check unavailable. " + (e as Error).message + " Showing only the recorded evidence.",
    );
  }
}
