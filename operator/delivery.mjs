import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import entries from "../live/evidence.json" with { type: "json" };
const base = process.env.FIVE_URL || "http://127.0.0.1:3515";
const b = await chromium.launch({ channel: process.env.FIVE_BROWSER || "chromium" });
const p = await b.newPage({ serviceWorkers: "block" }),
  errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(75000);
mkdirSync("shots", { recursive: true });
const shot = async (n) => {
  for (const width of [1440, 360, 768, 1024]) {
    await p.setViewportSize({ width, height: 820 });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(120);
    await p.screenshot({ path: "shots/" + n + width + ".png", fullPage: true });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width, n + width);
  }
};
const click = async (name) => p.getByRole("button", { name }).first().click();
try {
  await p.goto(base + "/openfour");
  await click("Inspect project");
  await p.getByText("One set today").waitFor();
  const [u, v] = entries[0].state.users;
  await p.getByLabel("New creator").fill(u);
  await p.getByLabel("Proposed proceeds").fill(v);
  const [file] = await Promise.all([p.waitForEvent("download"), click("Save creator brief")]);
  const plan = JSON.parse(readFileSync(await file.path()));
  assert.equal(plan.executable, false);
  assert.equal(plan.launchAddress, null);
  assert.equal(plan.sets, 20000);
  console.log("PASS imported, exported", plan.reference.block);
  await shot("import");
  await p.route("**/api/openfour*", (r) => r.abort());
  await click("Refresh project");
  await p.getByText(/Project unavailable|Failed to fetch/).waitFor();
  assert.equal(await p.getByText("One set today").count(), 0);
  await p.unroute("**/api/openfour*");
  await p.goto(base + "/trust");
  await click(/extra set/);
  await click("Verify on chain");
  await p.getByText(/receipts matched/).waitFor();
  await shot("trust");
  await p.route("**/api/audit*", (r) => r.abort());
  await click("Verify on chain");
  await p.getByText(/verification unavailable/).waitFor();
  assert.equal(await p.getByText(/receipts matched/).count(), 0);
  console.log("PASS archive separation, refresh failure");
  await p.goto(base + "/verify#delivery");
  await click("Run contract simulation");
  await p.getByText(/45 ownerOf/).waitFor();
  await shot("delivery");
  await click("Short final order");
  await click("Run contract simulation");
  await p.getByText(/zero inventory/).waitFor();
  console.log("PASS live R5 success and rollback");
  await p.goto(base + "/live");
  await click("Separate roles");
  await p.getByLabel("Proceeds recipient").waitFor();
  await shot("separate");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
