import { budget } from "../budget";
import { rounds as entries } from "../../../live/records";
import { verifyProof, type Entry } from "../../../live/verify";
import { Conflict, fresh } from "../../../live/rpc";
export const dynamic = "force-dynamic";
const limited = budget(24, 4);
export async function GET(req: Request) {
  if (req.url.length > 512)
    return Response.json(
      { error: "Invalid request." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  return limited(() => handle(req));
}
async function handle(req: Request) {
  const hash = new URL(req.url).searchParams.get("deploy");
  const entry = (entries as Entry[]).find((v) => v.deploy === hash);
  const send = (payload: unknown) => Response.json(payload, { headers: { "Cache-Control": "no-store" } });
  if (!entry || new URL(req.url).searchParams.size !== 1)
    return send({ error: "No indexed evidence for this deployment." });
  try {
    return send(await fresh((read) => verifyProof(read, entry)));
  } catch (e) {
    return send({
      error:
        e instanceof Conflict
          ? e.message
          : "Live verification incomplete. The evidence below is an archived record only.",
    });
  }
}
