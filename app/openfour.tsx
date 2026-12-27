"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { formatEther } from "ethers";
import { candidate } from "../openfour/terms";
import type { Project, Run } from "../openfour/read";
import { download, short, Clip } from "./common";
const cash = (w: string) => formatEther(w) + " WBNB";
async function read(q: string) {
  const a = await fetch("/api/openfour?" + q, { cache: "no-store", signal: AbortSignal.timeout(155000) });
  const v = await a.json();
  if (!a.ok || v.error) throw Error(v.error || "Read failed");
  return v;
}
function Provenance({ a }: { a: Project | Run }) {
  return (
    <details>
      <summary>
        BSC 56 · block {a.block} · {a.source}
      </summary>
      <p>
        Block time {new Date(a.time * 1000).toUTCString()} · read {new Date(a.at).toUTCString()}.{" "}
        {a.failed.length ? "Fallback after " + a.failed.join(", ") : "Single provider read."}
      </p>
      <a href={"https://bscscan.com/block/" + a.block}>
        <code>{a.blockHash} ↗</code>
      </a>
    </details>
  );
}
export function Importer({ initial }: { initial?: string }) {
  const [index, I] = useState(initial === undefined ? "134" : /^\d{1,6}$/.test(initial) ? initial : ""),
    [a, A] = useState<Project>(),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [now, N] = useState(0),
    [creator, C] = useState(""),
    [recipient, R] = useState("");
  useEffect(() => {
    const t = setInterval(() => N(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const loaded = useRef<string | undefined>(undefined);
  const load = useCallback(async (v: string) => {
    if (!/^\d{1,6}$/.test(v)) {
      E("Invalid project link. Enter a factory index of one to six digits.");
      return;
    }
    I(v);
    A(undefined);
    B(true);
    E("");
    try {
      const x = await read("index=" + v);
      N(Date.now());
      A(x);
    } catch (e) {
      E(
        e instanceof TypeError
          ? "Project unavailable. Check your connection and retry."
          : e instanceof Error
            ? e.message
            : "Read interrupted",
      );
    } finally {
      B(false);
    }
  }, []);
  useEffect(() => {
    if (initial === undefined || loaded.current === initial) return;
    loaded.current = initial;
    void load(initial);
  }, [initial, load]);
  const t = a?.result,
    plan = a && candidate(a, creator.trim(), recipient.trim(), now);
  return (
    <section className="wrap section compact studio importer">
      <small>OpenFour / BSC mainnet · read only</small>
      <h2>
        Start with a <em>real launch.</em>
      </h2>
      <p>Inspect a TapeFour sale, then take its economics into a new launch brief. No wallet needed.</p>
      <form
        className="actions"
        onSubmit={(e) => {
          e.preventDefault();
          load(index);
        }}
      >
        <label>
          Factory index
          <input
            required
            pattern="[0-9]{1,6}"
            inputMode="numeric"
            disabled={busy}
            value={index}
            onChange={(e) => {
              I(e.target.value);
              E("");
              A(undefined);
            }}
          />
        </label>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Inspecting…" : a ? "Refresh project" : "Inspect project"} ↗
        </button>
      </form>
      <div className="actions">
        {[46, 146, 134].map((i) => (
          <button
            type="button"
            disabled={busy}
            aria-pressed={t?.index === i}
            key={i}
            onClick={() => load(String(i))}
          >
            #{i}
          </button>
        ))}
        <a href="/compare">Compare archived sizes →</a>
      </div>
      <p role="status">
        {busy
          ? "Reading registry, inventory and fees at one block…"
          : error ||
            (a
              ? now >= Math.min(Date.parse(a.at), a.time * 1000) + 120000
                ? "Reference expired · refresh before reuse."
                : "Read " +
                  Math.max(0, Math.floor((now - Date.parse(a.at)) / 1000)) +
                  "s ago · inventory can change."
              : "Choose a reference or enter its zero-based index.")}
      </p>
      {a && t && plan && (
        <div className="workspace">
          <div>
            <small>Existing sale · #{t.index}</small>
            <h3 className="big">
              <bdi>{t.name}</bdi>
            </h3>
            <div className="roll" role="img" aria-label={t.remaining + " remaining of " + t.pieces}>
              <i style={{ width: (100 * t.remaining) / t.pieces + "%" }} />
            </div>
            <div className="line">
              NAND remaining
              <b>
                {t.remaining.toLocaleString("en-US")} / {t.pieces.toLocaleString("en-US")}
              </b>
            </div>
            <div className="line">
              Complete sets left
              <b>
                {Math.floor(t.remaining / 5)} · {t.remaining % 5} loose pieces
              </b>
            </div>
            <div className="line">
              Raise target<b>{cash(t.targetWei)}</b>
            </div>
            <div className="line">
              ERC-20 supply<b>{formatEther(t.supplyWei)}</b>
            </div>
            <p>
              Five NAND can become one miner after graduation. During fundraising buyers get NFTs. The token
              trades separately after migration.
            </p>
            {t.quote ? (
              <>
                <h3>One set today</h3>
                <div className="line">
                  Five pieces<b>{cash(t.quote.base)}</b>
                </div>
                <div className="line">
                  Protocol fees<b>{cash(t.quote.fee)}</b>
                </div>
                <div className="line">
                  Total before gas<b>{cash(t.quote.pay)}</b>
                </div>
                <p>
                  Tools estimate for {short(t.trader)}. At most 100 pieces per order. A smaller fill is
                  possible if inventory changes.
                </p>
              </>
            ) : (
              <p>No complete-set estimate. Check inventory and status.</p>
            )}
            <Provenance a={a} />
            <details>
              <summary>Rules & contract trail</summary>
              <p>
                Preset {t.preset} · v{t.version} · {t.active ? "active" : "inactive"} · creation{" "}
                {t.createEnabled ? "enabled" : "disabled"}. Trading pause {String(t.paused)} · anti-sniper{" "}
                {String(t.antiSniper)}. External pool buy / sell rates {t.buyBps} / {t.sellBps} bps after
                graduation.
              </p>
              {(
                [
                  "project",
                  "token",
                  "nft",
                  "vault",
                  "creator",
                  "registry",
                  "factory",
                  "core",
                  "tools",
                  "feeRouter",
                  "wrapped",
                  "trader",
                ] as const
              ).map((k) => (
                <a key={k} className="line" href={"https://bscscan.com/address/" + t[k]}>
                  {k}
                  <code>{short(t[k])} ↗</code>
                </a>
              ))}
            </details>
          </div>
          <aside>
            <small>New launch · hypothetical</small>
            <h3>{plan.sets.toLocaleString("en-US")} complete sets</h3>
            <p>Start from the full {t.pieces} pieces. This plan reserves nothing in the existing sale.</p>
            {plan.estimatedGrossWei && (
              <p>
                About <b>{cash(plan.estimatedGrossWei)}</b> across at least {plan.minimumOrders} orders at the
                sample rate. Fees can change.
              </p>
            )}
            {t.quote && t.pieces % 5 === 0 && (
              <a
                href={"/compare/" + t.index}
                className="line"
                onClick={() =>
                  sessionStorage.setItem(
                    "projection",
                    JSON.stringify({ index: t.index, pieces: t.pieces, pay: t.quote?.pay, block: a.block }),
                  )
                }
              >
                Compare a fresh launch at this price →
              </a>
            )}
            <label>
              New creator
              <input
                value={creator}
                autoComplete="off"
                placeholder="0x…"
                onChange={(e) => C(e.target.value)}
              />
            </label>
            <label>
              Proposed proceeds recipient
              <input
                value={recipient}
                autoComplete="off"
                placeholder="0x…"
                onChange={(e) => R(e.target.value)}
              />
            </label>
            <p role="status">{plan.issues.join(" ") || "Reference checks passed. Planning export only."}</p>
            <button
              type="button"
              className="primary"
              disabled={!!plan.issues.length}
              onClick={() => {
                const v = candidate(a, creator.trim(), recipient.trim(), Date.now());
                if (!v.issues.length) download(v, "five-tapefour-" + t.index);
              }}
            >
              Save creator brief · JSON
            </button>
            <details>
              <summary>Read terms & copy brief</summary>
              <p style={{ whiteSpace: "pre-line" }}>{plan.text}</p>
              <code>{plan.fingerprint}</code>
              {!plan.issues.length && <Clip value={plan.text} label="Copy terms" />}
            </details>
            <details>
              <summary>Creation fields from Tools</summary>
              <p>{plan.templateCheck}</p>
              {t.config && (
                <>
                  <a href={t.config.url}>Official template · {new Date(t.config.at).toUTCString()} ↗</a>
                  <p>
                    Listed quotes {t.config.options.map((x) => x.symbol).join(", ")}. FIVE only models WBNB.
                    Template defaults do not approve a custom inventory or target.
                  </p>
                </>
              )}
              <p>
                Confirm the values below in the official flow. No metadata or signature has been submitted.
              </p>
              {t.schemas
                .filter((x) => x.fields.length)
                .map((x) => (
                  <div key={x.kind}>
                    <small>{x.kind}</small>
                    {x.fields.map((f) => (
                      <div key={f.name} className="line">
                        {f.name}
                        <code>
                          {f.type}
                          {f.optional ? " · optional" : ""}
                        </code>
                      </div>
                    ))}
                  </div>
                ))}
            </details>
            <h3>Before creation</h3>
            <ol>
              {plan.requirements.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </aside>
        </div>
      )}
      <details>
        <summary>Where FIVE fits in OpenFour</summary>
        <p>
          Use the brief to review economics before the official creation process. Hub is the route to propose
          a custom mechanism for review. Boost supplies a branded launchpad. Neither gives this brief a
          signature, a payout route or permission to launch. Registry eligibility alone cannot validate a new
          configuration.
        </p>
        <a href="https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md">
          Creation guide ↗
        </a>
      </details>
      <a className="line" href="/verify#delivery">
        Test delivery against TapeLink #134 →
      </a>
    </section>
  );
}
const modes = [
  "Deliver 45",
  "Short final order",
  "Alter allocation",
  "",
  "",
  "Change terms",
  "Exceed ceiling",
];
export function Delivery() {
  const [pin, P] = useState(true),
    [mode, M] = useState(0),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [a, A] = useState<Run>();
  const r = a?.result;
  return (
    <div id="delivery" className="lab">
      <small>R5 / OpenFour · read-only execution</small>
      <h2>
        Trace the <em>last order.</em>
      </h2>
      <p>
        Recheck the R4 testnet allocation, then inject it into a temporary BSC 56 simulation. Each buyer
        controls a separate account. No bridge, broadcast or lasting ownership.
      </p>
      <div className="actions">
        {["Pinned block 141635716", "Latest block"].map((x, i) => (
          <button
            type="button"
            key={x}
            disabled={busy}
            aria-pressed={pin === !i}
            onClick={() => {
              P(!i);
              A(undefined);
              E("");
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="actions">
        {[0, 1, 2, 5, 6].map((i) => (
          <button
            type="button"
            key={i}
            disabled={busy}
            aria-pressed={mode === i}
            onClick={() => {
              M(i);
              A(undefined);
              E("");
            }}
          >
            {modes[i]}
          </button>
        ))}
      </div>
      <p>
        {
          [
            "Send 15, 20 and 10 NAND directly to three owner-bound accounts.",
            "Pay one wei too little on order three. Even the first two deliveries must unwind.",
            "Move a set between buyers without changing the total. The decision hash must reject it.",
            "",
            "",
            "Replace the pinned Core token configuration hash.",
            "Attempt to spend one wei above the first buyer’s allowance.",
          ][mode]
        }
      </p>
      <button
        type="button"
        className="primary"
        disabled={busy}
        onClick={async () => {
          B(true);
          A(undefined);
          E("");
          try {
            A(await read("case=" + mode + "&at=" + (pin ? "pin" : "head")));
          } catch (e) {
            E(e instanceof Error ? e.message : "Interrupted");
          } finally {
            B(false);
          }
        }}
      >
        Run contract simulation
      </button>
      <p role="status">
        {busy
          ? "Verifying R4 and executing temporary calls…"
          : error ||
            (r
              ? (r.ok ? "45 ownerOf checks passed" : "Rejected as expected · zero inventory change") +
                " · simulation only"
              : "")}
      </p>
      {a && r && (
        <>
          <Provenance a={a} />
          <div className="line">
            Simulated deposits<b>0.00916575 BNB</b>
          </div>
          {r.seats.map((s, i) => (
            <details key={s.account}>
              <summary>
                Buyer {i + 1} · {s.ids.length} NAND · {formatEther(s.refundWei)} BNB back
              </summary>
              <p>
                Owner {s.owner}
                <br />
                Personal account {s.account}
                <br />
                Spent {formatEther(s.costWei)} BNB
              </p>
              <code>{s.ids.join(" · ") || "No pieces held"}</code>
            </details>
          ))}
          <p>
            {r.gas} gas in batch · {formatEther(r.seats.reduce((x, s) => x + BigInt(s.refundWei), 0n))} BNB
            refunded in simulation.
          </p>
          <a className="line" href={"https://testnet.bscscan.com/tx/" + r.source.value}>
            Source decision · testnet ↗
          </a>
          <button type="button" onClick={() => download(a, "five-r5-run")}>
            Save run
          </button>
        </>
      )}
      <details>
        <summary>Why a full sale cannot run this way</summary>
        <p>
          The archived scale probe used 12,908,512 gas for 100 pieces and 37,956,318 for 300. Calls at 400 and
          above reverted under the roughly 50M call allowance. The historical block limit was 80M. Each buy is
          capped at 100. Larger sales need bounded batches, re-quotes and recovery for partial delivery. This
          adapter only models 45.
        </p>
      </details>
    </div>
  );
}
