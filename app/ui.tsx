"use client";
import { useState, useEffect } from "react";
import { ArrowUpRight, ArrowRight, ArrowDown, Menu, X, LockKeyhole } from "lucide-react";
import Art, { Mark } from "./art";
import { fmt, wei, split, plan, terms } from "../domain";
import data from "../data.json";
const { vectors, quotes } = data;
import { Creator, Mine, Invite } from "./round";
import { flagship, totals, rounds } from "../live/records";
import Trust from "./trust";
import { Importer } from "./openfour";
import Live from "./live";
import Verify from "./verify";
import { readList, saveDraft, key } from "./common";

const names = [
  "Ten large wallets",
  "Two buying tiers",
  "Broad participation",
  "Equal budgets",
  "Two sizes qualify",
  "Custom split",
];
const plots = [
  [99, 8, 8, 8, 8],
  [90, 82, 11, 11, 11],
  [77, 77, 77, 47, 17],
  [60, 60, 60, 60, 60],
  [85, 85, 85, 85, 6],
  [25, 53, 72, 43, 21],
];
const number = (x: number) => x.toLocaleString("en-US");
function Compare({ source }: { source?: string }) {
  const ref = source && /^\d{1,6}$/.test(source) ? source : "";
  const [reference, SetReference] = useState<{ index: number; pieces: number; block: number; pay: string }>();
  useEffect(() => {
    if (!ref) return;
    try {
      const v = JSON.parse(sessionStorage.getItem("projection") || "null");
      if (String(v?.index) === ref && /^\d+$/.test(v.pay) && BigInt(v.pay) > 0n) SetReference(v);
    } catch {}
  }, [ref]);
  const [s, S] = useState(3),
    [count, C] = useState("600"),
    [budget, B] = useState("7.2"),
    [floor, F] = useState(false),
    [min, M] = useState("100"),
    [why, W] = useState(-1);
  let groups: bigint[][] = [],
    error = "";
  try {
    groups =
      s === 5
        ? split(+count, wei(budget))
        : vectors.planning.cases[s].groups.map(([n, b]) => [BigInt(n), BigInt(b) * 10000000000n]);
    if (floor && (!Number.isInteger(+min) || +min < 1 || +min > 1200))
      throw Error("Choose a minimum from 1 to 1,200.");
  } catch (e) {
    error = (e as Error).message;
  }
  const options = quotes.map((q) => ({ ...plan(groups, BigInt(q.pays)), ...q, need: +q.cap / 5 })),
    fits = options.filter((o) => o.total >= o.need && (!floor || o.able >= +min)),
    winner = fits.at(-1),
    o = options[why];
  return (
    <section className="wrap section" id="compare">
      <small>01 &nbsp; / &nbsp; {s === 5 || floor ? "Your simulation" : "Example"} · TapeFour</small>
      <h2>
        Same budget. <em>Different fit.</em>
      </h2>
      <p className="primer">
        Five NAND pieces make one set. Only whole sets count. Change who holds the money and watch the same
        total back a different launch.
      </p>
      {ref && (
        <div className="note">
          <b>Hypothetical fresh launch · based on #{ref}</b>
          {reference && !error ? (
            <p>
              At the sample price of {fmt(BigInt(reference.pay))} WBNB per set from block {reference.block},
              this group could buy {number(plan(groups, BigInt(reference.pay)).total)} of{" "}
              {number(reference.pieces / 5)} sets. This uses full supply, not remaining inventory. The three
              historical alternatives below use their own prices.
            </p>
          ) : (
            <p>Refresh the reference to compare its full supply.</p>
          )}
          <a href={"/openfour/" + ref}>Recheck inventory & export a brief →</a>
        </div>
      )}
      <div className="facts">
        <span>
          <b>1,200</b> buyers
        </span>
        <span>
          <b>12.3 BNB</b> available
        </span>
        <span>
          <b>12.221 BNB</b> target with fee
        </span>
      </div>
      <div className="sheet">
        <div>
          <h3>How is the budget split?</h3>
          <div className="selector">
            {names.map((n, i) => (
              <button type="button" key={n} aria-pressed={s === i} onClick={() => S(i)}>
                <span aria-hidden="true" className="plot">
                  {plots[i].map((v, j) => (
                    <i key={j} style={{ height: v + "%" }} />
                  ))}
                </span>
                {n}
                {s === i && <ArrowRight size={17} />}
              </button>
            ))}
          </div>
          {s === 5 && (
            <>
              <label>
                First group · wallets
                <input type="number" value={count} onChange={(e) => C(e.target.value)} />
              </label>
              <label>
                First group · total BNB
                <input inputMode="decimal" value={budget} onChange={(e) => B(e.target.value)} />
              </label>
              <p>Remaining wallets share the balance. First wallets receive any spare wei, one each.</p>
            </>
          )}
          <label className="check">
            <input type="checkbox" checked={floor} onChange={() => F(!floor)} />
            Minimum eligible wallets
          </label>
          {floor && (
            <input
              aria-label="Minimum wallets"
              type="number"
              value={min}
              onChange={(e) => M(e.target.value)}
            />
          )}
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <div>
            <small>Largest qualifying supply</small>
            <h3 className="big" aria-live="polite">
              {winner ? number(+winner.cap) + " pieces" : s === 3 ? "800 sets short" : "No size qualifies"}
            </h3>
            <p>
              {s === 3
                ? "Each buyer has 0.01025 BNB. That buys 16 complete sets at the largest size. Leftover fractions stay in separate wallets."
                : fits.length > 1
                  ? "Both " +
                    fits.map((x) => number(+x.cap)).join(" and ") +
                    " qualify. Larger supply wins by prior rule."
                  : winner
                    ? "Enough complete sets to cover this size."
                    : "Check the shortfalls and participation floor below."}
            </p>
            {winner && winner.able <= 10 && (
              <p className="notice">
                Concentrated demand · only {winner.able} eligible wallets. Addresses do not prove unique
                people.
              </p>
            )}
            {options.map((v, i) => (
              <button
                type="button"
                key={v.id}
                className={"meter " + (fits.includes(v) ? "met" : "")}
                onClick={() => W(i === why ? -1 : i)}
                aria-expanded={why === i}
              >
                <span className="row">
                  <b>{number(+v.cap)} pieces</b>
                  <span>
                    {number(v.total)} / {number(v.need)} sets
                  </span>
                </span>
                <span className="bar">
                  <i style={{ width: Math.min((v.total / v.need) * 100, 100) + "%" }} />
                </span>
                <span className="row sub">
                  <span>
                    {number(v.able)} eligible ·{" "}
                    {v.total > v.need
                      ? "+" + number(v.total - v.need) + " excess"
                      : v.total === v.need
                        ? "exact fit"
                        : number(v.need - v.total) + " short"}
                  </span>
                  <u>{why === i ? "Close" : "Why?"}</u>
                </span>
              </button>
            ))}
            {o && (
              <div className="note">
                <b>OpenFour #{o.id} · archived block 141633290</b>
                <a className="line" href={"/openfour/" + o.id}>
                  Inspect this project today →
                </a>
                <p>
                  {fmt(BigInt(o.pays))} BNB per five, fee included. One order of up to 20 sets per wallet, gas
                  excluded.
                </p>
                {groups.map(([n, b], i) => (
                  <div className="line" key={i}>
                    {String(n)} × {fmt(b)} BNB → {Math.min(20, Number(b / BigInt(o.pays)))} sets each
                  </div>
                ))}
                <p>
                  {o.cap} at cap · {1200 - o.able} unable to buy one set.{" "}
                  {floor ? "At least " + min + " eligible required." : ""}
                </p>
              </div>
            )}
            {s === 5 &&
              groups.map(([n, b], i) => (
                <div key={i} className="line">
                  {String(n)} wallets × {fmt(b)} BNB
                </div>
              ))}
            <button
              type="button"
              className="primary"
              onClick={() => {
                sessionStorage.setItem(
                  "five-plan",
                  JSON.stringify({ reference: ref, choice: winner?.id || null, distribution: names[s] }),
                );
                saveDraft({ ...terms(), target: "12.221", pieces: quotes.map((q) => +q.cap) }, true);
                location.assign("/new");
              }}
            >
              Use these terms <ArrowRight />
            </button>
            <p className="sub">
              Synthetic buyers · separate historical quotes from #46, #146 and #134. Fresh launch availability
              unknown.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
function Privacy() {
  const [v, V] = useState("0.00202"),
    [after, A] = useState(false);
  const a = wei(v),
    valid = a >= 0n && a <= wei("0.00303"),
    n = valid ? Number(a / wei("0.00101")) : 0;
  return (
    <section className="wrap section">
      <small>Disclosure illustration · Example</small>
      <h2>
        Who sees <em>what?</em>
      </h2>
      <div className="actions">
        <button type="button" aria-pressed={!after} onClick={() => A(false)}>
          Before the decision
        </button>
        <button type="button" aria-pressed={after} onClick={() => A(true)}>
          At settlement
        </button>
      </div>
      <div className="cols">
        <div>
          <h3>Buyer · wallet 1</h3>
          <label>
            Private limit · tBNB
            <input autoComplete="off" value={v} inputMode="decimal" onChange={(e) => V(e.target.value)} />
          </label>
          {valid ? (
            <p>
              Up to {n} sets of A or {Number(a / wei("0.000606"))} of B.
            </p>
          ) : (
            <p>Enter 0 to 0.00303.</p>
          )}
        </div>
        <div>
          <h3>Creator & outside observer</h3>
          <p>
            Wallet 1 · 0.00303 tBNB locked
            <br />
            Address, allowlist, time and count visible.
          </p>
          {after && valid && (
            <p>
              Assume two other buyers each accept two A and opt out of B.{" "}
              {n >= 2
                ? "A fills. Wallet 1 gets 10 pieces and 0.00101 tBNB back."
                : "Neither fills. Wallet 1 gets 0.00303 tBNB back."}{" "}
              {n >= 2
                ? "The refund reveals spending of 0.00202 tBNB. Others can infer a lower bound on your limit."
                : "A full refund shows zero spend. It does not disclose the amount you entered."}
            </p>
          )}
        </div>
      </div>
      <h3>Privacy has limits</h3>
      <details>
        <summary>What can two buyers infer?</summary>
        <p>
          In this example, if the others disclose four A sets and B cannot fill, an A win implies the
          remaining wallet accepted at least two sets. With this form that puts its limit at or above 0.00202
          tBNB. A loss can mean a lower cap or an opt-out. Repeating invitations with changed seats narrows
          the possibilities.
        </p>
      </details>
      <details>
        <summary>Who has an advantage?</summary>
        <p>
          Seats are chosen by the creator. Earlier seats win the final partial pass. In v1 the seller also
          buys first and can influence the outcome. V2 excludes creator and recipient addresses from buying. A
          person can still control other wallets. Common funding and timing can link them. Fixed rules prevent
          edits after deployment, but cannot stop selective invitations or relaunches.
        </p>
      </details>
      <details>
        <summary>What remains on my device?</summary>
        <p>
          Live limits stay in form and worker memory. Only public references and pending hashes are saved by
          FIVE for recovery. Practice keeps local data including encryption material on this device. A
          compromised browser, extensions or screen capture can expose inputs. No analytics are needed. Public
          output handles may be decrypted even if settlement expires.
        </p>
      </details>
      <p>
        Refunds reveal actual spend. Small groups, repeat rounds and shared funding can expose preferences.
        One person can control several addresses. Network providers and relayers can correlate timing and
        requests.
      </p>
      <p>
        Practice uses local TFHE encryption. This browser holds the keys and decrypts caps to compute the
        result. Anyone with browser access could inspect them. Use invented amounts only. No wallet, analytics
        or remote signing. Testnet checks query public BSC providers and can reveal the round you inspect.
      </p>
    </section>
  );
}
export default function App({ path }: { path: string[] }) {
  const [open, O] = useState(false),
    [last, L] = useState("");
  useEffect(() => {
    const closeNavigation = (e: KeyboardEvent) => {
      if (e.key === "Escape" && document.querySelector("nav.open")) {
        O(false);
        document.querySelector<HTMLButtonElement>(".menu")?.focus();
      }
    };
    window.addEventListener("keydown", closeNavigation);
    const rounds = readList();
    L((rounds.find((r) => key(r.t) === localStorage.getItem("last-round")) || rounds.at(-1))?.link || "");
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/offline.js")
        .then(() => navigator.serviceWorker.ready)
        .then(async (reg) => {
          if (!sessionStorage.getItem("cached")) {
            sessionStorage.setItem("cached", "1");
            reg.active?.postMessage("save");
            const c = await caches.open("five-practice-v1");
            await Promise.allSettled(
              performance
                .getEntriesByType("resource")
                .map((x) => new URL(x.name))
                .filter(
                  (u) => u.origin === location.origin && u.pathname.startsWith("/_next/static/") && !u.search,
                )
                .map((u) => c.add(u.href)),
            );
          }
        })
        .catch(() => {});
    return () => window.removeEventListener("keydown", closeNavigation);
  }, []);
  const page = path[0] || "",
    home = !page;
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header>
        <div className="wrap nav">
          <a className="brand" href="/">
            <Mark />
            FIVE
          </a>
          <nav id="navigation" aria-label="Main" className={open ? "open" : ""}>
            {["Compare", "OpenFour", "My rounds", "Evidence", "Privacy", "Live testnet"].map((n, i) => (
              <a
                key={n}
                aria-current={
                  page === ["compare", "openfour", "mine", "trust", "privacy", "live"][i] ? "page" : undefined
                }
                href={["/compare", "/openfour", "/mine", "/trust", "/privacy", "/live"][i]}
              >
                {n}
              </a>
            ))}
          </nav>
          {["r", "mine", "new"].includes(page) && <small>Practice</small>}
          <a className="light" href="/new">
            {page === "live" ? "Practice" : "Try a round"} <ArrowUpRight size={18} />
          </a>
          <button
            type="button"
            className="menu"
            aria-label="Toggle navigation"
            aria-expanded={open}
            aria-controls="navigation"
            onClick={() => {
              O(!open);
              if (!open)
                requestAnimationFrame(() => document.querySelector<HTMLAnchorElement>("nav.open a")?.focus());
            }}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="main">
        {home && (
          <div className="dark">
            <div className="wrap hero">
              <div>
                <small>
                  <i /> TapeFour &nbsp; / &nbsp; Private launch planning
                </small>
                <h1>
                  Know what will fill.
                  <br />
                  <em>Before you launch.</em>
                </h1>
                <p>
                  Let buyers privately back different TapeFour launch sizes. See which size they can fund
                  without publishing individual spending limits.
                </p>
                <div className="actions">
                  <a className="primary" href="#compare">
                    Compare sizes <ArrowDown size={19} />
                  </a>
                  <a className="outline" href="/trust">
                    Follow the funds <ArrowUpRight size={18} />
                  </a>
                </div>
                <div className="hint">
                  No wallet needed · <a href={"/live/" + flagship.deploy}>MetaMask settlement ↗</a> ·{" "}
                  <a href="/privacy">What stays private?</a>
                </div>
                {last && (
                  <a className="resume" href={last}>
                    Resume practice round →
                  </a>
                )}
              </div>
              <Art />
            </div>
          </div>
        )}
        {(home || page === "compare") && <Compare source={path[1]} />}
        {home && (
          <div className="dark">
            <section className="wrap section">
              <small>
                02 / BSC Testnet · {rounds.length} rounds · {totals.receipts} receipts
              </small>
              <h2>
                Five wallets. <em>One decision.</em>
              </h2>
              <div className="cols">
                <div>
                  <p>
                    One buyer used MetaMask and two used restricted test wallets. All three encrypted their
                    choices. The larger size filled. A separate recipient collected the proceeds and every
                    buyer claimed the rest. The creator held no seat.
                  </p>
                  <div className="actions">
                    <a className="light" href={"/live/" + flagship.deploy}>
                      Inspect the MetaMask settlement <ArrowUpRight size={17} />
                    </a>
                    <a href="/trust/no-fill">See a full refund →</a>
                  </div>
                  <p className="sub">Controlled test · free test coins · no real NFTs</p>
                </div>
                <div>
                  <div className="line">
                    Three deposits
                    <b>{fmt(BigInt(flagship.state.depositWei) * BigInt(flagship.state.count))} tBNB</b>
                  </div>
                  <div className="line">
                    Recipient claimed<b>{fmt(BigInt(flagship.state.sellerWei))} tBNB</b>
                  </div>
                  <div className="line">
                    Buyers recovered
                    <b>{fmt(flagship.state.refundWei.reduce((a, v) => a + BigInt(v), 0n))} tBNB</b>
                  </div>
                  <div className="line">
                    Left in escrow<b>{fmt(BigInt(flagship.state.balanceWei))} tBNB</b>
                  </div>
                  <a className="line" href="/verify#delivery">
                    Test delivery on OpenFour <ArrowUpRight size={18} />
                  </a>
                </div>
              </div>
            </section>
          </div>
        )}
        {page === "privacy" && <Privacy />}
        {page === "trust" && <Trust initial={path[1]} />}
        {page === "openfour" && <Importer key={path.join("/")} initial={path.length > 2 ? "" : path[1]} />}
        {page === "verify" && <Verify />}
        {page === "new" && <Creator />}
        {page === "live" && <Live deploy={path[1]} />}
        {page === "mine" && (
          <>
            <div className="wrap">
              <a className="line" href="/live#recover">
                Find a funded round or claim a refund →
              </a>
            </div>
            <Mine />
          </>
        )}
        {page === "r" && <Invite path={path} />}
        {!["", "compare", "privacy", "verify", "new", "mine", "r", "live", "trust", "openfour"].includes(
          page,
        ) && (
          <section className="wrap section">
            <h2>Page unavailable</h2>
            <a href="/mine">Find a round</a>
          </section>
        )}
      </main>
      <footer>
        <div className="wrap row">
          <span>
            <LockKeyhole size={15} />{" "}
            {page === "live"
              ? "BSC Testnet · 97 · Free tBNB only"
              : page === "openfour"
                ? "BSC 56 · read only"
                : home || page === "verify" || page === "trust"
                  ? "BSC Testnet & practice"
                  : "Local practice · No real funds"}
          </span>
          <a href="/privacy">Privacy & limits ↗</a>
          <a href="/notices.txt">Licenses ↗</a>
          <a href="https://github.com/four-meme-community/openfour-docs/blob/main/docs/mechanisms/tape-four.md">
            TapeFour docs ↗
          </a>
        </div>
      </footer>
    </>
  );
}
