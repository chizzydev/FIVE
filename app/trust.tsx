import { useState } from "react";
import { rounds as entries, totals } from "../live/records";
import { Evidence } from "./live";
import { fmt } from "../domain";
import type { State } from "../live/state";
import { short } from "./common";
const questions = [
  [
    "How did the MetaMask buyer fare?",
    "Seat 1 used standard MetaMask. Two restricted test wallets signed for seats 2 and 3. B filled with 3, 4 and 3 sets. The first buyer paid 0.001818 tBNB and withdrew 0.001212 tBNB. Gas was separate.",
  ],
  [
    "Who gets paid when a size fills?",
    "Three buyers backed ten sets of B. Each received three sets, then seat 1 received the last set. The creator bought nothing. A separate recipient claimed 0.00606 tBNB and buyers recovered the rest.",
  ],
  [
    "Can everyone get their money back?",
    "Neither size qualified. All three buyers withdrew their entire deposits. The recipient received zero. The wallets still paid network fees.",
  ],
  [
    "Can I account for every deposit?",
    "Six sets of A filled. Subtract each purchase from the fixed deposit. Seat 1 also withdrew the sale proceeds. The wallet ledger below separates gas.",
  ],
  [
    "Can the larger launch stand alone?",
    "Ten sets of B filled. The first two wallets received three each. The last received four. Allocations and refunds are public and can help others infer demand.",
  ],
  [
    "What if neither size fills?",
    "The signed result chose neither size. Everyone recovered the full deposit. Gas was still spent.",
  ],
  [
    "What if both sizes qualify?",
    "B has priority under these fixed rules. This tie is known from the controlled inputs. The public result alone cannot prove A also qualified.",
  ],
  [
    "Who gets the extra set?",
    "One set per willing seat in each pass. Three equal high requests gave 4, 3 and 3. Seat 1 had the first turn and was also the seller.",
  ],
  [
    "What if someone disappears?",
    "Only one buyer joined. Once enrollment closed anyone could expire the round. The sole deposit was returned.",
  ],
  [
    "What if the proof never arrives?",
    "All three joined. The proof window elapsed without settlement. Anyone could unlock refunds. Public output handles may still reveal the result.",
  ],
  [
    "Can someone exaggerate demand?",
    "A test client encrypted 99 for both offers. Out-of-range caps counted as zero and neither size filled. A valid high request is still a binding purchase if filled.",
  ],
];
export default function Trust({ initial }: { initial?: string }) {
  const [i, I] = useState(initial === "no-fill" ? 2 : 0),
    e = entries[i],
    s = e.state;
  return (
    <section className="wrap section compact studio">
      <small>
        {entries.length} funded rounds / {totals.receipts} receipts · BSC testnet
      </small>
      <h2>
        Where did the <em>money go?</em>
      </h2>
      <p>
        Follow each deposit from signature to withdrawal. These were controlled tests. Verify any recorded
        result against the chain below.
      </p>
      <details>
        <summary>All funded rounds · recorded totals in tBNB</summary>
        {Object.entries({
          Deposited: totals.deposits,
          "Sale proceeds": totals.proceeds,
          "Buyer refunds": totals.refunds,
          "Remaining escrow": totals.escrow,
        }).map(([label, v]) => (
          <div key={label} className="line">
            {label}
            <b>{fmt(v)}</b>
          </div>
        ))}
        <p>Totals use the recorded ledgers. Verify each round below for a fresh read.</p>
      </details>
      <div className="inquiry" id="questions">
        <div>
          {questions.map(([q], k) => (
            <button
              type="button"
              key={q}
              aria-pressed={i === k}
              onClick={() => {
                I(k);
                if (matchMedia("(max-width:850px)").matches)
                  requestAnimationFrame(() => document.getElementById("answer")?.focus());
              }}
            >
              <small>V{entries[k].state.version}</small>
              {q}
            </button>
          ))}
        </div>
        <div key={s.deploy} id="answer" tabIndex={-1}>
          <div aria-live="polite">
            <small>
              {String(i + 1).padStart(2, "0")} / v{s.version} ·{" "}
              {s.phase === 4 ? "Expired" : "Signed decision"} · {e.rows.length} receipts
            </small>
            <h3>{questions[i][0]}</h3>
            <p>{questions[i][1]}</p>
          </div>
          {[0, 1, 2].map((j) => (
            <div key={s.users[j]} className="flow">
              <b>Seat {j + 1}</b>
              <span>{s.joined[j] ? s.fills[j] + " sets" : "Absent"}</span>
              <div aria-hidden="true">
                <i style={{ width: (100 * Number(s.costWei[j])) / Number(s.depositWei) + "%" }} />
              </div>
              <span>
                {fmt(BigInt(s.costWei[j]))} spent · {fmt(BigInt(s.refundWei[j]))} back
              </span>
            </div>
          ))}
          <p>
            tBNB · orange shows buyer cost. Refunds exclude sale income. Escrow balance{" "}
            {fmt(BigInt(s.balanceWei))} tBNB.
          </p>
          <a className="line" href="/live#recover">
            Recover a testnet deposit →
          </a>
          <a className="line" href="#questions">
            Choose another question ↑
          </a>
          <Evidence s={s as unknown as State} />
          <a className="line" href={"/live/" + s.deploy}>
            Inspect rules & deployment <code>{short(s.address)} ↗</code>
          </a>
        </div>
      </div>
      <a className="line" href="/verify">
        Earlier R4 receipt & delivery lab →
      </a>
    </section>
  );
}
