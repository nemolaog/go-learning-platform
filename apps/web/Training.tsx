import React, { useState, useMemo, useRef, useEffect } from "react";
import { coord } from "@sensei/go-engine";
import {
  compile,
  locked,
  position,
  puzzles,
  replies,
  start,
  transition,
  visibleLine,
  type PracticeState,
  type Puzzle,
  type Exercise,
} from "@sensei/shared";
import { Board } from "./Board";

type Props = {
  puzzle?: Puzzle;
  submit?: (line: number[], requestId: string) => Promise<boolean>;
  refresh?: () => void;
};
function Review({
  state,
  dispatch,
}: {
  state: PracticeState;
  dispatch: (action: Parameters<typeof transition>[1]) => void;
}) {
  if (!state.review) return null;
  const { step, variation } = state.review;
  const lines = state.ex.puzzle.lines,
    total = lines[variation].length;
  return (
    <>
      <label>
        Variation{" "}
        <select
          value={variation}
          onChange={(e) =>
            dispatch({ type: "review", variation: +e.target.value, step: 0 })
          }
        >
          {lines.map((l, i) => (
            <option key={i} value={i}>
              {i + 1} · {l.length} {l.length === 1 ? "move" : "moves"}
            </option>
          ))}
        </select>
      </label>
      <p aria-live="polite">
        Move {step} of {total}
      </p>
      <div className="row">
        {[
          "Initial position",
          "First move",
          "Previous move",
          "Next move",
          "Last move",
        ].map((label, i) => {
          const to = [0, 1, step - 1, step + 1, total][i];
          return (
            <button
              key={label}
              disabled={to < 0 || to > total || to === step}
              onClick={() => dispatch({ type: "review", variation, step: to })}
            >
              {label}
            </button>
          );
        })}
      </div>
      <button onClick={() => dispatch({ type: "return" })}>
        Return to practice
      </button>
    </>
  );
}
function Session({
  ex,
  submit,
  refresh,
  record,
  children,
}: Props & {
  children: React.ReactNode;
  ex: Exercise;
  record: (solved: boolean) => void;
}) {
  const [state, set] = useState(() => start(ex));
  const current = useRef(state);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const { mode, submission, line } = state,
    p = ex.puzzle;
  const g = position(p, visibleLine(state));
  const choices =
    mode === "playing" && line.length ? replies(ex, line.slice(0, -1)) : [];
  function dispatch(action: Parameters<typeof transition>[1]) {
    const previous = current.current;
    const next = transition(previous, action);
    if (next === previous) return;
    current.current = next;
    set(next);
    if (action.type === "move" && next.outcome && !submit)
      record(next.outcome === "matched");
    const attempt = next.submission;
    if (
      !submit ||
      attempt.status !== "pending" ||
      previous.submission === attempt
    )
      return;
    const finish = (ok: boolean) => {
      if (!mounted.current || current.current.submission !== attempt) return;
      dispatch({ type: "finish", id: attempt.id, ok });
      if (ok) refresh?.();
    };
    submit(attempt.line, attempt.id).then(
      (solved) => finish(solved === attempt.solved),
      () => finish(false),
    );
  }
  return (
    <div className="layout">
      <Board
        g={g}
        locked={locked(state)}
        click={(point) =>
          dispatch({
            type: "move",
            point,
            id: submit ? crypto.randomUUID() : "",
            homework: !!submit,
          })
        }
      />
      <aside>
        <section>
          <small>
            {p.category} · {p.level}
          </small>
          <h2>{p.title}</h2>
          <p>{g.turn === 1 ? "Black" : "White"} to play · Authored puzzle</p>
          <p>
            Captures · Black {g.captures[1]} · White {g.captures[2]}
          </p>
          <output>{state.review ? "Solution" : state.feedback}</output>
          {state.hint && <p>{p.hint}</p>}
          {choices.length > 1 && (
            <label>
              Opponent reply{" "}
              <select
                disabled={locked(state)}
                value={line[line.length - 1]}
                onChange={(e) =>
                  dispatch({ type: "reply", point: +e.target.value })
                }
              >
                {choices.map((i) => (
                  <option key={i} value={i}>
                    {coord(g, i)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="row">
            <button onClick={() => dispatch({ type: "hint" })}>Hint</button>
            <button
              disabled={submission.status === "pending"}
              onClick={() => dispatch({ type: "retry" })}
            >
              Retry
            </button>
            {!state.review && (
              <button
                onClick={() =>
                  dispatch({
                    type: "review",
                    variation: 0,
                    step: p.lines[0].length,
                  })
                }
              >
                Solution
              </button>
            )}
          </div>
          <Review state={state} dispatch={dispatch} />
          {submit && (
            <div role="status">
              {submission.status === "pending" && "Submitting…"}
              {submission.status === "succeeded" && "Attempt recorded"}
              {submission.status === "failed" && (
                <>
                  Submission not confirmed. Your position is preserved.{" "}
                  {!state.review && (
                    <button onClick={() => dispatch({ type: "resubmit" })}>
                      Retry submission
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </section>
        {children}
      </aside>
    </div>
  );
}
function historyList(): string[] {
  try {
    const h: unknown = JSON.parse(localStorage.getItem("practice") ?? "[]");
    if (Array.isArray(h)) return h.filter((x) => typeof x === "string");
  } catch {
    return [];
  }
  return [];
}
export function Training(props: Props) {
  const [selected, select] = useState(
    puzzles[Math.floor(Date.now() / 86400000) % puzzles.length],
  );
  const [filter, change] = useState("");
  const [history, save] = useState(historyList);
  const [warning, warn] = useState("");
  const p = props.submit ? props.puzzle : selected;
  const prepared = useMemo(() => {
    try {
      return compile(p);
    } catch (e) {
      return String(e);
    }
  }, [p]);
  function record(solved: boolean) {
    const h = [
      selected.title + " · " + (solved ? "Solved" : "Outside authored lines"),
      ...history,
    ];
    save(h);
    try {
      localStorage.setItem("practice", JSON.stringify(h));
    } catch {
      warn("Practice history could not be saved on this device.");
    }
  }
  return (
    <>
      <h1>{props.submit ? "Homework" : "Daily practice"}</h1>
      {typeof prepared === "string" ? (
        <p role="alert">This exercise needs teacher review. {prepared}</p>
      ) : (
        <Session {...props} key={selected.title} ex={prepared} record={record}>
          {!props.submit && (
            <section>
              <small>Problem library</small>
              <input
                placeholder="Category or level"
                value={filter}
                onChange={(e) => change(e.target.value)}
              />
              {puzzles
                .filter((x) =>
                  (x.category + x.level)
                    .toLowerCase()
                    .includes(filter.toLowerCase()),
                )
                .map((x) => (
                  <button
                    className={x === selected ? "active" : ""}
                    key={x.title}
                    onClick={() => select(x)}
                  >
                    {x.title}
                  </button>
                ))}
              <p>
                {history.filter((s) => s.endsWith("Solved")).length} solved
                attempts / {history.length}
              </p>
              {warning}
              {history.slice(0, 4).map((x, i) => (
                <div key={i}>{x}</div>
              ))}
            </section>
          )}
        </Session>
      )}
    </>
  );
}
