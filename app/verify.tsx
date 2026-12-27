import { useState } from "react";
import { rounds } from "../live/records";
import { Delivery } from "./openfour";
import data from "../data.json";
const { r, delivery } = data;
import { fmt, hash } from "../domain";
import { Clip, download, short } from "./common";
import { Mark } from "./art";
const manifest = { ...r, termsDigest: hash(r.terms) };
export default function Verify() {
  const [msg, M] = useState(""),
    [invalid, I] = useState(false),
    [mode, D] = useState(-1),
    [file, F] = useState("");
  const d = delivery[mode];
  return (
    <section className="wrap section receipt">
      <a className="line" href="/trust">
        <b>Where did the money go? Explore {rounds.length} funded rounds →</b>
      </a>
      <a className="line" href="#delivery">
        Run an OpenFour delivery check →
      </a>
      <a className="line" href="/live">
        Live testnet · Inspect funded FIVE rounds ↗
      </a>
      <small>Recorded testnet / R4 · BSC 97 · 26 Dec 2026</small>
      <h2>
        Offer B filled. <em>45 pieces.</em>
      </h2>
      <div className="workspace">
        <div>
          <Mark />
          <h3 className="big">0.00549945 tBNB</h3>
          <p>Paid to the mock sale. All refunds returned in settlement. Nothing to claim.</p>
          <div className="line">
            Three deposits <b>0.00916575 tBNB</b>
          </div>
          <div className="line">
            9 sets × 0.00061105 <b>0.00549945 tBNB</b>
          </div>
          <div className="line">
            Returned <b>0.00366630 tBNB</b>
          </div>
          <div className="line">
            Contract balance <b>0 tBNB</b>
          </div>
          {r.fills.map((n, i) => (
            <details key={i}>
              <summary>
                Wallet {i + 1} · {5 * n} mock pieces · {fmt(BigInt(r.returnedWei[i]))} tBNB returned
              </summary>
              <code>{r.terms.wallets[i]}</code>
              <div className="line">
                Deposit <b>0.00305525 tBNB</b>
              </div>
              <div className="line">
                Cost <b>{fmt(BigInt(r.terms.priceWei) * BigInt(n))} tBNB</b>
              </div>
              <div className="line">
                Join gas · separate <b>{fmt(BigInt(r.tx[i + 1].gasWei))} tBNB</b>
              </div>
              {!i && (
                <p>
                  Also seller and finalizer. Remove sale income and add 0.000109403 tBNB finish gas to isolate
                  the refund.
                </p>
              )}
            </details>
          ))}
        </div>
        <aside>
          <small>Disclosed experiment · R4</small>
          <h3>Why didn’t A win?</h3>
          <p>A needed eight sets and had priority. Wallet 3 submitted 99, above the five-set limit.</p>
          <button type="button" onClick={() => I(!invalid)}>
            {invalid ? "Reset walkthrough" : "Apply the five-set rule"}
          </button>
          {invalid && (
            <p>
              4 + 3 + 0 = 7. Invalid choices count as zero. B reached nine with 3 + 4 + 2. Capping 99 at five
              would wrongly select A.
            </p>
          )}
          <p className="sub">
            One operator controlled all three wallets. Synthetic limits were disclosed separately. This
            earlier fixed-price experiment differs from practice.
          </p>
        </aside>
      </div>
      <details>
        <summary>Signed result & transactions · Block 150761693</summary>
        <p>
          R4 checked the signed output on chain. Compare the final Filled event with option 2 and fills 3, 4,
          2. The recorded audit also checked deployment bytecode, credits and gas-adjusted balances.
        </p>
        <code>{r.contract}</code>
        {r.tx.map((x, i) => (
          <a
            className="line"
            key={i}
            target="_blank"
            rel="noreferrer"
            href={"https://testnet.bscscan.com/tx/" + x.transactionHash}
          >
            {["Deploy", "Join 1", "Join 2", "Join 3", "Finish"][i]} · {x.blockNumber}
            <b>{short(x.transactionHash)} ↗</b>
          </a>
        ))}
        <code>{r.tx[4].blockHash}</code>
      </details>
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={msg === "Checking…"}
          onClick={async () => {
            M("Checking…");
            try {
              M((await (await fetch("/api/check", { cache: "no-store" })).json()).message);
            } catch {
              M("Offline. Showing the archive only.");
            }
          }}
        >
          Check testnet receipt
        </button>
        <button type="button" onClick={() => download(manifest, "five-r4")}>
          Download evidence
        </button>
        <button type="button" onClick={() => print()}>
          Print
        </button>
      </div>
      <p role="status">{msg}</p>
      <details>
        <summary>Check an exported JSON file locally</summary>
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            try {
              const a = JSON.parse(await (e.target.files?.[0]?.text() || ""));
              const k = Object.keys({ ...manifest, ...a }).find(
                (k) => JSON.stringify(a[k]) !== JSON.stringify(manifest[k as keyof typeof manifest]),
              );
              F(k ? "Mismatch in " + k : "Matches the recorded export. No network check performed.");
            } catch {
              F("Unreadable JSON");
            }
          }}
        />
        <p>{file}</p>
      </details>
      <Delivery />
      <div className="lab">
        <small>Read-only OpenFour simulation · R5</small>
        <h2>Could all 45 arrive?</h2>
        <p>
          TapeLink #134 · BSC block 141635716 · Archived 26 Dec 2026. Temporary accounts with 0.00916575 BNB
          of simulated deposits and injected allocation. No bridge or real purchase.
        </p>
        {mode < 0 ? (
          <button type="button" className="primary" onClick={() => D(0)}>
            Simulate OpenFour delivery · archived playback
          </button>
        ) : (
          <>
            <div className="actions">
              <button type="button" aria-pressed={!mode} onClick={() => D(0)}>
                All delivered
              </button>
              <button type="button" aria-pressed={!!mode} onClick={() => D(1)}>
                Last order one wei short
              </button>
            </div>
            <h3>
              {d.sold} simulated pieces · {d.ok ? "all owners checked" : "slippage rolled back every order"}
            </h3>
            {d.held.map((v, i) => (
              <details key={i}>
                <summary>
                  Account {i + 1} · {v} pieces · {fmt(BigInt(d.refunds[i]))} BNB back
                </summary>
                <Clip value={d.account[i]} label={d.account[i]} />
                <p>{d.ids.slice([0, 15, 35][i], [15, 35, 45][i]).join(", ") || "No IDs"}</p>
              </details>
            ))}
            <p>Simulated accounts own the IDs in this replay. No participant received real NFTs.</p>
            <button
              type="button"
              onClick={() =>
                download(
                  { modeLabel: "Read-only OpenFour simulation", fixture: 134, block: 141635716, ...d },
                  "five-r5",
                )
              }
            >
              Export simulation
            </button>
          </>
        )}
      </div>
    </section>
  );
}
