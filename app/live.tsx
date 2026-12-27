"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getAddress, toQuantity, ZeroAddress } from "ethers";
import { fmt, wei } from "../domain";
import { type State, separateData, deployData, iface, lock, prices } from "../live/state";
import historyList from "../live/rounds.json";
import { rounds as evidence, role, flagship, totals } from "../live/records";
import type { Entry } from "../live/verify";
import { Clip, short, download, Time } from "./common";
import { Mark } from "./art";
type Choice = { name: string; provider: Wallet };
type Wallet = {
  isConnected?: () => boolean;
  selectedAddress?: string | null;
  request: (r: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (e: string, f: () => void) => void;
  removeListener?: (e: string, f: () => void) => void;
};
const wallet = () => (window as Window & { ethereum?: Wallet }).ethereum;
const explorer = "https://testnet.bscscan.com/";
const money = (v: string | bigint) => fmt(BigInt(v)) + " tBNB";
const seconds = (v: number) => new Date(v * 1000).toUTCString();
const remaining = (seconds: number) =>
  seconds <= 0
    ? "Deadline reached"
    : seconds < 60
      ? seconds + " seconds"
      : Math.floor(seconds / 3600) + "h " + Math.floor((seconds % 3600) / 60) + "m";
const wait = (n: number) => new Promise((ok) => setTimeout(ok, n));
const labels = ["Collecting", "Awaiting proof", "Settled", "No fill", "Expired"];
async function get(q = "") {
  const r = await fetch("/api/live" + q, { cache: "no-store" });
  const a = await r.json();
  if (a.error) throw Error(a.error);
  return a;
}
function connector(w?: Wallet) {
  async function request(method: string, params: unknown[] = []) {
    if (!w) throw Error("No wallet detected. Open in a browser with an injected testnet wallet.");
    if (method === "eth_sendTransaction" && w.isConnected?.() === false)
      throw Error("Wallet disconnected. Unlock it and reconnect, then refresh this page.");
    try {
      return await w.request({ method, params });
    } catch (error) {
      const err = error as {
        code?: unknown;
        cause?: { code?: unknown };
        data?: { originalError?: { code?: unknown } };
      };
      const codes = [err?.code, err?.cause?.code, err?.data?.originalError?.code];
      if (codes.some((v) => Number(v) === 4001 || v === "ACTION_REJECTED"))
        throw Object.assign(Error("Rejected"), { code: 4001 });
      if (Number(err?.code) === 4902) throw error;
      if (codes.some((v) => Number(v) === 4100))
        throw Error(
          "Wallet permission denied (4100). Review site access for your test account. If it persists, check extension restrictions or choose another wallet.",
        );
      if (codes.some((v) => Number(v) === 4900))
        throw Error("Wallet disconnected. Unlock the extension and reconnect.");
      if (codes.some((v) => Number(v) === 4901))
        throw Error("Switch your wallet to BSC Testnet. Your wallet lost the network connection.");
      if (codes.some((v) => [4200, -32601].includes(Number(v))))
        throw Error(
          `This wallet does not support ${method}. Try its site settings or choose another wallet.`,
        );
      if (Number(err?.code) === -32002)
        throw Error("A request is already open. Finish it in your wallet before retrying.");
      const hint =
        method === "eth_sendTransaction"
          ? "Check wallet activity before retrying."
          : method === "eth_estimateGas"
            ? "Refresh the round and check the deposit and network."
            : "Check the wallet connection and retry.";
      const code = Number.isSafeInteger(err?.code) ? ` (${err.code})` : "";
      throw Error(`Wallet request failed at ${method}${code}. ${hint}`);
    }
  }
  async function gasEstimate(tx: {
    chainId: string;
    data: string;
    from: string;
    value: string;
    to?: string;
  }) {
    try {
      return BigInt((await request("eth_estimateGas", [tx])) as string);
    } catch (error) {
      if (!(error instanceof Error && error.message.startsWith("Wallet request failed at eth_estimateGas")))
        throw error;
      // The fallback receives only the public transaction, including encrypted inputs.
      const rpc = async (method: string, params: unknown[]) => {
        const r = await fetch("https://bsc-testnet.bnbchain.org", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "omit",
          signal: AbortSignal.timeout(9000),
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        });
        const { result } = await r.json();
        if (!r.ok || !/^0x[0-9a-f]+$/i.test(result)) throw error;
        return BigInt(result);
      };
      try {
        if ((await rpc("eth_chainId", [])) !== 97n) throw error;
        const gas = await rpc("eth_estimateGas", [tx]);
        if (gas < 21000n) throw error;
        return gas;
      } catch {
        throw error;
      }
    }
  }
  async function identity(connect = false) {
    const accounts = (await request(connect ? "eth_requestAccounts" : "eth_accounts")) as string[];
    if (Number(await request("eth_chainId")) !== 97)
      throw Error("Switch your wallet to BSC Testnet, chain 97. No transaction sent.");
    if (!accounts?.[0]) throw Error("No authorized account. Unlock the wallet and review site access.");
    if (w?.selectedAddress && w.selectedAddress.toLowerCase() !== accounts[0].toLowerCase())
      throw Error("Active account differs from the authorized wallet. Reconnect.");
    return getAddress(accounts[0]);
  }
  async function permissions(who: string) {
    if (!w) throw Error("Wallet disconnected.");
    let list: unknown;
    try {
      list = await w.request({ method: "wallet_getPermissions" });
    } catch (e) {
      const code = Number((e as { code?: number })?.code);
      if (code === 4100) throw Error("Wallet permission denied (4100). Review site access.");
      if (code === 4001) throw Object.assign(Error("Rejected"), { code });
      if (code === 4900 || code === 4901) throw Error("Wallet disconnected. Reconnect.");
      if (Number.isFinite(code) && ![-32601, 4200].includes(code))
        throw Error("Could not check wallet permissions. Reconnect and retry.");
      return;
    }
    if (!Array.isArray(list)) return;
    for (const permission of list) {
      for (const c of permission?.caveats ?? []) {
        if (!Array.isArray(c?.value)) continue;
        if (
          c.type === "restrictReturnedAccounts" &&
          !c.value.some((x: unknown) => String(x).toLowerCase() === who.toLowerCase())
        )
          throw Error("Wallet permission denied (4100). Grant this account site access and reconnect.");
        if (
          c.type === "restrictNetworkSwitching" &&
          !c.value.some((x: unknown) => Number(x) === 97 || x === "eip155:97")
        )
          throw Error("Switch your wallet to BSC Testnet and allow this network in site permissions.");
      }
    }
  }
  return { request, gasEstimate, identity, permissions };
}
function remember(hash: string) {
  localStorage.setItem("live97-" + hash, "1");
}
function Details({ s }: { s: State }) {
  return (
    <>
      <small>Contract rules · chain 97</small>
      <h3>One deposit, two offers</h3>
      <div className="line">
        A · 30 pieces<b>6 × 0.00101 tBNB</b>
      </div>
      <div className="line">
        B · 50 pieces<b>10 × 0.000606 tBNB</b>
      </div>
      <p>
        Each option costs 0.00606 tBNB. B wins a tie. One set per willing wallet per pass, in the order below.
        Earlier seats can receive one extra set.
      </p>
      <details>
        <summary>Seats, rules & bytecode</summary>
        {s.users.map((v, i) => (
          <div key={v}>
            {i + 1} {s.version === 1 && i === 0 ? "Creator & seller" : ""} <Clip value={v} label={v} />
          </div>
        ))}
        {s.recipient && (
          <p>
            Creator {s.creator}
            <br />
            Recipient {s.recipient}
          </p>
        )}
        <p>Rules fingerprint</p>
        <code>{s.digest}</code>
        <p>Runtime · {s.compiler}</p>
        <code>{s.runtimeHash}</code>
        <p>
          Direct deployment. Five pieces per set, up to three sets of A or five of B. Invalid caps count as
          zero. Mock costs include the fee. No actual token or NFT.
        </p>
      </details>
      <p>
        Enroll by <Time n={s.close * 1000} />
      </p>
      <p>
        Proof by <Time n={s.deadline * 1000} />
      </p>
      <p>
        Incomplete enrollment or a late proof unlocks full refunds through expiry. Each wallet claims
        separately. Gas is additional.
      </p>
      <details>
        <summary>Recover without the creator</summary>
        <p>
          After either deadline, anyone can call expire if the corresponding step is unfinished. Once
          resolved, each connected seat calls claim for its own available balance. Both calls send zero tBNB
          plus network gas.
        </p>
        <code>
          expire() · {iface.encodeFunctionData("expire")}
          <br />
          claim() · {iface.encodeFunctionData("claim")}
        </code>
        <p>Use the verified address below on BSC Testnet only. Never transfer funds directly.</p>
      </details>
      <a href={explorer + "address/" + s.address} target="_blank" rel="noreferrer">
        Contract {short(s.address)} ↗
      </a>
      <div>
        <Clip value={location.origin + "/live/" + s.deploy} label="Copy public invite" />
      </div>
    </>
  );
}
const caseNames = [
  "A fills",
  "B fills",
  "Neither fills",
  "Tie · B priority",
  "Oversubscribed",
  "Enrollment expired",
  "Proof expired",
  "Invalid caps · 99 each",
];
export function Evidence({ s }: { s: State }) {
  const [message, M] = useState(""),
    [checking, B] = useState(false);
  const entry = (evidence as Entry[]).find((x) => x.deploy === s.deploy);
  if (!entry)
    return (
      <a className="line" href={explorer + "tx/" + s.deploy}>
        Check deployment on BscScan ↗
      </a>
    );
  const totalGas = entry.rows.reduce((v, r) => v + BigInt(r.gasWei), 0n);
  return (
    <div className="audit">
      <small>Recorded testnet · financial record</small>
      <h3>Follow the funds</h3>
      {(historyList as string[]).indexOf(s.deploy) === 7 && (
        <p>
          Negative control. The third test client supplied encrypted caps of 99 for both offers. Both exceeded
          the published limits and contributed zero.
        </p>
      )}
      <div className="line">
        Deposited<b>{money(lock * BigInt(s.count))}</b>
      </div>
      <div className="line">
        Seller proceeds<b>{money(s.sellerWei)}</b>
      </div>
      <div className="line">
        Returned to buyers<b>{money(s.refundWei.reduce((v, x) => v + BigInt(x), 0n))}</b>
      </div>
      <div className="line">
        Network gas · separate<b>{money(totalGas)}</b>
      </div>
      <p>
        {s.version === 2
          ? "The creator has no seat. Only the separate recipient can withdraw sale proceeds."
          : "Seat 1 claims its refund and seller proceeds together."}{" "}
        {s.deploy === flagship.deploy
          ? "One standard MetaMask participant and two restricted signing wallets took part in this controlled test."
          : "All wallets share one test operator."}
      </p>
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={checking}
          onClick={async () => {
            B(true);
            M("Checking the deployed code, transactions and result…");
            try {
              const a = await getAudit(s.deploy);
              M(
                "Fresh read · " +
                  a.source +
                  " · " +
                  new Date(a.at).toUTCString() +
                  " · " +
                  a.value.count +
                  " receipts matched. " +
                  (a.value.signed
                    ? "On-chain KMS signature check passed."
                    : "Expiry confirmed. No signed settlement.") +
                  " All deposits accounted for. Block " +
                  a.value.block +
                  (a.failed.length ? " · fallback after " + a.failed.join(", ") : ""),
              );
            } catch (e) {
              M(
                e instanceof Error && e.message.includes("Mismatch")
                  ? e.message
                  : "Live verification unavailable. Only the archived record is shown.",
              );
            } finally {
              B(false);
            }
          }}
        >
          Verify on chain
        </button>
        <button type="button" onClick={() => download(entry, "five-evidence-" + s.address)}>
          Save evidence
        </button>
      </div>
      <p role="status">{message}</p>
      {s.deploy === flagship.deploy && (
        <div>
          <small>MetaMask round · BscScan</small>
          {entry.rows.map((r) => {
            const label =
              r.action === "finish"
                ? "Signed settlement"
                : r.action === "join" && r.i === 0
                  ? "MetaMask commitment"
                  : r.action === "claim" && r.i === 3
                    ? "Recipient withdrawal"
                    : r.action === "claim" && r.i === 0
                      ? "MetaMask buyer refund"
                      : "";
            return label ? (
              <a
                className="line"
                key={r.hash}
                href={explorer + "tx/" + r.hash}
                target="_blank"
                rel="noreferrer"
              >
                {label}
                <b>#{r.block} ↗</b>
              </a>
            ) : null;
          })}
        </div>
      )}
      <details>
        <summary>Archived wallet balances & gas</summary>
        {entry.balances.map((v, i) => (
          <div key={v.user}>
            <h3>{role(i)}</h3>
            <Clip value={v.user} />
            <div className="line">
              Before<b>{money(v.startWei)}</b>
            </div>
            <div className="line">
              After<b>{money(v.endWei)}</b>
            </div>
            <div className="line">
              Gas<b>{money(v.gasWei)}</b>
            </div>
            <div className="line">
              Net change<b>{money(v.deltaWei)}</b>
            </div>
          </div>
        ))}
      </details>
      <details>
        <summary>Transaction history · BscScan</summary>
        {entry.rows.map((v) => (
          <a className="line" key={v.hash} href={explorer + "tx/" + v.hash} target="_blank" rel="noreferrer">
            <span>
              {role(v.i)} · {v.action}
            </span>
            <b>#{v.block} ↗</b>
          </a>
        ))}
      </details>
      {s.handles.length > 0 && (
        <details>
          <summary>Ordered public outputs</summary>
          <p>
            Choice, then the three allocations. Deposits and withdrawals are also public. A timeout can still
            leave output handles available.
          </p>
          {s.handles.map((h) => (
            <code key={h}>{h}</code>
          ))}
        </details>
      )}
    </div>
  );
}
async function getAudit(hash: string) {
  const a = await (await fetch("/api/audit?deploy=" + hash, { cache: "no-store" })).json();
  if (a.error) throw Error(a.error);
  return a;
}
export default function Live({ deploy }: { deploy?: string }) {
  const [choices, Choices] = useState<Choice[]>([]);
  const [chosen, Choose] = useState<Wallet>();
  useEffect(() => {
    const found: Choice[] = [];
    const announce = (event: Event) => {
      const { provider, info } = (event as CustomEvent).detail ?? {};
      if (
        typeof provider?.request !== "function" ||
        typeof info?.name !== "string" ||
        found.some((x) => x.provider === provider)
      )
        return;
      found.push({ name: info.name.slice(0, 48), provider });
      Choices([...found]);
      Choose((old) => old ?? provider);
    };
    window.addEventListener("eip6963:announceProvider", announce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    const legacy = wallet();
    if (legacy && !found.length) {
      found.push({ name: "Browser wallet", provider: legacy });
      Choices([...found]);
      Choose(legacy);
    }
    return () => window.removeEventListener("eip6963:announceProvider", announce);
  }, []);
  const [elapsed, Elapsed] = useState(0);
  const [s, S] = useState<State>(),
    [account, A] = useState(""),
    [msg, M] = useState(""),
    [busy, B] = useState(""),
    [fresh, F] = useState(""),
    [pending, P] = useState(""),
    [last, T] = useState(""),
    [list, L] = useState<string[]>([]),
    [review, R] = useState(false),
    [amount, V] = useState(""),
    [limits, C] = useState([5, 5]),
    [split, Split] = useState(true),
    [first, First] = useState(""),
    [recipient, Recipient] = useState(""),
    [claims, Claims] = useState<string[]>([]),
    [finding, Finding] = useState(false),
    [other, O] = useState(["", ""]),
    [duration, D] = useState("60"),
    [grace, G] = useState("60"),
    [lookup, U] = useState(""),
    [gas, H] = useState(""),
    [stale, Q] = useState(true);
  useEffect(() => {
    Elapsed(0);
    if (!busy) return;
    const start = Date.now();
    const timer = setInterval(() => Elapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [busy]);
  const cancel = useRef<null | (() => void)>(null),
    [phase, Stage] = useState(""),
    [preparing, Prep] = useState("");
  const worker = useRef<Worker | null>(null),
    epoch = useRef(0),
    active = useRef(false);
  const reset = useCallback(() => {
    R(false);
    V("");
    C([5, 5]);
    H("");
  }, []);
  const pkey = "five-pending97-" + (deploy || "create");
  const refresh = useCallback(async () => {
    try {
      const a = await get(deploy ? "?deploy=" + deploy : "");
      if (deploy) {
        S(a.value);
        remember(a.value.deploy);
      }
      F(a.source + " · block " + a.value.block + " · " + seconds(a.value.time));
      Q(false);
      return a.value;
    } catch {
      Q(true);
      throw Error(
        "Fresh chain read unavailable or inconsistent. Check the deployment hash and retry. Actions paused.",
      );
    }
  }, [deploy]);
  const reconcile = useCallback(
    async (hash: string) => {
      const a = await get("?tx=" + hash + (deploy ? "&round=" + deploy : ""));
      if (a.value.hash !== hash || (deploy && a.value.to?.toLowerCase() !== a.value.contract?.toLowerCase()))
        throw Error("Receipt mismatch");
      localStorage.removeItem(pkey);
      P("");
      T(hash);
      if (!a.value.success) throw Error("Transaction reverted. Only gas was charged. Refresh the round.");
      if (!deploy) {
        remember(hash);
        location.assign("/live/" + hash);
        return;
      }
      await refresh();
      M("Confirmed on chain 97 · block " + a.value.block);
    },
    [deploy, pkey, refresh],
  );
  useEffect(() => {
    const w = chosen;
    const clear = () => {
      epoch.current++;
      cancel.current?.();
      worker.current?.terminate();
      worker.current = null;
      cancel.current = null;
      Stage("");
      Prep("");
      reset();
      A("");
      Claims([]);
      B("");
      active.current = false;
      M("Wallet changed. Reconnect to continue.");
    };
    w?.on?.("accountsChanged", clear);
    w?.on?.("chainChanged", clear);
    w?.on?.("disconnect", clear);
    addEventListener("pagehide", clear);
    return () => {
      w?.removeListener?.("accountsChanged", clear);
      w?.removeListener?.("chainChanged", clear);
      w?.removeListener?.("disconnect", clear);
      removeEventListener("pagehide", clear);
    };
  }, [reset, chosen]);
  useEffect(() => {
    L([
      ...new Set([
        ...Object.keys(localStorage)
          .filter((k) => k.startsWith("live97-"))
          .map((k) => k.slice(7)),
        ...evidence.map((x) => x.deploy),
      ]),
    ]);
    const hash = localStorage.getItem(pkey);
    if (hash) {
      P(hash);
      reconcile(hash).catch((e) => M(e.message));
    }
    refresh().catch((e) => M(e.message));
    const timer = setInterval(() => {
      if (!active.current) refresh().catch(() => Q(true));
    }, 20000);
    return () => {
      clearInterval(timer);
      cancel.current?.();
      worker.current?.terminate();
    };
  }, [refresh, reconcile, pkey]);
  const j = s?.users.indexOf(account) ?? -1;
  const eligible = !!s && s.phase === 0 && s.time < s.close && j >= 0 && !s.joined[j];
  useEffect(() => {
    if (!eligible || !account || !window.Worker || !window.crossOriginIsolated) return;
    const w = new Worker("/proof.js", { type: "module" });
    worker.current = w;
    const release = () => {
      if (worker.current === w && !cancel.current) {
        w.terminate();
        worker.current = null;
        Prep("");
      }
    };
    const idle = setTimeout(release, 120000);
    w.onmessage = (e) => {
      if (e.data.error) release();
      else if (e.data.stage) Prep(e.data.stage);
    };
    w.onerror = release;
    w.postMessage({ warm: true, progress: true });
    return () => {
      clearTimeout(idle);
      release();
    };
  }, [eligible, account]);
  const amountWei = wei(amount),
    valid = amountWei >= 0n && amountWei <= lock;
  const caps = prices.map((p, i) => (valid ? Math.min(limits[i], Number(amountWei / p)) : 0));
  async function sdk(payload: object) {
    if (!crossOriginIsolated || !window.Worker)
      throw Error(
        "Isolated workers unavailable. Open a supported browser. Read-only inspection remains available.",
      );
    const w = worker.current || new Worker("/proof.js", { type: "module" });
    Stage("Preparing secure worker");
    Prep("");
    worker.current = w;
    try {
      return await new Promise<{ inputs: string[]; proof: string; clear: string; handles: string[] }>(
        (ok, fail) => {
          const t = setTimeout(
            () => fail(Error("Proof timed out. Retry without sending a deposit.")),
            360000,
          );
          cancel.current = () => {
            clearTimeout(t);
            w.terminate();
            fail(Error("Proof cancelled. No transaction sent. Re-enter your choices to retry."));
          };
          w.onmessage = (e) => {
            if (e.data.stage) {
              Stage(e.data.stage);
              return;
            }
            clearTimeout(t);
            if (e.data.error) fail(Error(e.data.error));
            else ok(e.data);
          };
          w.onerror = () => {
            clearTimeout(t);
            fail(Error("Could not load the Zama worker. Retry online."));
          };
          w.postMessage({ ...payload, progress: true });
        },
      );
    } finally {
      w.terminate();
      if (worker.current === w) {
        worker.current = null;
        cancel.current = null;
        Stage("");
      }
    }
  }
  async function run(action: string) {
    if (active.current) return;
    active.current = true;
    const { request, gasEstimate, identity, permissions } = connector(chosen);
    const gen = epoch.current;
    let step = "checking wallet and round";
    M("");
    H("");
    T("");
    B(
      action === "access"
        ? "Choose your test account in the wallet permissions panel…"
        : action === "connect"
          ? "Open your wallet to approve the connection…"
          : "Reading chain 97…",
    );
    try {
      if (action === "switch") {
        try {
          await request("wallet_switchEthereumChain", [{ chainId: "0x61" }]);
        } catch (e) {
          if ((e as { code?: number }).code !== 4902) throw e;
          await request("wallet_addEthereumChain", [
            {
              chainId: "0x61",
              chainName: "BSC Testnet",
              nativeCurrency: { name: "Test BNB", symbol: "tBNB", decimals: 18 },
              rpcUrls: ["https://bsc-testnet.bnbchain.org"],
              blockExplorerUrls: ["https://testnet.bscscan.com"],
            },
          ]);
        }
        if (Number(await request("eth_chainId")) !== 97)
          throw Error("Network unchanged. Choose BSC Testnet in your wallet.");
        M("BSC Testnet selected. Reconnect your test wallet.");
        return;
      }
      if (action === "refresh") {
        if (pending) await reconcile(pending);
        else await refresh();
        return;
      }
      if (action === "connect" || action === "access") {
        if (action === "access") {
          reset();
          A("");
          Claims([]);
          await Promise.race([
            request("wallet_requestPermissions", [{ eth_accounts: {} }]),
            wait(90000).then(() => {
              throw Error(
                "Check the permissions panel in your wallet. Finish or cancel the request, then reconnect.",
              );
            }),
          ]);
        }
        const who = await Promise.race([
          identity(true),
          wait(60000).then(() => {
            throw Error(
              "Check the wallet panel or extension for a pending request, then reconnect. Maximize the window if the buttons are hidden.",
            );
          }),
        ]);
        if ((await identity()) !== who) throw Error("Wallet changed. Reconnect to continue.");
        epoch.current++;
        A(who);
        Claims([]);
        reset();
        M("");
        return;
      }
      if (localStorage.getItem(pkey)) throw Error("Check the pending transaction first.");
      const who = await identity();
      if (who !== account) throw Error("Wallet changed. Reconnect.");
      const a = await refresh();
      let data = "",
        value = 0n,
        to: string | undefined;
      if (action === "create") {
        const address = (value: string) => {
          try {
            return getAddress(value.trim());
          } catch {
            throw Error(
              "Enter a valid public wallet address for every role. Check spelling and capitalization.",
            );
          }
        };
        const users = [split ? address(first) : who, ...other.map(address)];
        if (new Set(users).size !== 3 || users.includes(ZeroAddress))
          throw Error("Use three distinct, nonzero buyer addresses.");
        if (![duration, grace].every((v) => Number.isInteger(+v) && +v > 0) || +duration + +grace > 10079)
          throw Error("Use whole minutes from 1 up to one week in total.");
        if (
          split &&
          (new Set([who, address(recipient), ...users]).size !== 5 || address(recipient) === ZeroAddress)
        )
          throw Error("All five roles must have distinct nonzero addresses.");
        data = split
          ? separateData(
              address(recipient),
              users,
              a.time + 60 * Number(duration),
              a.time + 60 * (+duration + +grace),
            )
          : deployData(users, a.time + 60 * Number(duration), a.time + 60 * (+duration + +grace));
      } else {
        if (!s || s.digest !== a.digest) throw Error("Rules changed. Stop.");
        to = s.address;
        if (action === "join") {
          if (!valid || j < 0 || a.joined[j] || a.phase !== 0 || a.time >= a.close)
            throw Error("Invalid limit, closed round or occupied seat.");
          value = lock;
          if (BigInt((await request("eth_getBalance", [who, "latest"])) as string) <= lock)
            throw Error("Insufficient tBNB for the deposit and gas.");
          B("Encrypting both choices · preparing Zama proof…");
          if (epoch.current !== gen) throw Error("Wallet changed. Reconnect.");
          step = "generating the encrypted commitment";
          const p = await sdk({ caps, account: who, contract: to });
          step = "encoding the proof";
          data = iface.encodeFunctionData("join", [...p.inputs, p.proof]);
          reset();
        } else if (action === "finish") {
          if (a.phase !== 1 || a.time >= a.deadline) throw Error("Proof window closed.");
          B("Retrieving signed Zama result…");
          const p = await sdk({ handles: a.handles });
          if (JSON.stringify(p.handles) !== JSON.stringify(a.handles)) throw Error("Unexpected proof order.");
          data = iface.encodeFunctionData("finish", [p.clear, p.proof]);
        } else data = iface.encodeFunctionData(action);
      }
      if (epoch.current !== gen || (await identity()) !== who) throw Error("Account changed.");
      if (action === "claim") {
        const seat = a.recipient === who ? 3 : a.users.indexOf(who);
        if (seat < 0 || BigInt(a.due[seat]) === 0n) throw Error("Nothing is due to this wallet.");
      }
      if (action === "join" || action === "finish") {
        const current = await refresh();
        if (
          current.digest !== s?.digest ||
          current.phase !== a.phase ||
          current.time >= (current.phase ? current.deadline : current.close) ||
          (action === "join" && current.joined[j])
        )
          throw Error("Round changed while preparing. Read the updated state.");
      }
      const [sender] = (await request("eth_accounts")) as string[];
      if (!sender || getAddress(sender) !== who) throw Error("Account changed. Reconnect.");
      const tx = { from: sender, ...(to ? { to } : {}), data, value: toQuantity(value), chainId: "0x61" };
      B("Checking balance and gas…");
      step = "checking gas and balance";
      const estimate = await gasEstimate(tx);
      const gasPrice = BigInt((await request("eth_gasPrice")) as string);
      H(money(estimate * gasPrice));
      if (BigInt((await request("eth_getBalance", [who, "latest"])) as string) < value + estimate * gasPrice)
        throw Error("Insufficient tBNB after gas.");
      await permissions(who);
      if ((await identity()) !== who || gen !== epoch.current || localStorage.getItem(pkey))
        throw Error("Wallet or pending status changed.");
      B(
        "Awaiting wallet approval… " +
          (action === "join"
            ? "Deposit 0.00303 tBNB"
            : action === "create"
              ? "Deploy · gas only"
              : action === "claim"
                ? "Withdraw · gas only"
                : action === "expire"
                  ? "Unlock refunds · gas only"
                  : "Verify result · gas only"),
      );
      step = "requesting wallet approval";
      const hash = (await request("eth_sendTransaction", [
        { ...tx, gas: toQuantity((estimate * 12n) / 10n) },
      ])) as string;
      if (!/^0x[0-9a-f]{64}$/i.test(hash))
        throw Error("No valid transaction reference. Inspect wallet activity.");
      localStorage.setItem(pkey, hash);
      P(hash);
      T(hash);
      B("Pending inclusion · do not resend");
      await wait(2300);
      await reconcile(hash);
    } catch (e) {
      const x = e as { code?: number; message?: string };
      if (action === "join" && gen === epoch.current) reset();
      if (x.message?.startsWith("Wallet permission denied")) {
        A("");
        Claims([]);
        reset();
      }
      M(
        x.code === 4001
          ? "Wallet rejected. No new transaction approved."
          : e instanceof Error &&
              e.constructor === Error &&
              !x.code &&
              x.message &&
              x.message.length < 155 &&
              !x.message.includes("0x")
            ? x.message
            : "Stopped while " + step + ". Check wallet activity and refresh the round. No automatic retry.",
      );
    } finally {
      if (gen === epoch.current || action === "connect" || action === "access") {
        active.current = false;
        B("");
      }
    }
  }
  const blocked = !!busy || !!pending || stale;
  const act = (label: string, action: string) => (
    <button type="button" className="primary" disabled={blocked} onClick={() => run(action)}>
      {label}
    </button>
  );
  const expired = s && s.phase < 2 && s.time >= (s.phase ? s.deadline : s.close);
  return (
    <section className="wrap section compact live">
      <div className="row role">
        <a href="/live">
          <small>Live testnet · BSC 97</small>
        </a>
        <button type="button" disabled={!!busy} onClick={() => run("connect")}>
          {account ? short(account) : "Connect wallet"}
        </button>
      </div>
      {choices.length > 0 && (
        <div className="actions">
          <label>
            {account ? `Wallet · ${short(account)}` : "Wallet"}
            <select
              aria-label="Wallet provider"
              disabled={!!busy || !!pending}
              value={choices.findIndex((x) => x.provider === chosen)}
              onChange={(e) => {
                epoch.current++;
                worker.current?.terminate();
                worker.current = null;
                Prep("");
                reset();
                A("");
                Claims([]);
                M("Wallet changed. Reconnect to continue.");
                Choose(choices[Number(e.target.value)].provider);
              }}
            >
              {choices.map((x, i) => (
                <option key={`${x.name}-${i}`} value={i}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          {(account || msg.includes("4100") || msg.includes("authorized account")) && (
            <button type="button" disabled={!!busy || !!pending} onClick={() => run("access")}>
              Review site access
            </button>
          )}
        </div>
      )}
      <div className="liveStatus" aria-live="polite">
        <span>
          {stale && fresh ? "Read paused · last observation only · " : ""}
          {fresh || "Reading chain…"}
        </span>
        <button type="button" disabled={!!busy} onClick={() => run("refresh")}>
          {pending ? "Check transaction" : "Refresh"}
        </button>
      </div>
      {!busy && msg.startsWith("Switch your wallet") && (
        <button type="button" onClick={() => run("switch")}>
          Switch to BSC Testnet
        </button>
      )}
      {(msg || busy || pending || last) && (
        <div className={"notice " + (busy ? "working" : "")} role="status">
          {busy ? (
            <>
              <strong>{phase || busy}</strong>
              {busy.startsWith("Awaiting wallet") && (
                <p>
                  Check chain 97 {s ? "and contract " + short(s.address) : ""}. Reject any unexpected value or
                  network.
                </p>
              )}
              <span className="timer" aria-hidden="true">
                {" "}
                {elapsed}s
              </span>
              {(busy.startsWith("Encrypt") || busy.startsWith("Retrieving")) && (
                <div>
                  <p>Keep this tab visible. Your wallet has not sent a transaction.</p>
                  {phase && (
                    <button type="button" onClick={() => cancel.current?.()}>
                      Cancel proof
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            msg
          )}{" "}
          {gas && "Estimated gas " + gas}{" "}
          {(pending || last) && (
            <a href={explorer + "tx/" + (pending || last)} target="_blank" rel="noreferrer">
              {" "}
              {pending ? "Pending" : "Transaction"} {short(pending || last)} ↗
            </a>
          )}
        </div>
      )}
      {!deploy ? (
        <div className="workspace">
          <div>
            <a href="/live#recover" className="line">
              Find a round or recover a deposit →
            </a>

            <small>Testnet only · fixed scale</small>
            <h2>
              Open a <em>live round.</em>
            </h2>
            <a href={"/live/" + evidence[0].deploy} className="line">
              Inspect the MetaMask settlement ↗
            </a>
            <p>
              {split
                ? "Recommended · v2 keeps five roles separate. You create the round. A different wallet receives proceeds. Only the three buyers can take seats."
                : "Legacy v1 · you buy first and receive proceeds. Seat 1 has priority when the last set is shared."}{" "}
              Each participant signs independently.
            </p>
            <div className="actions">
              <button type="button" aria-pressed={!split} onClick={() => Split(false)}>
                Creator buys · v1
              </button>
              <button type="button" aria-pressed={split} onClick={() => Split(true)}>
                Separate roles · v2
              </button>
            </div>
            {split && (
              <>
                <label>
                  Proceeds recipient
                  <input value={recipient} onChange={(e) => Recipient(e.target.value)} />
                </label>
                <label>
                  Seat 1 · public address
                  <input value={first} onChange={(e) => First(e.target.value)} />
                </label>
              </>
            )}
            {other.map((v, i) => (
              <label key={i}>
                Seat {i + 2} · public address
                <input value={v} onChange={(e) => O(other.map((x, k) => (k === i ? e.target.value : x)))} />
              </label>
            ))}
            <div className="cols">
              <label>
                Enrollment · minutes
                <input type="number" min="1" value={duration} onChange={(e) => D(e.target.value)} />
              </label>
              <label>
                Proof window · minutes
                <input type="number" min="1" value={grace} onChange={(e) => G(e.target.value)} />
              </label>
            </div>
            <p>
              The clock starts from the latest block at deployment request. Allow time for three browser
              proofs and final decryption. Terms freeze on creation. Gas only to deploy.
            </p>
            {account ? act("Deploy on testnet", "create") : act("Connect to deploy", "connect")}
          </div>
          <aside>
            <small>Fixed public lock</small>
            <h3>0.00303 tBNB each</h3>
            <p>Three seats lock 0.00909 tBNB, 150% of the 0.00606 tBNB target. Gas is extra.</p>
            <p>
              A · 30 pieces at 0.00101 per set
              <br />B · 50 pieces at 0.000606 per set
            </p>
            <p>
              If both sizes qualify, B wins. Buyers take turns in seat order. Allocations are public. No
              tokens are sold. If neither fills or the round expires, each buyer can claim the full deposit.
              Gas is separate.
            </p>
            <a href="/new">Practice without a wallet →</a>
            <a href="/trust" className="line">
              Follow the test deposits →
            </a>
          </aside>
        </div>
      ) : s ? (
        <div className="workspace">
          <div>
            <small>
              {labels[s.phase]} / {s.count} of 3 joined
            </small>
            <h2>
              {expired
                ? "Deadline passed"
                : s.phase === 0
                  ? "Back a size."
                  : s.phase === 1
                    ? "Awaiting proof."
                    : s.phase === 4
                      ? "Round expired."
                      : s.winner
                        ? "Offer " + "AB"[s.winner - 1] + " filled."
                        : "Neither size filled."}
            </h2>
            <div>
              v{s.version} · Creator <Clip value={s.creator || s.users[0]} /> · Rules{" "}
              <Clip value={s.digest} />
            </div>
            {s.phase < 2 && (
              <>
                <div className="line">
                  Locked publicly<b>{money(BigInt(s.count) * lock)}</b>
                </div>
                <p>
                  {s.phase ? "Proof" : "Enrollment"} deadline · {seconds(s.phase ? s.deadline : s.close)} ·{" "}
                  {remaining((s.phase ? s.deadline : s.close) - s.time)} at last read
                </p>
              </>
            )}
            {expired ? (
              act("Unlock refunds", "expire")
            ) : s.phase === 1 ? (
              <>
                {j >= 0 && s.joined[j] && (
                  <p>Your commitment is recorded. The deposit is locked until settlement or expiry.</p>
                )}
                <p>
                  Any wallet can submit the signed result. If the relayer is delayed, check again before the
                  deadline. No second deposit.
                </p>
                {act("Verify & settle", "finish")}
              </>
            ) : s.phase === 0 ? (
              j < 0 ? (
                <p>
                  {account
                    ? "Read only. This address is outside the published seats."
                    : "Connect an invited wallet to participate."}
                </p>
              ) : s.joined[j] ? (
                <>
                  <h3>Your commitment is recorded</h3>
                  <p>0.00303 tBNB locked. Return here to check settlement or recover funds at expiry.</p>
                </>
              ) : (
                <>
                  {preparing && !busy && (
                    <small>
                      {preparing === "Encryption ready"
                        ? "Secure worker ready"
                        : "Preparing public encryption resources…"}
                    </small>
                  )}
                  <h3>{review ? "Review privately" : "What is the most you would spend?"}</h3>
                  {review ? (
                    <p>
                      Only on this device · {amount} tBNB maximum. Signing as {account} on chain 97.
                    </p>
                  ) : (
                    <label>
                      Private limit · tBNB
                      <input
                        aria-label="Private limit"
                        autoComplete="off"
                        inputMode="decimal"
                        value={amount}
                        onChange={(e) => V(e.target.value)}
                      />
                    </label>
                  )}
                  {amount && !valid && (
                    <p role="alert">Use 0 to 0.00303 tBNB with up to 18 decimal places.</p>
                  )}
                  <div className="offers">
                    {caps.map((n, i) => (
                      <div key={i}>
                        <Mark lit={n > 0} />
                        <h3>
                          {"AB"[i]} · {n} sets
                        </h3>
                        {5 * n} pieces
                        <p>
                          {money(BigInt(n) * prices[i])} maximum
                          <br />
                          {money(lock - BigInt(n) * prices[i])} back at full fill
                        </p>
                        {!review && (
                          <select
                            aria-label={"Offer " + "AB"[i]}
                            value={limits[i]}
                            onChange={(e) => C(limits.map((x, k) => (k === i ? +e.target.value : x)))}
                          >
                            <option value="5">Up to budget</option>
                            <option value="0">Opt out</option>
                            {[1, 2, 3, 4].slice(0, i ? 4 : 2).map((v) => (
                              <option value={v} key={v}>
                                {v} sets max
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="note">
                    <small>Public lock · gas separate</small>
                    <h3>0.00303 tBNB</h3>Five pieces make one miner only after graduation. This round only
                    credits mock inventory. Any fill from zero to the selected caps is allowed. Your address,
                    deposit, timing and final allocation are public. Refunds can reveal actual spend. Locked
                    until decision or expiry by {seconds(s.deadline)}. Claim separately.
                  </div>
                  <div className="actions">
                    {review ? (
                      act("Encrypt & commit", "join")
                    ) : (
                      <button
                        type="button"
                        className="primary"
                        disabled={!valid || blocked}
                        onClick={() => R(true)}
                      >
                        Review privately
                      </button>
                    )}
                    <button type="button" disabled={!!busy} onClick={reset}>
                      Cancel
                    </button>
                  </div>
                </>
              )
            ) : (
              <>
                <div className="resultBar">
                  <Mark lit={!!s.winner} />
                  <h3>
                    {money(s.sellerWei)} to {s.version === 2 ? "recipient" : "seller"}
                  </h3>
                  <p>
                    {s.fills.reduce((a, b) => a + b, 0) * 5} mock pieces credited ·{" "}
                    {s.due.every((v) => v === "0") ? "No open claims" : "Claims available"}
                  </p>
                </div>
                {s.due.some((v) => BigInt(v) > 0n) && !account && (
                  <div className="note">
                    <h3>Collect your balance</h3>
                    <p>
                      Connect the wallet that made the deposit or receives proceeds. After a reload, reconnect
                      to see your claim. Connecting costs nothing.
                    </p>
                    {act("Connect to claim", "connect")}
                  </div>
                )}
                {account && s.due.some((v) => BigInt(v) > 0n) && j < 0 && account !== s.recipient && (
                  <p className="note">
                    This account has no claim. Use Review site access to select the original wallet, then
                    reconnect.
                  </p>
                )}
                {s.recipient && (
                  <div className="note">
                    Recipient · {money(s.due[3])} due · {money(s.claimed[3])} claimed{" "}
                    {account === s.recipient && BigInt(s.due[3]) > 0n && act("Claim proceeds", "claim")}
                  </div>
                )}
                {j >= 0 && BigInt(s.due[j]) > 0n && (
                  <div className="note">
                    <small>Your balance · Seat {j + 1}</small>
                    <p>The contract sends this amount to your connected wallet. You pay only network gas.</p>
                    {act(`Claim ${money(s.due[j])}`, "claim")}
                    {j === 0 && s.version === 1 && <p>Includes seller proceeds.</p>}
                  </div>
                )}
                {s.users.map((u, i) => (
                  <details key={u}>
                    <summary>
                      Seat {i + 1} · {s.fills[i] * 5} pieces · {money(s.due[i])} due
                    </summary>
                    <code>{u}</code>
                    <p>
                      Deposited {money(s.joined[i] ? lock : 0n)} · cost {money(s.costWei[i])} · refund{" "}
                      {money(s.refundWei[i])} · claimed {money(s.claimed[i])}
                    </p>
                  </details>
                ))}
                <div className="line">
                  Contract balance <b>{money(s.balanceWei)}</b>
                </div>
                <button type="button" onClick={() => download(s, "five-97-" + s.address)}>
                  Export public state
                </button>
                <Evidence s={s} />
                <a className="line" href="/openfour">
                  Plan a separate launch with OpenFour →
                </a>
              </>
            )}
          </div>
          <aside>
            <Details s={s} />
          </aside>
        </div>
      ) : (
        <p>Verifying deployment and immutable terms before enabling wallet actions.</p>
      )}
      {pending && (
        <details>
          <summary>Still pending or replaced?</summary>
          <p>
            Open the explorer link and compare your wallet’s activity on chain 97. A timeout does not prove a
            failure. Check the transaction again before signing. If your wallet replaced or cancelled it,
            inspect the replacement first.
          </p>
          <button
            type="button"
            disabled={!!busy}
            onClick={async () => {
              if (
                !window.confirm(
                  "Clear this local tracking reference? This will not cancel a transaction. Only continue after checking your wallet and explorer.",
                )
              )
                return;
              try {
                await refresh();
                localStorage.removeItem(pkey);
                P("");
                M("Tracking cleared. Latest state loaded. No transaction sent.");
              } catch {
                M("Cannot confirm current state. Tracking retained.");
              }
            }}
          >
            Clear local tracking after checking
          </button>
        </details>
      )}
      <details>
        <summary>What stays private?</summary>
        <p>
          The worker receives two caps, wallet and contract. No local spending limit is sent to FIVE. The
          relayer and RPC can observe network metadata. Final fills, claims and timings can disclose
          preferences in small groups. One person may own all seats. Use free chain 97 funds only. Reads use
          BNB Chain RPCs and PublicNode. Zama’s testnet relayer provides proofs and verifies keys against its
          configured registry.
        </p>
      </details>
      <a href="/trust" className="line">
        <b>Explore all {evidence.length} funded rounds →</b>
        {totals.receipts} receipts
      </a>
      <div className="roundIndex" id="recover">
        <small>Chain 97 / public directory</small>
        <h3>Find a live round</h3>
        <label>
          Deployment transaction hash
          <input value={lookup} onChange={(e) => U(e.target.value.trim())} />
        </label>
        {/^0x[a-f0-9]{64}$/i.test(lookup) && (
          <a href={"/live/" + lookup.toLowerCase()}>Inspect deployment →</a>
        )}
        <p>
          Open your invite or paste its deployment hash. After a deadline any wallet can unlock refunds. Claim
          with the original wallet, even if the creator leaves.
        </p>
        {account && (
          <button
            type="button"
            disabled={finding}
            onClick={async () => {
              Finding(true);
              Claims([]);
              const generation = epoch.current;
              const found: string[] = [];
              for (const hash of list) {
                try {
                  const v: State = (await get("?deploy=" + hash)).value;
                  const seat = v.recipient === account ? 3 : v.users.indexOf(account);
                  if (seat >= 0)
                    found.push(
                      hash +
                        " " +
                        (BigInt(v.due[seat]) > 0n
                          ? money(v.due[seat]) + " available"
                          : v.phase < 2
                            ? v.time >= (v.phase ? v.deadline : v.close)
                              ? "Expiry available"
                              : "Round open"
                            : "Nothing due"),
                    );
                } catch {
                  found.push(hash + " Read unavailable");
                }
                if (epoch.current !== generation) break;
                Claims([...found]);
              }
              Finding(false);
            }}
          >
            {" "}
            {finding ? "Checking known deployments…" : "Find my claims"}
          </button>
        )}
        {account &&
          claims.map((row) => (
            <a key={row} className="line" href={"/live/" + row.slice(0, 66)}>
              {short(row.slice(0, 66))} · {row.slice(67)}
            </a>
          ))}
        {list
          .filter((hash) => !evidence.some((x) => x.deploy === hash))
          .map((hash) => (
            <a className="line" href={"/live/" + hash} key={hash}>
              <span>
                <b>{caseNames[(historyList as string[]).indexOf(hash)] || "Personal round"}</b>
                <br />
                <code>{short(hash)}</code>
              </span>{" "}
              <span>Check round →</span>
            </a>
          ))}
      </div>
    </section>
  );
}
