import { it, expect } from "vitest";
import { init, play, score, group, coord, setup, type Game } from "./index";
import { root, write, parse, apply, replay } from "@sensei/sgf";

// Independent board labels, in handicap order with the center listed last.
const layouts = [
  [9, "C3 G7 C7 G3 C5 G5 E3 E7 E5"],
  [13, "D4 K10 D10 K4 D7 K7 G4 G10 G7"],
  [19, "D4 Q16 D16 Q4 D10 Q10 K4 K16 K10"],
] as const;
for (const [n, labels] of layouts) {
  const points = labels.split(" ");
  for (const [h, indices] of [
    [2, "01"],
    [3, "012"],
    [4, "0123"],
    [5, "01238"],
    [6, "012345"],
    [7, "0123458"],
    [8, "01234567"],
    [9, "012345678"],
  ] as const) {
    it(n + " board with " + h + " handicap stones", () => {
      const g = init(n, 0.5, h);
      expect(g.b.flatMap((c, i) => (c ? [coord(g, i)] : [])).sort()).toEqual(
        [...indices].map((d) => points[+d]).sort(),
      );
      expect(g.turn).toBe(2);
      expect(g.seen).toEqual([g.b.join("")]);
      expect(g.komi).toBe(0.5);
      expect(apply(parse(write(root(n, 0.5, h))))).toEqual(g);
    });
  }
  it(n + " initialization and row boundaries", () => {
    const g = init(n);
    expect(g.b).toEqual(Array(n * n).fill(0));
    expect(g.turn).toBe(1);
    expect(g.komi).toBe(6.5);
    expect(coord(g, 0)).toBe("A" + n);
    for (const i of [-1, n * n, 0.5, Infinity])
      expect(() => coord(g, i)).toThrow();
    const edge = setup(setup(g, n - 1, 1), n, 1);
    expect(group(edge, n - 1).stones).toEqual(new Set([n - 1]));
    expect(group(edge, n - 1).libs).toEqual(new Set([n - 2, 2 * n - 1]));
  });
}
function sequence(...moves: (number | "pass")[]) {
  let g = init(9, 0);
  for (const m of moves) g = play(g, m);
  return g;
}
function rejected(g: Game, i: number, reason: RegExp) {
  const before = structuredClone(g);
  expect(() => play(g, i)).toThrow(reason);
  expect(g).toEqual(before);
}
it("rejects invalid moves without changing any state", () => {
  const g = sequence(40, 1, 41, 9);
  rejected(g, 0, /Self/);
  rejected(g, 40, /empty/);
  rejected(g, 81, /empty/);
  expect(group(g, 40).libs).toEqual(new Set([31, 32, 39, 42, 49, 50]));
});
it("captures a connected pair along the top", () => {
  const g = sequence(9, 0, 10, 1, 2);
  expect(g.b.slice(0, 3)).toEqual([0, 0, 1]);
  expect(g.captures).toEqual([0, 2, 0]);
});
it("captures two separate stones to escape suicide", () => {
  const g = sequence(2, 1, 10, 9, 18, 40, 0);
  expect(g.captures[1]).toBe(2);
  expect(group(g, 0).libs).toEqual(new Set([1, 9]));
});
it("immediate ko and delayed triple ko from legal alternating play", () => {
  const start = sequence(
    3,
    0,
    11,
    2,
    6,
    10,
    8,
    5,
    16,
    15,
    75,
    72,
    65,
    74,
    "pass",
    64,
  );
  const first = play(start, 1);
  expect(first.captures[1]).toBe(1);
  rejected(first, 2, /superko/);
  let g = first;
  for (const m of [7, 73, 2, 6]) g = play(g, m);
  expect(g.captures).toEqual([0, 3, 2]);
  expect(g.seen.slice(-6)[0]).toBe(start.b.join(""));
  rejected(g, 74, /superko/);
});
it("snapback recapture changes the board", () => {
  const g = sequence(0, 2, 3, 9, 11, 10, 1, 2);
  expect(g.captures).toEqual([0, 1, 2]);
  expect(g.b.slice(0, 3)).toEqual([0, 0, 2]);
});
it("passes reset on play, two passes stop, resignation awards the opponent", () => {
  const g = sequence(0, "pass");
  expect(g.turn).toBe(1);
  expect(g.seen).toHaveLength(2);
  expect(play(g, 1).passes).toBe(0);
  rejected(play(g, "pass"), 2, /stopped/);
  expect(play(g, "resign").result).toBe("W+R");
  const resigned = play(sequence(0), "resign");
  expect(resigned.result).toBe("B+R");
  rejected(resigned, 1, /stopped/);
});
it("mixed borders leave 79 dame, komi breaks the tie", () => {
  const g = sequence(0, 80);
  expect(score(g)).toEqual({ area: [0, 1, 1], result: "Draw" });
  expect(score({ ...g, komi: 0.5 }).result).toBe("W+0.5");
});
it("agreed removal scores the whole chain once without changing the game", () => {
  const g = sequence(0, 79, 1, 80);
  const before = structuredClone(g);
  expect(score(g, [79, 80])).toEqual({ area: [0, 81, 0], result: "B+81" });
  expect(g).toEqual(before);
});
it("undo and redo isolate sibling histories", () => {
  const tree = parse("(;SZ[9]KM[0];B[aa](;W[bb])(;W[cc]))");
  const left = replay(tree, [0, 0]).g;
  expect(left).toEqual(sequence(0, 10));
  expect(replay(tree, [0]).g).toEqual(sequence(0));
  expect(replay(tree, [0, 1]).g).toEqual(sequence(0, 20));
  expect(replay(tree, [0, 0]).g).toEqual(left);
});
