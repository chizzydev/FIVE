import { budget } from "../budget";
import { inspect, replay } from "../../../openfour/read";
import { Conflict } from "../../../live/rpc";
export const dynamic = "force-dynamic";
const limited = budget(18, 3);
export async function GET(req: Request) {
  if (req.url.length > 512)
    return Response.json(
      { error: "Invalid request." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  return limited(() => handle(req));
}
async function handle(req: Request) {
  const query = new URL(req.url).search;
  const send = (a: unknown, status = 200) =>
    Response.json(a, { status, headers: { "Cache-Control": "no-store" } });
  try {
    if (/^\?index=\d{1,6}$/.test(query)) return send(await inspect(Number(query.slice(7))));
    if (/^\?case=[01256]&at=(pin|head)$/.test(query))
      return send(await replay(Number(query[6]), query.endsWith("pin")));
    return send({ error: "Use a factory index or fixed replay case." }, 400);
  } catch (e) {
    return send(
      {
        error:
          e instanceof Conflict || (e instanceof Error && e.message.startsWith("No complete"))
            ? e.message
            : "Read interrupted. Retry online.",
      },
      e instanceof Conflict ? 409 : 503,
    );
  }
}
