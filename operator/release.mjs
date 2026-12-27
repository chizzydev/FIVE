import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import roundsRaw from "../live/v2.json" with { type: "json" };
const rounds = roundsRaw.sort((a, b) => a.state.deploymentBlock - b.state.deploymentBlock);
const base = process.env.FIVE_URL || "http://127.0.0.1:3515";
const b = await chromium.launch({ channel: process.env.FIVE_BROWSER || "chromium" });
const p = await b.newPage({ serviceWorkers: "block" }),
  errors = [];
p.setDefaultTimeout(65000);
p.on("pageerror", (e) => errors.push(e.name));
mkdirSync("shots", { recursive: true });
const shot = async (n) => {
  for (const width of [1440, 390, 360, 768, 1280, 1920]) {
    await p.setViewportSize({ width, height: width === 1280 ? 720 : 850 });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(140);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await p.screenshot({ path: "shots/rc-" + n + width + ".png", fullPage: true });
    assert.equal(overflow, 0, n + width);
  }
};
const go = async (path) => {
  await p.goto(base + path);
  await p.waitForTimeout(450);
};
const click = async (name) => p.getByRole("button", { name }).first().click();
try {
  await go("/");
  await shot("home");
  await click(/Assemble layers/);
  await p.getByText("Five pieces make one miner after graduation.", { exact: true }).waitFor();
  await p.getByRole("link", { name: "Follow the funds" }).click();
  await p
    .getByText(/How did the MetaMask buyer fare/)
    .last()
    .waitFor();
  await shot("evidence");
  await click("Verify on chain");
  await p.getByText(/9 receipts matched/).waitFor();
  await click(/Can everyone/);
  await p.getByText(/recipient received zero/).waitFor();
  await click("Verify on chain");
  await p.getByText(/8 receipts matched/).waitFor();
  console.log("PASS retail and no-fill evidence, 17 receipts");
  for (const x of rounds.slice(0, 2)) {
    await go("/live/" + x.deploy);
    await p.getByText("No open claims", { exact: false }).waitFor();
    await shot(x.state.winner ? "won" : "refunded");
  }
  await go("/openfour/146");
  await p.getByText("One set today").waitFor();
  await p.getByRole("link", { name: /Compare a fresh/ }).click();
  await p.getByText(/based on #146/).waitFor();
  await p.getByText(/At the sample price/).waitFor();
  await click("Broad participation");
  await click("Use these terms");
  await p.getByText(/Model favors/).waitFor();
  await shot("bridge");
  console.log("PASS reference, comparison, scaled handoff");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await go("/");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Toggle navigation");
  await p.getByRole("link", { name: "Evidence", exact: true }).waitFor();
  await p.keyboard.press("Escape");
  await p.waitForTimeout(150);
  assert.equal(await p.locator(".menu").getAttribute("aria-expanded"), "false");
  assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "auto");
  assert.deepEqual(errors, []);
  console.log("PASS keyboard menu, reduced motion, responsive routes");
} finally {
  await b.close();
}
