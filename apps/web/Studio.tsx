import React, { useState } from "react";
import { group, score, play } from "@sensei/go-engine";
import {
  parse,
  write,
  point,
  index,
  root,
  replay,
  type Tree,
  type Props,
} from "@sensei/sgf";
import { Board } from "./Board";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Upload,
  Save,
} from "lucide-react";
const tools: Record<string, string> = {
  Move: "Move",
  AB: "Black",
  AW: "White",
  AE: "Erase",
  TR: "△",
  SQ: "□",
  CR: "○",
  MA: "×",
  LB: "Label",
  SL: "◆",
};
const demo =
  "(;FF[4]GM[1]SZ[9]KM[6.5]AB[cc][dc][ed][ef][fg][cg][gd][eb][fb][gb]AW[gc][fc][ec][dd][de][df][fe][gg]PL[B]TR[ec]C[Can you put the marked white group in Atari? Explore a continuation on the board.])";
export function Studio({ study }: { study: boolean }) {
  const [tree, set] = useState(() =>
      study ? parse(localStorage.getItem("study") || demo) : root(),
    ),
    [path, go] = useState<number[]>([]),
    [tool, pick] = useState("Move"),
    [msg, say] = useState(""),
    [dead, mark] = useState<number[]>([]),
    [numbers, toggle] = useState(false);
  const { t, g } = replay(tree, path),
    { n } = g,
    marks: Record<number, string> = {};
  if (numbers) {
    let node = tree;
    path.forEach((j, k) => {
      node = node.k[j];
      const s = (node.p.W ?? node.p.B)?.[0];
      if (s && g.b[index(n, s)]) marks[index(n, s)] = String(k + 1);
    });
  }
  for (const key of Object.keys(tools).slice(4))
    for (const s of t.p[key] ?? [])
      marks[index(n, s.slice(0, 2))] = key === "LB" ? s.slice(3) : tools[key];
  dead.forEach((i) => (marks[i] = "×"));
  function jump(a: number[]) {
    go(a);
    say("");
    mark([]);
  }
  function reset(r: Tree) {
    set(r);
    jump([]);
    pick("Move");
  }
  function append(p: Props) {
    t.k.push({ p, k: [] });
    set({ ...tree });
    jump([...path, t.k.length - 1]);
  }
  function click(i: number) {
    try {
      if (g.passes === 2) {
        if (g.b[i]) {
          const s = group(g, i).stones;
          mark(
            dead.includes(i) ? dead.filter((j) => !s.has(j)) : [...dead, ...s],
          );
        }
        return;
      }
      const v = point(n, i);
      if (tool === "Move") {
        play(g, i);
        append({ [g.turn === 1 ? "B" : "W"]: [v] });
      } else if (["AB", "AW", "AE"].includes(tool)) append({ [tool]: [v] });
      else {
        const remove = t.p[tool]?.some((x) => x.slice(0, 2) === v);
        for (const k of Object.keys(tools).slice(4)) {
          if (t.p[k]) {
            t.p[k] = t.p[k].filter((x) => x.slice(0, 2) !== v);
            if (!t.p[k].length) delete t.p[k];
          }
        }
        if (!remove)
          (t.p[tool] ??= []).push(
            tool === "LB" ? v + ":" + (prompt("Label") || "A").slice(0, 3) : v,
          );
        set({ ...tree });
      }
    } catch (e) {
      say(String(e));
    }
  }
  function fresh(size = n) {
    try {
      reset(
        root(
          size,
          Number(prompt("Komi", "6.5") ?? 6.5),
          Number(prompt("Handicap (0 or 2–9)", "0") ?? 0),
        ),
      );
    } catch (e) {
      say(String(e));
    }
  }
  return (
    <>
      <div className="heading">
        <h1>{study ? "Study board" : "Local play"}</h1>
        <select
          aria-label="Board size"
          value={n}
          onChange={(e) => fresh(+e.target.value)}
        >
          {[9, 13, 19].map((x) => (
            <option key={x} value={x}>
              {x} × {x}
            </option>
          ))}
        </select>
        <button onClick={() => fresh()}>New board</button>
      </div>
      <div className="layout">
        <Board
          g={g}
          click={click}
          marks={marks}
          locked={!!tree.p.RE && !study}
        />
        <aside>
          <section>
            <small>
              {study ? "Analysis" : "Two players"} · Komi {g.komi}
            </small>
            <h2>
              <i className={g.turn === 1 ? "" : "white"} />
              {tree.p.RE?.[0] ||
                (g.turn === 1 ? "Black" : "White") + " to play"}
            </h2>
            <p>
              Captures　 ● {g.captures[1]}　　 ○ {g.captures[2]}
            </p>
            <div className="row">
              {[ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight].map(
                (Icon, i) => (
                  <React.Fragment key={i}>
                    {i === 2 && <b>{path.length}</b>}
                    <button
                      aria-label={["First", "Previous", "Next", "Last"][i]}
                      onClick={() => {
                        const a = [...path];
                        let node = t;
                        if (i < 2) a.splice(i ? Math.max(0, a.length - 1) : 0);
                        else
                          while (node.k.length) {
                            a.push(0);
                            node = node.k[0];
                            if (i === 2) break;
                          }
                        jump(a);
                      }}
                    >
                      <Icon />
                    </button>
                  </React.Fragment>
                ),
              )}
            </div>
            {t.k.length > 0 && (
              <div>
                Continue{" "}
                {t.k.map((_, j) => (
                  <button key={j} onClick={() => jump([...path, j])}>
                    {j + 1}
                  </button>
                ))}
              </div>
            )}
            <label>
              <input
                type="checkbox"
                checked={numbers}
                onChange={() => toggle(!numbers)}
              />{" "}
              Move numbers
            </label>
            {!tree.p.RE &&
              (g.passes === 2 ? (
                <>
                  <p>
                    Mark dead groups together. Black / White{" "}
                    {score(g, dead).area.slice(1).join(" / ")}
                  </p>
                  <button
                    onClick={() => {
                      tree.p.RE = [score(g, dead).result];
                      set({ ...tree });
                    }}
                  >
                    Both agree · Confirm
                  </button>
                </>
              ) : (
                <div className="row">
                  <button
                    onClick={() => append({ [g.turn === 1 ? "B" : "W"]: [""] })}
                  >
                    Pass
                  </button>
                  {!study && (
                    <button
                      onClick={() => {
                        tree.p.RE = [play(g, "resign").result];
                        set({ ...tree });
                      }}
                    >
                      Resign
                    </button>
                  )}
                </div>
              ))}
          </section>
          {study && (
            <section>
              <small>Teaching tools</small>
              <div className="tools">
                {Object.entries(tools).map(([k, v]) => (
                  <button
                    key={k}
                    className={tool === k ? "active" : ""}
                    onClick={() => pick(k)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <button
                onClick={() => append({ PL: [g.turn === 1 ? "W" : "B"] })}
              >
                Switch turn
              </button>
              {!!path.length && (
                <button
                  onClick={() => {
                    replay(tree, path.slice(0, -1)).t.k.splice(
                      path[path.length - 1],
                      1,
                    );
                    set({ ...tree });
                    jump(path.slice(0, -1));
                  }}
                >
                  Delete branch
                </button>
              )}
              <textarea
                aria-label="Notes"
                placeholder="Add a teaching note…"
                value={t.p.C?.[0] ?? ""}
                onChange={(e) => {
                  t.p.C = [e.target.value];
                  set({ ...tree });
                }}
              />
            </section>
          )}
          <section>
            <div className="row">
              {study && (
                <>
                  <label className="btn">
                    <Upload /> Import
                    <input
                      hidden
                      type="file"
                      accept=".sgf"
                      onChange={async (e) => {
                        try {
                          reset(parse(await e.target.files![0].text()));
                        } catch (err) {
                          say(String(err));
                        }
                      }}
                    />
                  </label>
                  <button
                    onClick={() => {
                      localStorage.setItem("study", write(tree));
                      say("Saved on this device");
                    }}
                  >
                    <Save /> Save
                  </button>
                </>
              )}
              <a
                className="btn"
                download="GoSensei.sgf"
                href={
                  "data:text/plain;charset=utf-8," +
                  encodeURIComponent(write(tree))
                }
              >
                <Download /> SGF
              </a>
            </div>
          </section>
          <output>{msg}</output>
        </aside>
      </div>
    </>
  );
}
