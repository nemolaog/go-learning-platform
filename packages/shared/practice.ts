import { play } from "@sensei/go-engine";
import { findBranch, position, replies, type Exercise } from "./solutions";

type Attempt = { id: string; line: number[]; solved: boolean };
type Submission =
  | { status: "idle" }
  | ({ status: "pending" | "succeeded" | "failed" } & Attempt);
export type PracticeState = {
  ex: Exercise;
  mode: "playing" | "solved" | "reviewing";
  line: number[];
  hint: boolean;
  outcome?: "matched" | "unmatched";
  feedback: string;
  review: { variation: number; step: number } | null;
  submission: Submission;
};
export function start(ex: Exercise): PracticeState {
  return {
    ex,
    mode: "playing",
    line: [],
    hint: false,
    feedback: "",
    review: null,
    submission: { status: "idle" },
  };
}
export function visibleLine(s: PracticeState) {
  return s.review
    ? s.ex.puzzle.lines[s.review.variation].slice(0, s.review.step)
    : s.line;
}
export function locked(s: PracticeState) {
  return (
    s.mode !== "playing" ||
    s.submission.status === "pending" ||
    s.submission.status === "failed"
  );
}
type Action =
  | { type: "move"; point: number; id: string; homework: boolean }
  | { type: "reply"; point: number }
  | { type: "review"; variation: number; step: number }
  | { type: "retry" | "hint" | "return" | "resubmit" }
  | { type: "finish"; id: string; ok: boolean }
  | { type: "switch"; ex: Exercise };

export function transition(s: PracticeState, a: Action): PracticeState {
  const { ex, line, submission } = s;
  switch (a.type) {
    case "switch":
      return start(a.ex);
    case "retry":
      return submission.status === "pending" ? s : start(ex);
    case "hint":
      return { ...s, hint: !s.hint };
    case "review": {
      const variation = ex.puzzle.lines[a.variation];
      if (
        !variation ||
        !Number.isInteger(a.step) ||
        a.step < 0 ||
        a.step > variation.length
      )
        return s;
      return {
        ...s,
        mode: "reviewing",
        review: { variation: a.variation, step: a.step },
      };
    }
    case "return":
      return {
        ...s,
        review: null,
        mode: findBranch(ex.root, line)?.terminal ? "solved" : "playing",
      };
    case "finish":
      return submission.status === "pending" && submission.id === a.id
        ? {
            ...s,
            submission: {
              ...submission,
              status: a.ok ? "succeeded" : "failed",
            },
          }
        : s;
    case "resubmit":
      return submission.status === "failed" && s.mode !== "reviewing"
        ? { ...s, submission: { ...submission, status: "pending" } }
        : s;
    case "reply": {
      if (locked(s) || line.length < 2) return s;
      const prefix = line.slice(0, -1);
      if (!replies(ex, prefix).includes(a.point)) return s;
      return {
        ...s,
        line: [...prefix, a.point],
        outcome: undefined,
        feedback: "Your turn",
        submission: { status: "idle" },
      };
    }
    case "move": {
      if (locked(s)) return s;
      const next = [...line, a.point];
      try {
        play(position(ex.puzzle, line), a.point);
      } catch (e) {
        return {
          ...s,
          outcome: undefined,
          feedback: "Illegal move. " + String(e),
        };
      }
      const node = findBranch(ex.root, next);
      if (node && !node.terminal) {
        const reply = replies(ex, next)[0];
        return {
          ...s,
          line: [...next, reply],
          outcome: undefined,
          feedback: "Your turn",
          submission: { status: "idle" },
        };
      }
      const solved = !!node?.terminal;
      return {
        ...s,
        line: solved ? next : line,
        mode: solved ? "solved" : "playing",
        outcome: solved ? "matched" : "unmatched",
        feedback: solved
          ? "Solved"
          : "Legal move outside the authored solutions. Try again.",
        submission: a.homework
          ? { status: "pending", id: a.id, line: next, solved }
          : { status: "idle" },
      };
    }
  }
}
