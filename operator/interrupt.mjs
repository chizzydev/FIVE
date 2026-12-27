import { chromium } from "playwright";
import assert from "node:assert/strict";
import entries from "../live/evidence.json" with { type: "json" };
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const profile = mkdtempSync(join(tmpdir(), "five-restart-"));
const launch = () =>
  chromium.launchPersistentContext(profile, { channel: process.env.FIVE_BROWSER || "chromium", headless: true, serviceWorkers: "block" });
let c = await launch();
const base = process.env.FIVE_URL || "http://127.0.0.1:3515";
const entry = entries[0],
  hash = entry.deploy,
  url = base + "/live/" + hash,
  account = entry.state.users[1];
const secret = "0.002132456789123456";
try {
  const p = await c.newPage(),
    requests = [];
  p.on("request", (r) => requests.push(r.url() + (r.postData() || "")));
  await p.addInitScript((a) => {
    const events = {};
    window.ethereum = {
      on: (n, f) => {
        events[n] = f;
      },
      request: async ({ method }) => {
        if (method === "eth_chainId") return "0x61";
        if (method === "eth_accounts" || method === "eth_requestAccounts") return [a];
        if (method === "eth_getBalance") return "0x10000000000000000";
        throw Error("Unexpected request");
      },
    };
    window.switchUser = () => events.accountsChanged();
  }, account);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const s = {
    ...entry.state,
    phase: 0,
    joined: [false, false, false],
    count: 0,
    time: entry.state.close - 60,
    block: 1,
  };
  await p.route("**/api/live?deploy=*", (route) =>
    route.fulfill({ json: { value: s, source: "fault fixture" } }),
  );
  await p.route("**/proof.js", async (route) => {
    await new Promise((ok) => setTimeout(ok, 1600));
    await route.abort();
  });
  await p.goto(url);
  await click("Connect wallet");
  const limit = p.getByLabel("Private limit");
  await limit.fill(secret);
  await p.evaluate(() => window.switchUser());
  await p.getByText(/Wallet changed/).waitFor();
  await click("Connect wallet");
  assert.equal(await limit.inputValue(), "");
  await limit.fill(secret);
  await click("Review privately");
  await click("Encrypt & commit");
  await p.getByText(/Encrypting both|Loading Zama|Preparing secure/).waitFor();
  await p.getByText(/Could not load/).waitFor();
  await limit.fill(secret);
  await click("Review privately");
  await click("Encrypt & commit");
  await click("Cancel proof");
  await p.getByText(/Proof cancelled/).waitFor();
  console.log("PASS proof cancellation before approval");
  assert.equal(await limit.inputValue(), "");
  assert(!requests.join("").includes(secret));
  assert(!(await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).includes(secret));
  console.log("PASS switch reset, delayed worker failure, no budget in requests or web storage");
  s.phase = 1;
  s.joined = [true, true, true];
  s.count = 3;
  await p.unroute("**/proof.js");
  await p.route("**/proof.js", (r) =>
    r.fulfill({
      headers: { "cross-origin-embedder-policy": "require-corp", "content-type": "text/javascript" },
      body: 'self.onmessage=()=>setTimeout(()=>postMessage({error:"Zama proof unavailable. Retry."}),2000)',
    }),
  );
  await click("Refresh");
  await click("Verify & settle");
  await p.getByText(/Retrieving signed|Loading Zama|Preparing secure|SDK loaded/).waitFor();
  await p.waitForTimeout(3000);
  console.log(await p.locator(".notice").allInnerTexts());
  await p.getByText(/Zama proof unavailable/).waitFor();
  s.time = s.deadline;
  await click("Refresh");
  await p.getByRole("button", { name: "Unlock refunds" }).waitFor();
  const key = "five-pending97-" + hash,
    claim = entry.rows.find((x) => x.action === "claim" && x.i === 1).hash;
  await p.evaluate(([k, h]) => localStorage.setItem(k, h), [key, claim]);
  await c.close();
  c = await launch();
  const q = await c.newPage();
  await q.route("**/api/live*", (r) => r.abort());
  await q.goto(url);
  await q.getByRole("button", { name: "Check transaction" }).waitFor();
  assert.equal(await q.evaluate((k) => localStorage.getItem(k), key), claim);
  await q.unroute("**/api/live*");
  await q.reload();
  await q.getByText(/Confirmed on chain 97/).waitFor();
  await q.getByText(/No open claims/).waitFor();
  assert.equal(await q.evaluate((k) => localStorage.getItem(k), key), null);
  console.log(
    "PASS delayed relayer error, expiry access, persistent browser restart, RPC interruption, real claim receipt recovery",
  );
} finally {
  await c.close();
}
