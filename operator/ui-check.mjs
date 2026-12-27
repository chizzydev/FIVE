import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
const base = process.env.FIVE_URL || "http://127.0.0.1:3515";
const entries = JSON.parse(readFileSync("live/evidence.json"));
const wallets = entries[0].state.users;
const browser = await chromium.launch({ channel: process.env.FIVE_BROWSER || "chromium" });
const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(40000);
const failures = [];
p.on("pageerror", (e) => failures.push(e.name));
await p.addInitScript((a) => {
  window.chain = "0x1";
  window.ethereum = {
    request: async ({ method, params }) => {
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [a.toLowerCase()];
      if (method === "eth_chainId") return window.chain;
      if (method === "eth_estimateGas") return "0x2dc6c0";
      if (method === "eth_gasPrice") return "0x5f5e100";
      if (method === "eth_getBalance") return "0x16345785d8a0000";
      if (method === "eth_sendTransaction") {
        if (params[0].from !== a.toLowerCase() || params[0].chainId !== "0x61")
          throw Error("sender mismatch");
        throw Object.assign(Error("rejected"), { code: window.denied ? 4100 : 4001 });
      }
      throw Error("unavailable");
    },
  };
}, wallets[0]);
const go = async (path) => {
  await p.goto(base + path);
  await p.locator(".liveStatus").filter({ hasText: "block" }).waitFor();
};
const shot = async (name) => {
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, name + width);
    await p.screenshot({ path: "shots/live-" + name + width + ".png", fullPage: true });
  }
};
try {
  await go("/live");
  await shot("create");
  const connect = () => p.getByRole("button", { name: "Connect wallet" }).click();
  await connect();
  await p.getByText(/Switch your wallet/).waitFor();
  await p.evaluate(() => (window.chain = "0x61"));
  await connect();
  assert.equal(await p.getByRole("button", { name: /Separate roles/ }).getAttribute("aria-pressed"), "true");
  await p.getByRole("button", { name: /Creator buys/ }).click();
  await p.getByLabel("Seat 2 · public address").fill(wallets[1]);
  await p.getByLabel("Seat 3 · public address").fill(wallets[2]);
  await p.getByRole("button", { name: "Deploy on testnet" }).click();
  await p.getByText(/Wallet rejected/).waitFor();
  await shot("reject");
  await p.evaluate(() => (window.denied = true));
  await p.getByRole("button", { name: "Deploy on testnet" }).click();
  await p.getByText(/Wallet permission denied/).waitFor();
  console.log("PASS wallet address format and permission denial");
  console.log("PASS wrong-chain, rejected signing prompt");
  await go("/live/" + entries[0].deploy);
  await p.getByRole("button", { name: "Verify on chain" }).click();
  await p.getByText(/KMS signature check passed/).waitFor();
  await shot("result");
  await p.evaluate((h) => localStorage.setItem("five-pending97-" + h.deploy, h.actions[0].hash), entries[0]);
  await p.reload();
  await p.getByText(/Confirmed on chain 97/).waitFor();
  console.log("PASS pending receipt restored on reload");
  await go("/live/" + entries[2].deploy);
  await shot("nofill");
  await p.goto(base + "/verify");
  for (let i = 0; i < 3; i++) {
    await p.getByRole("button", { name: "Check testnet receipt" }).click();
    await p.getByText(/Fresh read/).waitFor();
    console.log((await p.locator("[role=status]").first().innerText()).slice(0, 92));
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
