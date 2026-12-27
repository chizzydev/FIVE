import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: process.env.FIVE_BROWSER || "chromium" });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } }),
    p = await ctx.newPage();
  const base = process.env.FIVE_URL || "http://127.0.0.1:3515",
    click = async (s) => p.getByText(s, { exact: true }).first().click();
  p.setDefaultTimeout(15000);
  await p.goto(base + "/new");
  await p.getByLabel("Round name").fill("Test round for three private practice wallets");
  await click("Compare offers");
  await click("Review invitation");
  await click("Publish practice round");
  await click("Open invitation");
  const input = p.getByLabel("Private budget");
  await input.fill("0.001111111111111111");
  await p.setViewportSize({ width: 360, height: 430 });
  await input.focus();
  assert(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await p.getByLabel("Practice perspective").selectOption("1");
  assert.equal(await input.inputValue(), "");
  const other = await ctx.newPage();
  await other.goto(p.url());
  await p.getByLabel("Practice perspective").selectOption("0");
  await Promise.all(
    [p, other].map(async (tab) => {
      await tab.getByLabel("Private budget").fill("0.00202");
      for (const text of ["Review privately", "Review deposit"])
        await tab.getByText(text, { exact: true }).click();
    }),
  );
  await Promise.all([p, other].map((tab) => tab.getByText("Encrypt my choices", { exact: true }).dispatchEvent("click")));
  await p.getByText("Your commitment is recorded").waitFor();
  await other.reload();
  await other.getByText("Your commitment is recorded").waitFor();
  assert.equal(
    await other.evaluate(
      () =>
        JSON.parse(localStorage.getItem(localStorage.getItem("last-round"))).joined.filter(Boolean).length,
    ),
    1,
  );
  console.log("PASS simultaneous tabs, switch reset, short viewport, long public name");
  const later = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const cdp = await later.context().newCDPSession(later);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 200000,
    uploadThroughput: 75000,
  });
  await later.goto(base + "/verify", { timeout: 45000 });
  await later.getByText("Apply the five-set rule").click();
  await later.getByText("Invalid choices", { exact: false }).waitFor();
  console.log("PASS cold receipt on throttled network");
} finally {
  await browser.close();
}
