import { Editor } from "./Editor";
import React, { useState, useEffect } from "react";
import { create } from "zustand";
import { useQuery } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { puzzles, position, answer, type Puzzle } from "@sensei/shared";
import type { Game } from "@sensei/go-engine";
import { Board } from "./Board";
type Session = { key: string; role: string };
const useSession = create<Session>(() => ({ key: "", role: "" }));
async function call(path: string, body?: unknown) {
  const r = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: useSession.getState().key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error("Request failed. Check login, input and API connection.");
  return r.json();
}
export function Practice({
  task,
  refresh,
}: {
  task?: Lesson;
  refresh?: () => void;
}) {
  const [p, select] = useState(
      task?.puzzle ??
        puzzles[Math.floor(Date.now() / 86400000) % puzzles.length],
    ),
    [line, set] = useState<number[]>([]),
    [msg, say] = useState(""),
    [filter, change] = useState(""),
    [history, save] = useState<string[]>(() =>
      JSON.parse(localStorage.getItem("practice") || "[]"),
    );
  function retry() {
    set([]);
    say("");
  }
  function move(i: number) {
    try {
      const next = [...line, i],
        result = answer(p, next);
      if (typeof result === "number") {
        set([...next, result]);
        say("Your turn");
        return;
      }
      say(result);
      if (result === "Solved") set(next);
      if (task)
        call("attempt", { id: task.id, line: next })
          .then(refresh)
          .catch((e) => say(String(e)));
      else {
        const h = [p.title + " · " + result, ...history];
        save(h);
        localStorage.setItem("practice", JSON.stringify(h));
      }
    } catch (e) {
      say(String(e));
    }
  }
  return (
    <>
      <h1>{task ? "Homework" : "Daily practice"}</h1>
      <div className="layout">
        <Board
          g={position(p, line)}
          click={move}
          locked={msg === "Solved" || msg === "Solution"}
        />
        <aside>
          <section>
            <small>
              {p.category} · {p.level}
            </small>
            <h2>{p.title}</h2>
            <p>{p.turn === 1 ? "Black" : "White"} starts · Authored puzzle</p>
            <output>{msg}</output>
            <div className="row">
              <button onClick={() => say(p.hint)}>Hint</button>
              <button onClick={retry}>Retry</button>
              <button
                onClick={() => {
                  set(p.lines[0]);
                  say("Solution");
                }}
              >
                Solution
              </button>
            </div>
          </section>
          {!task && (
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
                    className={x === p ? "active" : ""}
                    key={x.title}
                    onClick={() => {
                      select(x);
                      retry();
                    }}
                  >
                    {x.title}
                  </button>
                ))}
              <p>
                {history.filter((s) => s.endsWith("Solved")).length} solved
                attempts / {history.length}
              </p>
              {history.slice(0, 4).map((x, i) => (
                <div key={i}>{x}</div>
              ))}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
type Lesson = {
  id: string;
  text: string;
  due: string;
  puzzle: Puzzle;
  attempts: { solved: boolean; student: { alias: string } }[];
};
function Dashboard() {
  const { role } = useSession(),
    { data, error, refetch } = useQuery<
      { id: string; name: string; lessons: Lesson[] }[]
    >({
      queryKey: ["classes", useSession.getState().key],
      queryFn: () => call("classes"),
      retry: false,
    });
  const [task, set] = useState<Lesson>(),
    [msg, say] = useState("");
  if (task)
    return (
      <>
        <button onClick={() => set(undefined)}>Back to lessons</button>
        <Practice task={task} refresh={refetch} />
      </>
    );
  return (
    <>
      <h1>{role} dashboard</h1>
      {error?.message}
      {data?.map((c) => (
        <section key={c.id}>
          <h2>{c.name}</h2>
          {role === "Teacher" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const values = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                try {
                  call("lesson", {
                    ...values,
                    classId: c.id,
                    puzzle: JSON.parse(String(values.puzzle)),
                  })
                    .then(() => {
                      say("Assigned");
                      refetch();
                    })
                    .catch((e) => say(String(e)));
                } catch {
                  say("Invalid JSON");
                }
              }}
            >
              <small>Create lesson & assignment</small>
              <input required name="text" placeholder="Lesson notes" />
              <label>
                Due
                <input required type="date" name="due" />
              </label>
              <Editor />
              <button className="active">Assign</button>
              <output>{msg}</output>
            </form>
          )}
          {c.lessons.map((l) => (
            <section key={l.id}>
              <small>Due {l.due.slice(0, 10)}</small>
              <h2>{l.puzzle.title}</h2>
              <p>{l.text}</p>
              {role === "Student" && (
                <button onClick={() => set(l)}>Practice</button>
              )}
              <p>
                {l.attempts.filter((a) => a.solved).length} correct /{" "}
                {l.attempts.length} attempts
              </p>
              {l.attempts.map((a, i) => (
                <span key={i}>
                  {a.student.alias} {a.solved ? "✓" : "×"}{" "}
                </span>
              ))}
            </section>
          ))}
        </section>
      ))}
    </>
  );
}
type Snapshot = {
  branches: number;
  code: string;
  v: number;
  g: Game;
  marks: Record<number, string>;
  allow: boolean;
};
function Room() {
  const { key, role } = useSession(),
    [socket] = useState(() => io({ auth: { key }, autoConnect: false })),
    [r, set] = useState<Snapshot>(),
    [code, enter] = useState(""),
    [op, pick] = useState("move"),
    [msg, say] = useState(""),
    [n, size] = useState(9);
  useEffect(() => {
    let current = "";
    socket
      .on("state", (s: Snapshot) => {
        set(s);
        current = s.code;
        enter(current);
        say("");
      })
      .on("denied", say)
      .on("connect_error", () => say("Connection unavailable"))
      .on("connect", () => {
        if (current) socket.emit("action", { op: "join", code: current });
      })
      .connect();
    return () => {
      socket.off();
      socket.disconnect();
    };
  }, [socket]);
  const send = (op: string, i?: number, sgf?: string) =>
    socket.emit("action", { op, i, v: r?.v, code, n, sgf });
  return (
    <>
      <h1>Live classroom</h1>
      <div className="layout">
        {r && <Board g={r.g} marks={r.marks} click={(i) => send(op, i)} />}
        <section>
          <input
            placeholder="Invitation code"
            value={code}
            onChange={(e) => enter(e.target.value)}
          />
          <button onClick={() => send("join")}>Join</button>
          <select value={n} onChange={(e) => size(+e.target.value)}>
            {[9, 13, 19].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button onClick={() => send("private")}>Private play</button>
          {role === "Teacher" && (
            <button onClick={() => send("create")}>Create classroom</button>
          )}
          {r && (
            <>
              <p>
                Code {r.code} · Revision {r.v}
              </p>
              <p>{r.g.turn === 1 ? "Black" : "White"} to play</p>
              <button onClick={() => send("pass")}>Pass</button>
              {role === "Teacher" && (
                <>
                  <button onClick={() => send("grant")}>
                    {r.allow ? "Revoke" : "Allow"} moves
                  </button>
                  <button onClick={() => send("reset")}>Reset</button>
                  <button
                    onClick={() =>
                      send("load", 0, localStorage.getItem("study") ?? "")
                    }
                  >
                    Load saved study
                  </button>
                  <label>
                    Load SGF (up to 3 KB)
                    <input
                      type="file"
                      accept=".sgf"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f && f.size <= 3000)
                          send("load", 0, await f.text());
                        else say("Choose a smaller file");
                      }}
                    />
                  </label>
                  <button onClick={() => send("branch", -1)}>
                    Previous node
                  </button>
                  {Array.from({ length: r.branches }, (_, j) => (
                    <button key={j} onClick={() => send("branch", j)}>
                      Branch {j + 1}
                    </button>
                  ))}
                  {["move", "black", "white", "erase", "triangle"].map((x) => (
                    <button
                      key={x}
                      className={op === x ? "active" : ""}
                      onClick={() => pick(x)}
                    >
                      {x}
                    </button>
                  ))}
                </>
              )}
            </>
          )}
          <output>{msg}</output>
        </section>
      </div>
    </>
  );
}
export function School({ live = false }) {
  const { key } = useSession(),
    [msg, say] = useState("");
  return key ? (
    <>
      <button onClick={() => useSession.setState({ key: "", role: "" })}>
        Sign out
      </button>
      {live ? <Room /> : <Dashboard />}
    </>
  ) : (
    <section className="login">
      <small>GoSensei school</small>
      <h2>Sign in</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          call("login", Object.fromEntries(new FormData(e.currentTarget)))
            .then((s) => useSession.setState(s))
            .catch((e) => say(String(e)));
        }}
      >
        <input required name="alias" placeholder="Alias" />
        <input
          required
          type="password"
          name="password"
          placeholder="Password"
        />
        <button className="active">Sign in</button>
      </form>
      <output>{msg}</output>
    </section>
  );
}
