import { budget } from "../budget";
import { Conflict, fresh } from "../../../live/rpc";
import { snapshot } from "../../../live/state";
export const dynamic = "force-dynamic";
const limited = budget(90, 8);
export async function GET(req: Request) {
  if (req.url.length > 512)
    return Response.json(
      { error: "Invalid request." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  return limited(() => handle(req));
}
async function handle(req: Request) {
  const q = new URL(req.url).searchParams,
    deploy = q.get("deploy"),
    tx = q.get("tx");
  const reply = (a: unknown) => Response.json(a, { headers: { "Cache-Control": "no-store" } });
  if (
    (deploy && tx) ||
    Array.from(q.keys()).some(
      (k) =>
        !["tx", "deploy", "round"].includes(k) ||
        q.getAll(k).length !== 1 ||
        !/^0x[0-9a-f]{64}$/i.test(q.get(k) || ""),
    ) ||
    (q.has("round") && !tx)
  )
    return reply({ error: "Invalid transaction reference" });
  try {
    if (deploy) return reply(await fresh((read) => snapshot(read, deploy)));
    if (tx)
      return reply(
        await fresh(async (read) => {
          const round = q.get("round");
          if (round && !/^0x[0-9a-f]{64}$/.test(round)) throw new Conflict("Mismatch in round reference.");
          const v = await read("eth_getTransactionReceipt", [tx]);
          const contract = round
            ? (await read("eth_getTransactionReceipt", [round])).contractAddress
            : v.contractAddress;
          const header = await read("eth_getBlockByNumber", [v.blockNumber, false]);
          if (
            v.transactionHash !== tx ||
            header.hash !== v.blockHash ||
            (round && (!contract || contract.toLowerCase() !== v.to?.toLowerCase()))
          )
            throw new Conflict("Mismatch in transaction or canonical block.");

          return {
            contract,
            to: v.to,
            success: v.status === "0x1",
            hash: v.transactionHash,
            block: Number(v.blockNumber),
          };
        }),
      );
    return reply(
      await fresh(async (read) => {
        const block = await read("eth_getBlockByNumber", ["latest", false]);
        return { block: Number(block.number), time: Number(block.timestamp) };
      }),
    );
  } catch (e) {
    return reply({
      error:
        e instanceof Conflict
          ? e.message
          : "Waiting for a complete chain 97 read. Retry without resubmitting.",
    });
  }
}
