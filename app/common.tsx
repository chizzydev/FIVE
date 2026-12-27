import { useState } from "react";
import { Copy } from "lucide-react";
import { hash, validate, type settle, type Terms } from "../domain";
export type Round = {
  t: Terms;
  link: string;
  joined: string[];
  claimed: boolean[];
  wait: number;
  out?: ReturnType<typeof settle>;
  expired?: boolean;
};
export const key = (t: Terms) => "five:" + hash(t);
export const link = (t: Terms) =>
  "/r/practice/" + hash(t) + "#" + btoa(encodeURIComponent(JSON.stringify(t)));
export const url = (r: Round, result = false) => r.link.replace("#", result ? "/result#" : "#");
export function load(k: string): Round | undefined {
  const s = localStorage.getItem(k);
  if (s) {
    const r = JSON.parse(s);
    validate(r.t);
    if (key(r.t) !== k || link(r.t) !== r.link) throw Error("Rules fingerprint mismatch");
    return r;
  }
}
export function readList() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith("five:"))
    .map((k) => {
      try {
        return load(k);
      } catch {
        return undefined;
      }
    })
    .filter((r): r is Round => !!r)
    .sort((a, b) => a.t.close - b.t.close);
}
export function save(r: Round) {
  localStorage.setItem(key(r.t), JSON.stringify(r));
}
export function saveDraft(t: Terms, large = false) {
  localStorage.setItem("draft", JSON.stringify({ t, large }));
}
export function download(data: unknown, name = "five") {
  const a = document.createElement("a");
  a.download = name + ".json";
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const short = (s: string) => s.slice(0, 8) + "…" + s.slice(-6);
export function Clip({ value, label }: { value: string; label?: string }) {
  const [msg, M] = useState("");
  return (
    <button
      type="button"
      className="clip"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          M("Copied");
        } catch {
          M("Copy manually");
          prompt("Copy this text", value);
        }
        setTimeout(() => M(""), 1800);
      }}
    >
      <Copy size={16} />
      {msg || label || short(value)}
    </button>
  );
}
export function Time({ n }: { n: number }) {
  return (
    <span>
      {new Date(n).toLocaleString()} local · {new Date(n).toUTCString().replace("GMT", "UTC")}
    </span>
  );
}
