import { useEffect, useState, useCallback } from "react";
import { getAddress } from "ethers";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { type Terms, validate, terms, hash, fmt, wei, economics, settle } from "../domain";
import {
  Clip,
  Time,
  type Round,
  save,
  load,
  saveDraft,
  key,
  link,
  url,
  readList,
  download,
  short,
} from "./common";
import data from "../data.json";
const { quotes, vectors } = data;
import { Mark } from "./art";
const coin = (v: bigint) => fmt(v) + " tBNB";
function issue(t: Terms, stage: number) {
  try {
    validate(stage === 0 ? { ...t, target: "0.00606", pieces: [30, 50] } : t);
    if (t.close <= Date.now()) return "Choose a future closing time.";
    return "";
  } catch (e) {
    return (e as Error).message.split(" (")[0];
  }
}
function stamp(v: number) {
  return v ? new Date(v - new Date(v).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
}
function identity(v: string) {
  try {
    return getAddress(v);
  } catch {
    return "Check address";
  }
}
function Summary({ t }: { t: Terms }) {
  const { prices, max, sets, deposit } = economics(t);
  return (
    <>
      <small>Practice · BSC testnet model / 97</small>
      <h3>{t.name}</h3>
      <div>
        Creator <Clip value={t.creator} />
      </div>
      <p>
        Closes <Time n={t.close} />
      </p>
      <div className="line">
        Public lock <b>{coin(deposit)}</b>
      </div>
      <div className="line">
        Full cost with fee <b>{t.target} tBNB</b>
      </div>
      <details>
        <summary>Rules & fingerprint</summary>
        <code>{hash(t)}</code>
        {sets.map((s, i) => (
          <p key={i}>
            {"AB"[i]} · {s * 5} pieces / {s} sets at {coin(prices[i])} each. Up to {max[i]} sets per wallet.
          </p>
        ))}
        <p>
          B wins if both fill. One set per willing wallet per pass in this order. Earlier wallets may get one
          extra set.
        </p>
        {t.wallets.map((w, i) => (
          <div key={i}>
            {i + 1} · <Clip value={w} label={getAddress(w)} />
          </div>
        ))}
        <p>
          Creator fixes terms and receives mock costs. All three must join. Claim unused funds after the
          result, or the entire lock if neither fills or time runs out. Addresses, deposits, timing, fills and
          refunds are public. No token exists.
        </p>
        <p>
          Proof deadline <Time n={t.deadline} />
        </p>
      </details>
    </>
  );
}
function PlanContext() {
  const info = JSON.parse(sessionStorage.getItem("five-plan") || "null");
  return (
    <div className="note">
      <b>
        {info?.distribution || "Historical alternatives"} ·{" "}
        {info?.choice ? "Model favors #" + info.choice : "No qualifying size recorded"}
      </b>
      <p>
        The comparison uses hypothetical BNB demand. Practice and funded testnet rounds use 30 and 50 pieces
        with simulated inventory. Neither launches this project.
      </p>
      <div className="actions">
        <a href={"/openfour/" + (info?.reference || info?.choice || 134)}>
          Inspect source & export creator brief →
        </a>
        <a href="/live">Review scaled testnet terms →</a>
      </div>
    </div>
  );
}
export function Creator() {
  const [draft, D] = useState<Terms>(),
    [stage, S] = useState(0),
    [large, L] = useState(false),
    [saved, P] = useState(""),
    [error, E] = useState("");
  useEffect(() => {
    const a = JSON.parse(localStorage.getItem("draft") || "null");
    D(a?.t || terms());
    L(!!a?.large);
  }, []);
  if (!draft) return <p className="wrap">Opening workspace…</p>;
  const t = draft,
    err = issue(t, stage),
    edit = (p: Partial<Terms>) => {
      const a = { ...t, ...p };
      D(a);
      saveDraft(a, large);
      E("");
    },
    reset = () => {
      const a = terms(t.name);
      D(a);
      L(false);
      saveDraft(a);
      S(0);
    };
  if (large)
    return (
      <section className="wrap section">
        <small>Local draft · BNB · 1,200 wallets</small>
        <h2>Planning terms</h2>
        <PlanContext />
        <label>
          Round name
          <input value={t.name} onChange={(e) => edit({ name: e.target.value })} />
        </label>
        <label>
          Full cost · BNB
          <input value={t.target} onChange={(e) => edit({ target: e.target.value })} />
        </label>
        {quotes.map((q, i) => (
          <div className="line" key={i}>
            {q.cap} pieces · source #{q.id}
            <b>{wei(t.target) > 0n ? fmt(wei(t.target) / BigInt(+q.cap / 5)) : "—"} BNB / set</b>
          </div>
        ))}
        <p>
          Estimates round down to wei. Original quotes include fees at block 141633290. Practice uses three
          wallets, two smaller offers and simulated tBNB. Keep these scales separate.
        </p>
        <div className="actions">
          <button
            type="button"
            onClick={() =>
              download({
                mode: "Local draft",
                name: t.name,
                targetBNB: t.target,
                quotes,
                block: 141633290,
                launchAddress: null,
                network: "BSC",
                limitations: "Planning only. No token or authorization.",
              })
            }
            disabled={wei(t.target) <= 0n}
          >
            Export plan
          </button>
          <button type="button" className="primary" onClick={reset}>
            Start reduced template
          </button>
        </div>
      </section>
    );
  if (saved)
    return (
      <section className="wrap section">
        <small>Practice · Published locally</small>
        <h2>Your invitation is ready.</h2>
        <Summary t={t} />
        <div className="note">
          <p>
            Join {t.name} in FIVE practice. Lock {coin(economics(t).deposit)} until settlement or expiry. No
            real funds. Closes {new Date(t.close).toUTCString()}.
          </p>
          <code>{saved}</code>
        </div>
        <p>
          Links reproduce public rules. Each browser profile runs its own rehearsal. Nothing has been sent.
        </p>
        <div className="actions">
          <Clip value={saved} label="Copy invite" />
          <a className="primary" href={saved}>
            Open invitation <ArrowRight />
          </a>
        </div>
      </section>
    );
  const bad = issue(t, 1),
    eco = !bad ? economics(t) : null;
  return (
    <section className="wrap section">
      <small>Local draft / 0{stage + 1} of 03 · Auto-saved</small>
      <h2>{["Define the round", "Compare offers", "Review invitation"][stage]}</h2>
      <div className="workspace">
        <div>
          {stage === 0 ? (
            <>
              <label>
                Round name
                <input
                  className="title"
                  value={t.name}
                  maxLength={60}
                  onChange={(e) => edit({ name: e.target.value })}
                />
              </label>
              <p>
                Practice uses three fictional buyer wallets. The creator receives simulated proceeds here. Live v2 requires a separate recipient and three buyers. Anyone
                with this link can rehearse.
              </p>
              {[t.creator, ...t.wallets].map((w, i) => (
                <label key={i}>
                  {i ? "Wallet " + i + " · priority " + i : "Creator & mock recipient"}
                  <input
                    autoComplete="off"
                    value={w}
                    onChange={(e) =>
                      edit(
                        i
                          ? { wallets: t.wallets.map((a, j) => (j === i - 1 ? e.target.value : a)) }
                          : { creator: e.target.value },
                      )
                    }
                  />
                  <code>{identity(w)}</code>
                </label>
              ))}
              {(["close", "deadline"] as const).map((k, i) => (
                <label key={k}>
                  {i ? "Proof deadline" : "Close enrollment"}
                  <input
                    type="datetime-local"
                    value={stamp(t[k])}
                    onChange={(e) => edit({ [k]: Date.parse(e.target.value) || 0 })}
                  />
                  <Time n={t[k]} />
                </label>
              ))}
              <p>Full refund if enrollment or proof expires.</p>
            </>
          ) : stage === 1 ? (
            <>
              <label>
                Full cost including mock fee · tBNB
                <input
                  value={t.target}
                  inputMode="decimal"
                  onChange={(e) => edit({ target: e.target.value })}
                />
              </label>
              <div className="cols">
                {t.pieces.map((n, i) => (
                  <div key={i}>
                    <label>
                      Offer {"AB"[i]} · pieces
                      <input
                        type="number"
                        step="5"
                        value={n || ""}
                        onChange={(e) =>
                          edit({ pieces: t.pieces.map((v, j) => (i === j ? +e.target.value : v)) })
                        }
                      />
                    </label>
                    {eco && (
                      <>
                        <h3>{eco.sets[i]} sets</h3>
                        <b>{coin(eco.prices[i])}</b> per set
                        <p>
                          {Math.ceil(eco.sets[i] / eco.max[i])} orders minimum · up to {eco.max[i]} sets each
                        </p>
                      </>
                    )}
                  </div>
                ))}
              </div>
              <p>
                Mutually exclusive offers. Buyers consent to any fill from zero to their maximum. The public
                deposit is half the target per wallet, 150% total. Gas excluded. Custom sizes are estimates
                only.
              </p>
            </>
          ) : (
            !bad && (
              <>
                <Summary t={t} />
                <p>{t.rule}</p>
                <code>{hash(t)}</code>
                <p>Publishing freezes these rules. No wallet connection or chain transaction.</p>
              </>
            )
          )}
        </div>
        <aside>
          {eco && stage !== 2 ? (
            <details className="fold" open>
              <summary>Round summary</summary>
              <Summary t={t} />
            </details>
          ) : (
            <>
              <small>Local practice</small>
              <p>
                Three seats · No live funds or signatures. Use the local wallet simulator to rehearse the
                buyer journey.
              </p>
            </>
          )}
          <details>
            <summary>What if a buyer drops out?</summary>After the close, every joined wallet can recover its
            full lock if fewer than three joined.
          </details>
        </aside>
        <div>
          {(err || error) && <p role="alert">{err || error}</p>}
          <div className="actions">
            {stage > 0 && (
              <button type="button" onClick={() => S(stage - 1)}>
                Back
              </button>
            )}
            <button
              type="button"
              disabled={!!err}
              className="primary"
              onClick={() => {
                if (stage < 2) {
                  S(stage + 1);
                  scrollTo(0, 0);
                  return;
                }
                if (issue(t, 2)) {
                  E(issue(t, 2));
                  return;
                }
                const href = link(t);
                if (!load(key(t)))
                  save({ t, link: href, joined: ["", "", ""], claimed: [false, false, false], wait: 0 });
                localStorage.removeItem("draft");
                P(location.origin + href);
                scrollTo(0, 0);
              }}
            >
              {["Compare offers", "Review invitation", "Publish practice round"][stage]} <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
function vault<T>(data: object): Promise<T> {
  return new Promise((ok, fail) => {
    const w = new Worker("/vault.js", { type: "module" });
    const stop = () => {
      w.terminate();
      fail(
        Error("Local encryption unavailable. Check WASM and browser storage, or view the recorded receipt."),
      );
    };
    const timer = setTimeout(stop, 30000);
    w.onerror = () => {
      clearTimeout(timer);
      stop();
    };
    w.onmessage = (e) => {
      clearTimeout(timer);
      w.terminate();
      if (e.data) ok(e.data);
      else stop();
    };
    w.postMessage(data);
  });
}
const joined = (r: Round) => r.joined.filter(Boolean).length;
function refund(r: Round, j: number) {
  return r.out && r.joined[j] ? economics(r.t).deposit - BigInt(r.out.price) * BigInt(r.out.fills[j]) : 0n;
}
const due = (r: Round, j: number) => (r.claimed[j] ? 0n : refund(r, j));
function expired(r: Round) {
  return Date.now() >= (r.wait ? r.t.deadline : r.t.close);
}
async function mutate(r: Round, fn: (current: Round) => Promise<void>) {
  return navigator.locks.request(key(r.t), async () => {
    const now = load(key(r.t));
    if (!now) throw Error("Missing round");
    await fn(now);
    save(now);
    return now;
  });
}
function Ledger({ r, j, change }: { r: Round; j: number; change: (r: Round) => void }) {
  const { t, out } = r;
  if (!out) return null;
  const { deposit } = economics(t),
    total = deposit * BigInt(joined(r)),
    cost = BigInt(out.price) * BigInt(out.fills.reduce((a, b) => a + b, 0));
  return (
    <>
      <small>Practice receipt · {t.name}</small>
      <h2>
        {r.expired
          ? "Round expired."
          : out.k < 0
            ? "Neither size filled."
            : "Offer " + "AB"[out.k] + " filled."}
      </h2>
      <h3>{coin(cost)} to the practice creator</h3>
      {j < 3 && r.joined[j] && (
        <div className="note">
          {out.fills[j] > 0 ? (
            <div role="img" className="sets" aria-label={out.fills[j] + " sets"}>
              {Array.from({ length: out.fills[j] }, (_, i) => (
                <Mark key={i} />
              ))}
            </div>
          ) : (
            <Mark lit={false} />
          )}
          <h3>
            {out.fills[j] * 5} pieces · {coin(refund(r, j))}{" "}
            {r.claimed[j] ? "claimed" : due(r, j) ? "ready to claim" : "remaining"}
          </h3>
          {due(r, j) > 0n && (
            <button
              type="button"
              className="primary"
              onClick={async () =>
                change(
                  await mutate(r, async (a) => {
                    if (due(a, j) > 0n) a.claimed[j] = true;
                  }),
                )
              }
            >
              Claim {coin(due(r, j))}
            </button>
          )}
        </div>
      )}
      <div className="line">
        Deposited <b>{coin(total)}</b>
      </div>
      <div className="line">
        Total refunds <b>{coin(total - cost)}</b>
      </div>
      {r.joined.map(
        (v, i) =>
          v && (
            <div key={i} className="line">
              Wallet {i + 1} · {out.fills[i] * 5} pieces · cost {coin(deposit - refund(r, i))}
              <b>
                {coin(refund(r, i))} {r.claimed[i] ? "claimed" : refund(r, i) ? "due" : "fully spent"}
              </b>
            </div>
          ),
      )}
      <p>Simulated credits only · Gas 0 tBNB · No signed proof</p>
      <div className="actions">
        <button
          type="button"
          onClick={() =>
            download({
              ...r,
              version: 1,
              digest: hash(t),
              depositWei: String(deposit),
              refundWei: r.joined.map((_, i) => String(refund(r, i))),
            })
          }
        >
          Export receipt
        </button>
        <button type="button" onClick={() => print()}>
          Print
        </button>
        <a href="/mine">My rounds →</a>
        <a href="/trust">Compare a funded outcome →</a>
        <a href="/openfour">Prepare a separate launch brief →</a>
      </div>
    </>
  );
}
export function Invite({ path }: { path: string[] }) {
  const [r, R] = useState<Round>(),
    [j, J] = useState(0),
    [msg, M] = useState(""),
    [busy, B] = useState(""),
    [now, N] = useState(0),
    [missing, H] = useState(false);
  useEffect(() => {
    try {
      if (path[1] !== "practice") throw Error();
      const k = "five:" + path[2];
      let a = load(k);
      if (location.hash) {
        const t = JSON.parse(decodeURIComponent(atob(location.hash.slice(1))));
        validate(t);
        if (key(t) !== k) throw Error();
        if (!a) {
          a = { t, link: link(t), joined: ["", "", ""], claimed: [false, false, false], wait: 0 };
          save(a);
        }
      }
      if (!a) throw Error();
      localStorage.setItem("last-round", k);
      R(a);
      N(Date.now());
      const index = a.joined.findIndex((_, i) => due(a as Round, i) > 0n);
      if (index >= 0) J(index);
      const tick = () => {
        N(Date.now());
        R(load(k));
      };
      const timer = setInterval(tick, 1000);
      addEventListener("storage", tick);
      return () => {
        clearInterval(timer);
        removeEventListener("storage", tick);
      };
    } catch {
      H(true);
    }
  }, [path]);
  if (missing)
    return (
      <section className="wrap section">
        <h2>Invite unavailable</h2>Unknown round or fingerprint mismatch. Ask for the original practice link.{" "}
        <a href="/mine">My rounds</a>
      </section>
    );
  if (!r) return <p className="wrap">Checking rules…</p>;
  const t = r.t,
    { deposit } = economics(t);
  async function check(timeout = false) {
    if (!r) return;
    B("Checking result…");
    try {
      const a = await mutate(r, async (a) => {
        if (a.out) return;
        if (expired(a)) {
          a.expired = true;
          a.out = { k: -1, fills: [0, 0, 0], price: "0" };
        } else if (timeout) throw Error("Deadline has not passed.");
        else if (a.wait && Date.now() >= a.wait) {
          const inputs = await vault<number[][]>({ slots: a.joined });
          if (expired(a)) throw Error("Proof expired. Retry for a full refund.");
          a.out = settle(a.t, inputs);
        } else throw Error("Practice proof still pending. Check again shortly.");
      });
      R(a);
      M("");
      if (a.out) {
        history.replaceState(null, "", url(a, true));
        void vault({ slots: a.joined.filter(Boolean), clear: true }).catch(() =>
          M("Could not clear local ciphertexts."),
        );
        scrollTo(0, 0);
      }
    } catch (e) {
      M((e as Error).message);
    } finally {
      B("");
    }
  }
  return (
    <section className="wrap section compact">
      <div className="row role">
        <small>Practice only · No funds</small>
        <select
          aria-label="Practice perspective"
          disabled={!!busy}
          value={j}
          onChange={(e) => {
            J(+e.target.value);
            M("");
          }}
        >
          {[0, 1, 2, 3].map((i) => (
            <option value={i} key={i}>
              {i === 3 ? "Creator" : "Wallet " + (i + 1)}
            </option>
          ))}
        </select>
      </div>
      <div className="workspace">
        <div>
          {r.out ? (
            <Ledger r={r} j={j} change={R} />
          ) : (
            <>
              <h2>{t.name}</h2>
              <div className="sender">
                From <Clip value={t.creator} />
                <Clip value={hash(t)} label={"Rules " + hash(t).slice(0, 7)} />
              </div>
              <p className="closing">
                Closes <Time n={t.close} />
              </p>
              <div className="lockline">
                Fixed public lock <b>{coin(deposit)}</b> · gas separate
              </div>
              {expired(r) ? (
                <>
                  <h3>Deadline passed</h3>
                  <button type="button" disabled={!!busy} className="primary" onClick={() => check(true)}>
                    Unlock full refunds
                  </button>
                </>
              ) : r.wait ? (
                <>
                  <small>Awaiting practice proof</small>
                  <h3>All three commitments recorded</h3>
                  {j < 3 && (
                    <details>
                      <summary>Your commitment is recorded</summary>
                      <code>{r.joined[j]}</code>
                      {coin(deposit)} locked · practice reference
                    </details>
                  )}
                  <p>
                    Last check {new Date(now).toLocaleTimeString()} · Local clock, no block.{" "}
                    {Math.max(0, Math.ceil((r.wait - now) / 1000))}s to simulated result. Proof expires{" "}
                    <Time n={t.deadline} />.
                  </p>
                  <button
                    type="button"
                    className="primary"
                    disabled={!!busy || r.wait > now}
                    onClick={() => check()}
                  >
                    Check result
                  </button>
                </>
              ) : j === 3 || r.joined[j] ? (
                <>
                  <h3>{j === 3 ? "Collecting commitments" : "Your commitment is recorded"}</h3>
                  {j < 3 && (
                    <>
                      <code>{r.joined[j]}</code>
                      <p>{coin(deposit)} locked. Switch practice wallets to continue or return at close.</p>
                    </>
                  )}
                  <div className="line">
                    {joined(r)} of 3 joined<b>{coin(deposit * BigInt(joined(r)))} locked</b>
                  </div>
                </>
              ) : (
                <Buyer key={j} j={j} r={r} update={R} busy={busy} setBusy={B} />
              )}
            </>
          )}
          {msg && <p role="alert">{msg}</p>}
          {busy && <p role="status">{busy}</p>}
        </div>
        <aside>
          <Summary t={t} />
          <Clip value={location.origin + r.link} label="Copy invite" />
          <button
            type="button"
            onClick={() => {
              const fresh = terms();
              saveDraft({ ...t, nonce: fresh.nonce, close: fresh.close, deadline: fresh.deadline });
              location.assign("/new");
            }}
          >
            Copy to new draft
          </button>
          <details>
            <summary>Try five example outcomes</summary>
            <p>
              Use the amounts in wallet order in a fresh standard round. Each row is a public example in tBNB.
            </p>
            {vectors.proposed.cases.map((c, i) => (
              <p key={i}>
                <b>{["A fills", "B fills", "Neither fills", "Tie → B", "Oversubscribed → B"][i]}</b>
                <br />
                {c.limits.map((x) => fmt(BigInt(x) * 1000000000000n)).join(" / ")}
                <br />
                Sets allocated · {c.fills.join(" / ")}
              </p>
            ))}
          </details>
          <p className="sub">
            Rehearsals stay in this browser. Switching wallets simulates perspectives. Local keys cannot
            protect against someone who controls this device.
          </p>
        </aside>
      </div>
    </section>
  );
}
function Buyer({
  r,
  j,
  update,
  busy,
  setBusy,
}: {
  r: Round;
  j: number;
  update: (a: Round) => void;
  busy: string;
  setBusy: (s: string) => void;
}) {
  const { t } = r,
    { prices, deposit, max } = economics(t);
  const [value, V] = useState(""),
    [limits, L] = useState([20, 20]),
    [step, S] = useState(0),
    [err, E] = useState("");
  const amount = wei(value),
    valid = amount >= 0n && amount <= deposit,
    available = prices.map((p, i) => (valid ? Math.min(max[i], Number(amount / p)) : 0)),
    caps = available.map((a, i) => Math.min(a, limits[i]));
  const reset = useCallback(() => {
    V("");
    L([20, 20]);
    S(0);
    E("");
  }, []);
  useEffect(() => {
    addEventListener("pagehide", reset);
    return () => removeEventListener("pagehide", reset);
  }, [reset]);
  async function commit() {
    setBusy("Preparing encryption…");
    try {
      const a = await mutate(r, async (a) => {
        if (a.out || a.joined[j] || expired(a)) throw Error("Slot closed or already used.");
        const slot = hash([key(t), j, crypto.randomUUID()]);
        await vault({ slot, caps });
        setBusy("Pending local inclusion…");
        await new Promise((ok) => setTimeout(ok, 450));
        if (expired(a)) throw Error("Enrollment closed.");
        a.joined[j] = slot;
        if (joined(a) === 3) a.wait = Date.now() + 2000;
      });
      reset();
      update(a);
    } catch (e) {
      reset();
      E((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <h3>{step ? "Review privately" : "What is the most you would spend?"}</h3>
      {err && <p role="alert">{err}</p>}
      {!step ? (
        <>
          <div className="amount">
            <button
              type="button"
              aria-label="Decrease budget"
              onClick={() => V(fmt(amount > prices[1] ? amount - prices[1] : 0n))}
            >
              −
            </button>
            <input
              aria-label="Private budget"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={value}
              onChange={(e) => {
                V(e.target.value);
                E("");
              }}
            />
            <span>tBNB</span>
            <button
              type="button"
              aria-label="Increase budget"
              onClick={() =>
                V(fmt(amount + prices[1] > deposit ? deposit : (amount < 0n ? 0n : amount) + prices[1]))
              }
            >
              +
            </button>
          </div>
          {value && !valid && <p role="alert">Enter 0 to {coin(deposit)} with up to 18 decimal places.</p>}
        </>
      ) : (
        <p>
          <LockKeyhole size={17} /> Only on your screen · {value} tBNB maximum
        </p>
      )}
      <div
        className={
          "offers " + (prices.some((p) => fmt(p).length > 12 || fmt(deposit).length > 12) ? "long" : "")
        }
      >
        {caps.map((n, i) => (
          <div key={i}>
            <Mark lit={n > 0} />
            <small>
              {"AB"[i]} · {t.pieces[i]} pieces
            </small>
            <h3>{n} sets</h3>
            <p>
              {n * 5} pieces
              <br />
              {coin(prices[i])} / set
            </p>
            <b>{coin(prices[i] * BigInt(n))}</b> max cost
            <p>{coin(deposit - prices[i] * BigInt(n))} back at full fill</p>
            {!step && (
              <>
                <select
                  aria-label={"Cap " + "AB"[i]}
                  value={limits[i] === 20 ? 20 : Math.min(limits[i], available[i])}
                  onChange={(e) => L(limits.map((v, k) => (k === i ? +e.target.value : v)))}
                >
                  <option value="20">Up to budget</option>
                  <option value="0">Opt out</option>
                  {Array.from({ length: Math.min(19, available[i]) }, (_, x) => (
                    <option key={x} value={x + 1}>
                      {x + 1} sets max
                    </option>
                  ))}
                </select>
                {valid && !available[i] && <p>Short {coin(prices[i] - amount)} for one set</p>}
              </>
            )}
          </div>
        ))}
      </div>
      <p>
        Five pieces make one miner only after graduation. Any fill from zero to your chosen maximum is
        allowed.
      </p>
      <div className="note">
        <small>Public deposit · fixed to hide your limit</small>
        <h3>{coin(deposit)}</h3>Gas separate · 0 in practice. Locked until decision or expiry by{" "}
        <Time n={t.deadline} />. Claim unused funds or a full refund on failure.
        {step > 0 && (
          <>
            <p>
              Others see your address, timing and deposit. They see the selected fills and refunds after
              settlement.
            </p>
            <code>{t.wallets[j]}</code>
            <p>Practice / 97 · Simulated balance {coin(deposit * 2n)} · Enough to cover lock and gas.</p>
          </>
        )}
      </div>
      {step === 2 && (
        <p role="status">
          Awaiting practice wallet · No real signature. Local TFHE keys stay in this browser.
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={!valid || !!busy}
          onClick={() => (step === 2 ? commit() : S(step + 1))}
        >
          {["Review privately", "Review deposit", "Encrypt my choices"][step]}
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => {
            reset();
            if (step === 2) {
              E("Wallet rejected. Nothing locked.");
              scrollTo({ top: 0, behavior: "instant" });
            }
          }}
        >
          {["Reset", "Cancel", "Reject request"][step]}
        </button>
        {step === 1 && (
          <button type="button" onClick={() => S(0)}>
            Edit
          </button>
        )}
      </div>
    </>
  );
}
export function Mine() {
  const [list, A] = useState<Round[]>([]),
    [value, V] = useState(""),
    [msg, M] = useState("");
  useEffect(() => {
    A(readList());
  }, []);
  return (
    <section className="wrap section">
      <small>Practice / This browser</small>
      <h2>My rounds</h2>
      {!!list.length &&
        ["Action required", "Pending", "Completed"].map((n, k) => (
          <div key={n}>
            <h3>{n}</h3>
            {list
              .filter(
                (r) =>
                  (r.out
                    ? r.claimed.some((_, i) => due(r, i) > 0n)
                      ? 0
                      : 2
                    : expired(r) || r.wait
                      ? 0
                      : 1) === k,
              )
              .map((r) => (
                <a className="line" key={r.link} href={url(r, !!r.out)}>
                  <b>
                    {r.t.name} · {short(hash(r.t))}
                  </b>
                  {r.out
                    ? coin(r.claimed.reduce((s, _, i) => s + due(r, i), 0n)) + " due"
                    : expired(r)
                      ? "Unlock refunds"
                      : r.wait
                        ? "Check result"
                        : joined(r) + " of 3 joined"}{" "}
                  →
                </a>
              ))}
          </div>
        ))}
      {!list.length && <p>No local rounds yet. Create one or paste a practice invite.</p>}
      <label>
        Find an invitation
        <input value={value} onChange={(e) => V(e.target.value)} />
      </label>
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            try {
              const u = new URL(value, location.origin);
              if (u.origin !== location.origin || !u.pathname.startsWith("/r/practice/")) throw Error();
              location.assign(u.href);
            } catch {
              M("Paste a local FIVE practice URL.");
            }
          }}
        >
          Look up
        </button>
        <a href="/new">Open workspace →</a>
      </div>
      {msg}
    </section>
  );
}
