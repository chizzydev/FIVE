import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import data from "./data.json" with { type: "json" };
const b = await chromium.launch({ channel: process.env.FIVE_BROWSER || "chromium" }),
  base = process.env.FIVE_URL || "http://127.0.0.1:3515";
const ctx = await b.newContext(),
  p = await ctx.newPage(),
  errors = [],
  requests = [];
p.setDefaultTimeout(9000);
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (r) => requests.push(r.url() + (r.postData() || "")));
fs.mkdirSync("shots", { recursive: true });
const go = async (s) => {
    await p.goto(base + s);
    await p.waitForTimeout(350);
  },
  click = async (s) => p.getByText(s, { exact: true }).first().click(),
  see = async (s) => p.getByText(s, { exact: false }).first().waitFor(),
  role = p.getByLabel("Practice perspective"),
  budget = p.getByLabel("Private budget");
const sizes = [
  [390, 844],
  [360, 800],
  [768, 1024],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
];
const resize = async ([width, height]) => {
  await p.setViewportSize({ width, height });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(100);
};
async function shot(name, multi = true) {
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  for (const s of multi ? sizes : [sizes[0], sizes[4]]) {
    await resize(s);
    const diff = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(diff, 0, name + " " + s);
    await p.screenshot({
      path: "shots/" + name + s[0] + ".png",
      fullPage: !["home"].includes(name),
      animations: "disabled",
    });
  }
  await resize(sizes[0]);
}
async function create() {
  await go("/new");
  await click("Compare offers");
  await click("Review invitation");
  await click("Publish practice round");
  await click("Open invitation");
  await budget.waitFor();
}
async function send(i, v) {
  await role.selectOption(String(i));
  await budget.fill(v);
  await click("Review privately");
  await click("Review deposit");
  await click("Encrypt my choices");
  await see(i === 2 ? "All three commitments recorded" : "Your commitment is recorded");
}
try {
  await p.addInitScript(() => {
    window.metrics = { lcp: 0, cls: 0 };
    for (const type of ["largest-contentful-paint", "layout-shift"])
      new PerformanceObserver((l) => {
        for (const e of l.getEntries())
          if (type === "layout-shift") {
            if (!e.hadRecentInput) window.metrics.cls += e.value;
          } else window.metrics.lcp = e.startTime;
      }).observe({ type, buffered: true });
  });
  await resize(sizes[0]);
  await go("/");
  await p.waitForTimeout(850);
  console.log(
    "Edge mobile viewport",
    b.version(),
    await p.evaluate(() => [crossOriginIsolated, window.metrics]),
  );
  await shot("home");
  await p.keyboard.press("Tab");
  assert.equal(await p.evaluate(() => document.activeElement.innerText), "Skip to content");
  await go("/compare");
  await see("800 sets short");
  await shot("compare");
  await click("Broad participation");
  await see("100,000 pieces");
  await p.getByText("Why?", { exact: true }).last().click();
  await see("OpenFour #134");
  await click("Custom split");
  await p.getByLabel("First group · wallets").fill("0");
  await see("Enter 1 to");
  await click("Equal budgets");
  await click("Use these terms");
  await see("Planning terms");
  await click("Start reduced template");
  await see("Define the round");
  await shot("create", false);
  await create();
  const invite = p.url();
  await budget.fill("0.00202");
  await shot("invite");
  await click("Review privately");
  await shot("review");
  await click("Review deposit");
  await click("Reject request");
  await see("Wallet rejected");
  await shot("rejection", false);
  assert.equal(await budget.inputValue(), "");
  await send(0, "0.002020000000071");
  await p.reload();
  await see("Your commitment is recorded");
  await role.selectOption("3");
  await see("Collecting commitments");
  assert(!(await p.locator("body").innerText()).includes("0.002020000000071"));
  await send(1, "0.00202");
  await send(2, "0.00202");
  await shot("pending");
  await p.waitForTimeout(2200);
  await click("Check result");
  await see("Offer A filled");
  await shot("recovery");
  await click("Claim 0.00101 tBNB");
  await see("0.00101 tBNB claimed");
  await p.reload();
  await see("Offer A filled");
  assert(!requests.join("").includes("0.002020000000071"));
  assert(!(await p.evaluate(() => JSON.stringify(localStorage))).includes("0.002020000000071"));
  await go("/mine");
  await shot("mine", false);
  await p.goto(invite.replace(/practice\/0x./, "practice/0xZ"));
  await see("Invite unavailable");
  for (const [i, c] of data.vectors.proposed.cases.entries()) {
    if (!i) continue;
    await create();
    for (const [j, x] of c.limits.entries()) await send(j, String(x / 1e6));
    await p.waitForTimeout(2150);
    await click("Check result");
    await see(i === 2 ? "Neither size filled" : "Offer B filled");
    if (i === 2) await shot("nofill");
    console.log("settled case", i);
  }
  await create();
  await send(0, "0.001");
  await p.clock.setFixedTime(new Date(Date.now() + 26 * 3600000));
  await p.reload();
  await click("Unlock full refunds");
  await see("Round expired");
  await click("Claim 0.00303 tBNB");
  await see("0.00303 tBNB claimed");
  await go("/privacy");
  await click("At settlement");
  await shot("privacy", false);
  await go("/verify");
  await click("Apply the five-set rule");
  await see("Invalid choices");
  await shot("receipt");
  await click("Simulate OpenFour delivery · archived playback");
  await see("45 simulated pieces");
  await click("Last order one wei short");
  await see("0 simulated pieces");
  await shot("rollback", false);
  await click("Check an exported JSON file locally");
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "test.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ ...data.r, fills: [0, 0, 0] })),
    });
  await see("Mismatch in fills");
  await ctx.setOffline(true);
  await p.reload();
  await see("Offer B filled");
  await click("Check testnet receipt");
  await see("Offline.");
  await ctx.setOffline(false);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await go("/");
  await see("Five pieces make one miner after graduation.");
  assert.deepEqual(errors, []);
  console.log("PASS journeys, disclosures, archive, offline, six dimensions");
} catch (e) {
  console.log(errors, (await p.locator("body").innerText()).slice(0, 1100));
  throw e;
} finally {
  await b.close();
}
