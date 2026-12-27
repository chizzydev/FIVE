import { chromium } from "playwright";
import assert from "node:assert/strict";
import v2 from "../live/v2.json" with { type: "json" };
const b = await chromium.launch({ channel: process.env.FIVE_BROWSER || "chromium" });
const base = process.env.FIVE_URL || "http://127.0.0.1:3515";
const p = await b.newPage({ viewport: { width: 360, height: 800 } });
p.setDefaultTimeout(45000);
try {
  const requests = [];
  p.on("request", (r) => {
    if (r.url().includes("/api/openfour?")) requests.push(r.url());
  });
  const go = async (path) => p.goto(base + path);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const ok = await go("/openfour/134");
  assert.equal(ok.headers()["cross-origin-embedder-policy"], "require-corp");
  assert.equal(ok.headers()["x-frame-options"], "DENY");
  await p.getByText("One set today").waitFor();
  await p.waitForTimeout(1400);
  assert.equal(requests.length, 1);
  assert.equal(await p.evaluate(() => crossOriginIsolated && innerWidth === document.body.scrollWidth), true);
  await p.route("**/api/openfour*", (r) => r.abort());
  await p.getByRole("button", { name: /Refresh project/ }).click();
  await p.getByText(/Project unavailable/).waitFor();
  assert.equal(await p.getByText("One set today").count(), 0);
  await go("/openfour/abc");
  await p.getByText(/Invalid project link/).waitFor();
  assert.equal(requests.length, 2);
  await p.unroute("**/api/openfour*");
  await go("/openfour/134");
  await p.getByRole("link", { name: /Compare a fresh/ }).click();
  await p.getByText(/based on #134/).waitFor();
  await btn("Broad participation").click();
  await btn("Use these terms").click();
  await p.getByText(/Model favors/).waitFor();
  await p.getByRole("link", { name: /Inspect source/ }).click();
  await p.getByText("One set today").waitFor();
  assert.equal(await p.getByLabel("Factory index").inputValue(), "134");
  console.log("PASS automatic single read, invalid URL, failed refresh, reference through handoff");
  const s = v2[0].state;
  const recovery = await b.newPage({ viewport: { width: 360, height: 800 } });
  await recovery.addInitScript((user) => {
    window.ethereum = { request: async ({ method }) => (method === "eth_chainId" ? "0x61" : [user]) };
  }, s.users[0]);
  await recovery.route("**/api/live?deploy=*", (r) =>
    r.fulfill({
      json: {
        source: "UI fixture",
        value: { ...s, due: [s.depositWei, "0", "0", "0"], claimed: ["0", ...s.claimed.slice(1)] },
      },
    }),
  );
  await recovery.goto(base + "/live/" + v2[0].deploy);
  for (let n = 0; n < 2; n++) {
    await recovery.getByRole("button", { name: "Connect to claim" }).click();
    await recovery.getByRole("button", { name: "Claim 0.00303 tBNB" }).waitFor();
    if (!n) await recovery.reload();
  }
  await recovery.close();
  console.log("PASS reconnect-to-claim after page reload (UI fixture)");
  await p.addInitScript((s) => {
    window.calls = [];
    const fake = (name) => ({
      request: async ({ method }) => {
        window.calls.push([name, method]);
        if (method === "eth_chainId") return "0x61";
        if (method === "eth_accounts" || method === "eth_requestAccounts") return [s.creator];
        if (method === "eth_estimateGas") return "0x210000";
        if (method === "eth_getBalance") return "0x1000000000000000";
        if (method === "eth_gasPrice") return "0x10000";
        if (method === "wallet_getPermissions")
          return [{ caveats: [{ type: "restrictReturnedAccounts", value: [s.users[0]] }] }];
        throw Error("unexpected wallet call");
      },
    });
    window.ethereum = fake("legacy");
    window.addEventListener("eip6963:requestProvider", () => {
      for (const name of ["Alpha", "Beta"])
        window.dispatchEvent(
          new CustomEvent("eip6963:announceProvider", { detail: { provider: fake(name), info: { name } } }),
        );
    });
  }, s);
  await go("/live");
  await p.getByLabel("Wallet provider").selectOption({ label: "Beta" });
  await btn("Connect wallet").click();
  await p.locator(".liveStatus").filter({ hasText: "block" }).waitFor();
  assert.equal(await btn("Separate roles · v2").getAttribute("aria-pressed"), "true");
  const to = p.getByLabel("Proceeds recipient");
  await to.fill(s.creator);
  for (const [i, user] of s.users.entries())
    await p.getByLabel("Seat " + (i + 1) + " · public address").fill(user);
  await btn("Deploy on testnet").click();
  await p.getByText(/All five roles/).waitFor();
  await to.fill(s.recipient);
  await btn("Deploy on testnet").click();
  await p.getByText(/Wallet permission denied/).waitFor();
  const calls = await p.evaluate(() => window.calls);
  assert(calls.every(([name, m]) => name === "Beta" && m !== "eth_sendTransaction"));
  assert(calls.some(([, m]) => m === "wallet_getPermissions"));
  console.log(
    "PASS separate roles default, overlap rejection, pinned provider, revoked permission before signing",
  );
} finally {
  await b.close();
}
