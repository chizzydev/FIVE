import { chromium } from "playwright";
import assert from "node:assert/strict";
import retail from "../live/retail.json" with { type: "json" };
const base = process.env.FIVE_URL || "http://127.0.0.1:3515";
const browser = await chromium.launch({ channel: process.env.FIVE_BROWSER || "chromium" });
try {
  const p = await browser.newPage({ serviceWorkers: "block" });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.name));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 100));
  });
  for (const path of ["/", "/trust", "/live/" + retail.deploy, "/openfour/134"]) {
    const r = await p.goto(base + path);
    assert.equal(r.status(), 200);
    await p.reload();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(500);
    assert(await p.evaluate(() => crossOriginIsolated));
    assert.equal(await p.evaluate(() => Boolean(window.ethereum)), false);
    if (path === "/trust") await p.getByText(/11 funded rounds.*85 receipts/i).waitFor();
    if (path.startsWith("/live/")) await p.getByText(/No open claims/).waitFor();
    if (path.startsWith("/openfour/")) await p.getByText("One set today").waitFor();
    console.log("PASS direct and reload", path);
  }
  const result = await p.evaluate(
    ({ users, address }) =>
      new Promise((resolve, reject) => {
        const w = new Worker("/proof.js", { type: "module" }),
          start = performance.now();
        const timer = setTimeout(() => {
          w.terminate();
          reject(Error("proof timeout"));
        }, 360000);
        w.onerror = () => reject(Error("worker failed"));
        w.onmessage = ({ data }) => {
          if (data.stage) return;
          clearTimeout(timer);
          w.terminate();
          resolve([
            data.inputs?.length,
            data.proof?.length,
            Math.round(performance.now() - start),
            data.error,
          ]);
        };
        w.postMessage({ account: users[0], contract: address, caps: [2, 3], progress: true });
      }),
    retail.state,
  );
  console.log("Proof fixture • inputs, hex length, elapsed ms, error", result);
  assert.equal(result[0], 2);
  assert(result[1] > 2);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
