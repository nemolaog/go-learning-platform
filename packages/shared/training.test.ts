import { it, expect } from "vitest";

it("all six corner lines capture two stones and preserve the extended pair", () => {
  const corners = puzzles[3];
  expect(corners.lines).toHaveLength(6);
  for (const line of corners.lines) {
    const g = position(corners, line);
    expect(g.captures).toEqual([0, 2, 0]);
    expect(g.b.filter((c) => c === 2)).toHaveLength(2);
    expect(g.b[line[1]]).toBe(2);
  }
});
import {
  compile,
  findBranch,
  position,
  replies,
  puzzles,
  verifyAttempt,
  start,
  transition,
  visibleLine,
  locked,
  type PracticeState,
} from "./index";

const puzzle = {
  ...puzzles[0],
  lines: [[21, 41, 25], [21, 41, 42], [21, 40, 25], [25]],
};
const ex = compile(puzzle);
const initial = start(ex);
function move(s: PracticeState, point: number, homework = false, id = "a") {
  return transition(s, { type: "move", point, homework, id });
}
it("keeps insertion order and shared replies with short and long terminals", () => {
  expect(replies(ex, [])).toEqual([21, 25]);
  expect(replies(ex, [21])).toEqual([41, 40]);
  expect(replies(ex, [21, 41])).toEqual([25, 42]);
  expect(findBranch(ex.root, [21])?.terminal).toBe(false);
  for (const l of puzzle.lines) expect(verifyAttempt(ex, l)).toBe(true);
  expect(verifyAttempt(ex, [0])).toBe(false);
});
it.each([[21], [21, 41], [21, 39, 25], [25, 0, 1], []])(
  "rejects partial or invented homework traces %j",
  (...line) => {
    expect(() => verifyAttempt(ex, line)).toThrow();
  },
);
it("validates a single White solution and retry", () => {
  const white = start(compile(puzzles[1]));
  const solved = move(white, 9);
  expect(solved.mode).toBe("solved");
  const retry = transition(solved, { type: "retry" });
  expect(retry).toEqual(white);
  expect(position(white.ex.puzzle, retry.line).turn).toBe(2);
});
for (const [name, change] of Object.entries({
  size: { size: 13 },
  turn: { turn: 0 },
  negative: { black: [-1] },
  outside: { white: [81] },
  fraction: { black: [0.1] },
  duplicate: { black: [1, 1] },
  overlap: { black: [20] },
  dead: { black: [0], white: [1, 9] },
  empty: { lines: [] },
  emptyLine: { lines: [[]] },
  duplicateLine: { lines: [[21], [21]] },
  prefix: { lines: [[21], [21, 41, 25]] },
  shorter: { lines: [[21, 41, 25], [21]] },
  end: { lines: [[21, 41]] },
  occupied: { lines: [[19]] },
  illegalReply: { lines: [[21, 21, 25]] },
  illegalSibling: {
    lines: [
      [21, 40, 25],
      [21, 41, 41],
    ],
  },
  boundary: { lines: [[81]] },
  suicide: { black: [], white: [1, 9], lines: [[0]] },
  ko: { black: [3, 11], white: [0, 2, 10], lines: [[1, 2, 8]] },
  tripleKo: {
    black: [3, 11, 6, 8, 16, 75, 65],
    white: [0, 2, 10, 5, 15, 72, 74, 64],
    lines: [[1, 7, 73, 2, 6, 74, 40]],
  },
}))
  it("rejects " + name, () =>
    expect(() => compile({ ...puzzle, ...change })).toThrow(),
  );
it("diagnoses positional superko at the actual illegal move", () => {
  expect(() =>
    compile({
      ...puzzle,
      black: [3, 11, 6, 8, 16, 75, 65],
      white: [0, 2, 10, 5, 15, 72, 74, 64],
      lines: [[1, 7, 73, 2, 6, 74, 40]],
    }),
  ).toThrow(/move 6.*superko/);
});
it("distinguishes illegal, legal outside the tree and correct moves", () => {
  expect(initial.mode).toBe("playing");
  expect(initial.submission.status).toBe("idle");
  const illegal = move(initial, 20, true);
  expect(illegal.feedback).toMatch(/Illegal/);
  expect(illegal.line).toEqual([]);
  expect(illegal.submission.status).toBe("idle");
  const unmatched = move(initial, 0, true);
  expect(unmatched.outcome).toBe("unmatched");
  expect(unmatched.submission).toMatchObject({ solved: false, line: [0] });
  expect(unmatched.line).toEqual([]);
  const next = move(initial, 21);
  expect(next.line).toEqual([21, 41]);
  expect(move(next, 42).mode).toBe("solved");
  const alt = transition(next, { type: "reply", point: 40 });
  expect(alt.line).toEqual([21, 40]);
  expect(move(alt, 25).mode).toBe("solved");
  expect(transition(alt, { type: "reply", point: 38 })).toBe(alt);
});
it("hint cannot unlock solved or reviewing states", () => {
  const solved = move(initial, 25);
  for (const s of [
    solved,
    transition(initial, { type: "review", variation: 1, step: 1 }),
  ]) {
    const hinted = transition(s, { type: "hint" });
    expect(locked(hinted)).toBe(true);
    expect(move(hinted, 0, true)).toBe(hinted);
    expect(transition(hinted, { type: "retry" })).toEqual(initial);
  }
});
it("review restores the practice branch, positions and independent histories", () => {
  const original = structuredClone(puzzle);
  const playing = move(initial, 21);
  function review(variation: number, step: number) {
    const s = transition(playing, { type: "review", variation, step });
    expect(s.submission.status).toBe("idle");
    return position(s.ex.puzzle, visibleLine(s));
  }
  expect(review(0, 0)).toEqual(ex.initial);
  expect(review(0, 1).b[20]).toBe(0);
  expect(review(0, 1).b[24]).toBe(2);
  expect(review(0, 2).turn).toBe(1);
  expect(review(0, 3).captures[1]).toBe(2);
  expect(review(1, 3).captures[1]).toBe(1);
  expect(review(1, 3).last).toBe(42);
  expect(review(1, 3).b[25]).toBe(0);
  expect(review(2, 3).b[41]).toBe(0);
  expect(review(0, 2).seen).toHaveLength(3);
  expect(review(0, 0).captures[1]).toBe(0);
  const viewing = transition(playing, {
    type: "review",
    variation: 3,
    step: 1,
  });
  expect(transition(viewing, { type: "return" })).toEqual(playing);
  expect(ex.puzzle).toEqual(original);
  expect(puzzle).toEqual(original);
});
it("guards pending, failed and repeated submissions and ignores late responses", () => {
  const pending = move(initial, 25, true);
  expect(pending.submission.status).toBe("pending");
  expect(move(pending, 21, true)).toBe(pending);
  expect(transition(pending, { type: "retry" })).toBe(pending);
  const failed = transition(pending, { type: "finish", id: "a", ok: false });
  expect(failed.submission.status).toBe("failed");
  expect(failed.line).toEqual([25]);
  const retry = transition(failed, { type: "resubmit" });
  expect(retry).toEqual(pending);
  expect(transition(retry, { type: "resubmit" })).toBe(retry);
  const done = transition(retry, { type: "finish", id: "a", ok: true });
  expect(done.submission.status).toBe("succeeded");
  const late = { type: "finish", id: "a", ok: false } as const;
  const newer = move(transition(done, { type: "retry" }), 25, true, "b");
  expect(transition(newer, late)).toBe(newer);
  const switched = transition(pending, {
    type: "switch",
    ex: compile(puzzles[1]),
  });
  expect(transition(switched, late)).toBe(switched);
  expect(switched.line).toEqual([]);
  expect(switched.submission.status).toBe("idle");
});
