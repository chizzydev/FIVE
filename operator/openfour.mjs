import { inspect, replay } from "../openfour/read.ts";
import assert from "node:assert/strict";
import data from "../data.json" with { type: "json" };
for (const i of [46, 146, 134]) {
  const a = await inspect(i),
    t = a.result;
  console.log(
    i,
    t.name,
    a.source,
    a.block,
    t.pieces,
    t.remaining,
    t.targetWei,
    t.quote,
    t.active,
    t.createEnabled,
  );
  assert(t.quote);
}
for (const historical of [true, false])
  for (const mode of [0, 1, 2, 5, 6]) {
    const a = await replay(mode, historical),
      r = a.result;
    if (historical && mode === 0)
      assert.deepEqual(
        r.seats.flatMap((x) => x.ids),
        data.delivery[0].ids,
      );
    console.log(
      mode,
      a.source,
      a.block,
      r.sold,
      r.gas,
      r.reason.slice(0, 10),
      r.seats.map((s) => s.refundWei),
    );
  }
