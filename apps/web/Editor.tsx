import React, { useState } from "react";
import { compile, position, puzzles, type Puzzle } from "@sensei/shared";
import { Board } from "./Board";
export function Editor() {
  const [p, set] = useState<Puzzle>(puzzles[0]),
    [tool, pick] = useState("black"),
    [line, path] = useState<number[]>([]),
    [msg, say] = useState("");
  function edit(change: Partial<Puzzle>) {
    path([]);
    say("");
    set({ ...p, ...change, lines: [] });
  }
  function click(i: number) {
    try {
      if (tool === "solution") {
        position(p, [...line, i]);
        path([...line, i]);
        say("");
        return;
      }
      const black = p.black.filter((j) => j !== i),
        white = p.white.filter((j) => j !== i);
      if (tool === "black") black.push(i);
      if (tool === "white") white.push(i);
      edit({ black, white });
    } catch (e) {
      say(String(e));
    }
  }
  return (
    <>
      <h2>Problem editor</h2>
      <div className="layout">
        <Board g={position(p, line)} click={click} />
        <div>
          {(["title", "hint", "category", "level"] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                required
                value={p[k]}
                onChange={(e) => set({ ...p, [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            First move{" "}
            <select
              value={p.turn}
              onChange={(e) => edit({ turn: e.target.value === "1" ? 1 : 2 })}
            >
              <option value="1">Black</option>
              <option value="2">White</option>
            </select>
          </label>
          <p>
            Editing setup clears all solutions. In solution mode play both sides
            and end on the learner’s move.
          </p>
          {["black", "white", "erase", "solution"].map((k) => (
            <button
              type="button"
              key={k}
              className={tool === k ? "active" : ""}
              onClick={() => {
                pick(k);
                path([]);
              }}
            >
              {k}
            </button>
          ))}
          <button type="button" onClick={() => edit({ black: [], white: [] })}>
            Clear
          </button>
          <button type="button" onClick={() => path(line.slice(0, -1))}>
            Undo
          </button>
          <button
            type="button"
            disabled={!line.length}
            onClick={() => {
              try {
                set(compile({ ...p, lines: [...p.lines, line] }).puzzle);
                path([]);
                say("");
              } catch (e) {
                say(String(e));
              }
            }}
          >
            Add solution
          </button>
          {p.lines.map((l, i) => (
            <div key={i}>
              <button
                type="button"
                onClick={() => {
                  pick("solution");
                  path(l);
                }}
              >
                Variation {i + 1}
              </button>
              <button
                type="button"
                onClick={() => {
                  set({ ...p, lines: p.lines.filter((_, j) => i !== j) });
                  path([]);
                  say("");
                }}
              >
                Remove
              </button>
            </div>
          ))}
          <output>{msg}</output>
          <input type="hidden" name="puzzle" value={JSON.stringify(p)} />
        </div>
      </div>
    </>
  );
}
