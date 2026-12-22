import React from "react";
import { coord, type Game } from "@sensei/go-engine";
export function Board({
  g,
  click,
  marks = {},
  locked = false,
}: {
  g: Game;
  click: (i: number) => void;
  marks?: Record<number, string>;
  locked?: boolean;
}) {
  const { n, b } = g,
    d = n - 1,
    a = n === 9 ? 2 : 3,
    stars = [a, d / 2, d - a];
  return (
    <svg
      className="board"
      aria-label="Go board"
      viewBox={[-1, -1, n + 1, n + 1].join(" ")}
    >
      <defs>
        {["black", "white"].map((id, j) => (
          <radialGradient key={id} id={id} cx=".32" cy=".24" r=".78">
            <stop stopColor={j ? "white" : "#686967"} />
            <stop offset=".55" stopColor={j ? "#faf9f6" : "#232422"} />
            <stop offset="1" stopColor={j ? "#bbb8ad" : "#060605"} />
          </radialGradient>
        ))}
      </defs>
      {b.slice(0, n).map((_, i) => (
        <g key={i} fontSize=".29" fill="#664624" textAnchor="middle">
          <path
            d={"M0 " + i + "H" + d + "M" + i + " 0V" + d}
            stroke="#523518"
            strokeWidth=".022"
          />
          {[-0.55, d + 0.55].map((k) => (
            <g key={k}>
              <text x={i} y={k + 0.1}>
                {coord(g, i)[0]}
              </text>
              <text x={k} y={i + 0.1}>
                {n - i}
              </text>
            </g>
          ))}
        </g>
      ))}
      {b.map((c, i) => {
        const x = i % n,
          y = Math.floor(i / n);
        return (
          <g
            key={i}
            transform={"translate(" + x + " " + y + ")"}
            role="button"
            aria-label={coord(g, i) + " " + ["empty", "black", "white"][c]}
            tabIndex={i === 0 ? 0 : -1}
            onKeyDown={(e) => {
              const j =
                i +
                ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[
                  e.key
                ] ?? 0);
              if (!locked && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                click(i);
              }
              if (e.key.startsWith("Arrow")) {
                e.preventDefault();
                if (
                  (e.key === "ArrowLeft" && x === 0) ||
                  (e.key === "ArrowRight" && x === d)
                )
                  return;
                e.currentTarget.ownerSVGElement
                  ?.querySelectorAll<SVGGElement>("[role=button]")
                  [j]?.focus();
              }
            }}
            onClick={() => !locked && click(i)}
          >
            <rect x="-.5" y="-.5" width="1" height="1" fill="transparent" />
            {stars.includes(x) && stars.includes(y) && (
              <circle r=".078" fill="#442d17" />
            )}
            {!!c && <circle cy=".055" r=".481" fill="#401e1366" />}
            <circle
              className={c ? "" : locked ? "hide" : "ghost"}
              r=".472"
              fill={(c || g.turn) === 1 ? "url(#black)" : "url(#white)"}
            />
            {marks[i] ? (
              <text
                textAnchor="middle"
                y=".15"
                fontWeight="bold"
                fontSize=".46"
                fill={c === 1 ? "#ffe697" : "#a32b19"}
              >
                {marks[i]}
              </text>
            ) : (
              g.last === i && (
                <circle
                  r=".16"
                  fill="none"
                  stroke={c === 1 ? "white" : "black"}
                  strokeWidth=".045"
                />
              )
            )}
          </g>
        );
      })}
    </svg>
  );
}
