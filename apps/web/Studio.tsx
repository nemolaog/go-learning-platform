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
function loadStudy(study: boolean) {
  let saved: string | null = null;
  if (!study) return { tree: root(), saved, error: "" };
  try {
    saved = localStorage.getItem("study");
    return { tree: parse(saved ?? demo), saved, error: "" };
  } catch {
    return {
      tree: parse(demo),
      saved,
      error:
        saved === null
          ? "Storage unavailable. Export your work as SGF."
          : "Saved study is unreadable. The original is preserved. Download it before replacing it.",
    };
  }
}
function download(raw: string, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([raw], { type: "application/x-go-sgf" }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function Studio({ study }: { study: boolean }) {
  const [initial] = useState(() => loadStudy(study)),
    [saved, remember] = useState(initial.saved),
    [warning, warn] = useState(initial.error),
    [tree, set] = useState(initial.tree),
    [path, go] = useState<number[]>([]),
    [tool, pick] = useState("Move"),
    [msg, say] = useState<string | { snapshot: Tree }>(""),
    [saving, setSaving] = useState(false),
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
  function edit(change: (draft: Tree) => void, at = path) {
    // Copy only the modified path. Sibling variations stay intact on rejection.
    const draft = { ...tree, k: tree.k.slice() };
    let node = draft;
    for (const j of at) {
      const child = node.k[j];
      node = node.k[j] = { ...child, k: child.k.slice() };
    }
    node.p = structuredClone(node.p);
    try {
      change(node);
      write(draft);
      set(draft);
      say("");
      return true;
    } catch (e) {
      say(String(e));
      return false;
    }
  }
  async function save() {
    if (saving) return;
    setSaving(true);
    function unchanged() {
      if (localStorage.getItem("study") === saved) return true;
      say(
        "Saved study changed in another tab. Your edits are still here. Export your SGF before reloading.",
      );
      return false;
    }
    try {
      const raw = write(tree);
      parse(raw);
      if (!unchanged()) return;
      const replacing = saved !== null && saved !== raw;
      if (replacing && !confirm("Replace the saved study on this device?"))
        return;

      // Never wait for user input while holding the cross-tab lock.
      function compareAndWrite() {
        if (!unchanged()) return;
        localStorage.setItem("study", raw);
        remember(raw);
        warn("");
        // The immutable tree captured by this click may no longer be current.
        say({ snapshot: tree });
      }
      if (navigator.locks) {
        await navigator.locks.request("gosensei:study", compareAndWrite);
      } else {
        // Let queued storage updates run after the blocking dialog.
        if (replacing)
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        compareAndWrite();
      }
    } catch (e) {
      say("Could not save. Export your work as SGF. " + String(e));
    } finally {
      setSaving(false);
    }
  }
  function append(p: Props) {
    if (edit((node) => node.k.push({ p, k: [] }))) jump([...path, t.k.length]);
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
        edit((t) => {
          const remove = t.p[tool]?.some((x) => x.slice(0, 2) === v);
          for (const k of Object.keys(tools).slice(4)) {
            if (t.p[k]) {
              t.p[k] = t.p[k].filter((x) => x.slice(0, 2) !== v);
              if (!t.p[k].length) delete t.p[k];
            }
          }
          if (!remove)
            (t.p[tool] ??= []).push(
              tool === "LB"
                ? v + ":" + (prompt("Label") || "A").slice(0, 3)
                : v,
            );
        });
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
          {warning && (
            <section role="alert">
              {warning}
              {saved !== null && (
                <button onClick={() => download(saved, "Original.sgf")}>
                  Download original
                </button>
              )}
            </section>
          )}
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
                      edit((node) => {
                        node.p.RE = [score(g, dead).result];
                      }, []);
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
                        edit((node) => {
                          node.p.RE = [play(g, "resign").result];
                        }, []);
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
                    const parent = path.slice(0, -1);
                    if (
                      edit(
                        (node) => node.k.splice(path[path.length - 1], 1),
                        parent,
                      )
                    )
                      jump(parent);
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
                  edit((node) => {
                    node.p.C = [e.target.value];
                  });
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
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) reset(parse(await file.text()));
                        } catch (err) {
                          say(String(err));
                        }
                      }}
                    />
                  </label>
                  <button onClick={save} disabled={saving}>
                    <Save /> Save
                  </button>
                </>
              )}
              <button onClick={() => download(write(tree), "GoSensei.sgf")}>
                <Download /> SGF
              </button>
            </div>
          </section>
          <output>
            {typeof msg === "string"
              ? msg
              : msg.snapshot === tree || write(tree) === saved
                ? "Saved on this device"
                : "Earlier version saved. You have unsaved changes. Save again to keep them."}
          </output>
        </aside>
      </div>
    </>
  );
}
