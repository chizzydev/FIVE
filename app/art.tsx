"use client";
import { useEffect, useState } from "react";
export function Mark({ lit = true }: { lit?: boolean }) {
  return (
    <svg width="52" height="29" viewBox="0 0 56 29" aria-label={lit ? "Five pieces" : "Incomplete set"}>
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          fill={lit ? "#ff603d" : "#898882"}
          d={"M" + (11 + i * 9) + " 1h6l-" + (i === 4 ? "6 15h-6z" : "11 27H" + i * 9 + "z")}
        />
      ))}
    </svg>
  );
}
export default function Art() {
  const [auto, set] = useState(false),
    [manual, change] = useState<boolean>();
  const joined = manual ?? auto;
  useEffect(() => {
    const scroll = () => set(scrollY > 110 || matchMedia("(prefers-reduced-motion: reduce)").matches);
    scroll();
    addEventListener("scroll", scroll);
    return () => removeEventListener("scroll", scroll);
  }, []);
  return (
    <figure className={joined ? "joined" : ""}>
      <svg
        viewBox="0 0 680 640"
        role="img"
        aria-label="Exploded view of five graphite dies with a copper core"
      >
        <defs>
          {Object.entries({
            edge: [
              "#cbc7bf",
              "#29292a",
              "#69686a",
              "#252525",
              "#0b0c0e",
              "#85827c",
              "#17181c",
              "#070707",
              "#9a9284",
            ],
            face: ["#313235", "#666669", "#303033", "#141517", "#565453"],
            fire: [
              "#d83610",
              "#ff9261",
              "#ff5019",
              "#ff6e32",
              "#fff3b7",
              "#ff6721",
              "#ff3d07",
              "#ffb974",
              "#ff521f",
            ],
            copper: ["#70200b", "#ff5827", "#fff0c1", "#ff4910", "#ba2703"],
            line: ["#eee9d9", "#55555a", "#f5e9cc", "#555", "#e5e1d3"],
          }).map(([name, colors]) => (
            <linearGradient key={name} id={name} x2="100%" y2={name === "face" ? "80%" : "0%"}>
              {colors.map((c, i) => (
                <stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
              ))}
            </linearGradient>
          ))}
          <path
            id="slab"
            d="M-249 -7L-12 -122Q0 -128 12 -122L249 -7Q265 0 249 8L12 123Q0 129 -12 123L-249 8Q-265 0 -249 -7Z"
          />
          <path id="lip" d="M-257 0V21Q-257 25 -249 29L-12 144Q0 150 12 144L249 29Q257 25 257 21V0L0 120Z" />
          <pattern id="grain" width="3" height="3" patternUnits="userSpaceOnUse">
            <path d="M0 1L3 2" stroke="#fff" opacity=".17" strokeWidth=".5" />
          </pattern>
          <filter id="glow" x="-50%" y="-80%" width="200%" height="260%">
            <feGaussianBlur stdDeviation="13" />
          </filter>
          <g id="marks">
            {Array.from({ length: 63 }, (_, i) => (
              <path key={i} d={"M" + (i * 5 - 155) + " 158v" + (i % 5 ? 5 : 10)} strokeWidth="1.4" />
            ))}
          </g>
        </defs>
        <ellipse cx="338" cy="568" rx="195" ry="32" filter="url(#glow)" opacity=".7" />
        <g transform="translate(340 301) rotate(-9)">
          {[4, 3, 2, 1, 0].map((j) => {
            const hot = j === 2;
            return (
              <g
                key={j}
                className="die"
                style={{ transform: "translateY(" + (j - 2) * (joined ? 26 : 76) + "px)" }}
              >
                <use href="#slab" y="32" fill={hot ? "#ff4810" : "black"} filter="url(#glow)" />
                <use
                  href="#lip"
                  fill={hot ? "url(#fire)" : "url(#edge)"}
                  stroke={hot ? "#ff9e53" : "#817d75"}
                />
                <use href="#slab" y="4" fill="#0b0c0e" stroke={hot ? "#ffe59e" : "#85817a"} />
                <use
                  href="#slab"
                  fill={hot ? "url(#copper)" : "url(#face)"}
                  stroke={hot ? "#ffdfaa" : "url(#line)"}
                  strokeWidth="2"
                />
                <use href="#slab" fill="url(#grain)" />
                <use href="#slab" transform="scale(.965)" stroke="url(#line)" fill="none" opacity=".6" />
                <g transform="matrix(.73 .354 -.73 .354 0 0)" fill="none" stroke="#e8ddca">
                  {[0, 90, 180, 270].map((r) => (
                    <use key={r} href="#marks" transform={"rotate(" + r + ")"} opacity=".72" />
                  ))}
                  {Array.from({ length: 12 }, (_, i) => (
                    <rect
                      key={i}
                      x={-148 + i * 6}
                      y={-148 + i * 6}
                      width={296 - 12 * i}
                      height={296 - 12 * i}
                      rx="8"
                      opacity={i === 0 ? 0.7 : 0.19}
                    />
                  ))}
                  <g transform="rotate(-90) translate(-62 -34) scale(2.4)" stroke="none">
                    <Mark />
                  </g>
                  <text x="-133" y="141" fontSize="11" stroke="none" fill="#ddd">
                    FIVE / TF–05
                  </text>
                </g>
                <text transform="matrix(1 .485 0 1 -216 37)" fill="#fff4de" fontSize="11" letterSpacing="3">
                  F / 0{j + 1}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <figcaption>
        <button type="button" className="assemble" aria-pressed={joined} onClick={() => change(!joined)}>
          {joined ? "Separate" : "Assemble"} layers {joined ? "↑" : "↓"}
        </button>
        <span>
          {joined
            ? "Five pieces make one miner after graduation."
            : "05 pieces   /   01 miner after graduation"}
        </span>
      </figcaption>
    </figure>
  );
}
