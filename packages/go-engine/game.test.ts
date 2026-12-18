import { expect, it } from "vitest";
import { init, play, group, score, setup, coord } from "./index";
import { apply, parse, write, replay } from "@sensei/sgf";
import { answer, puzzles, position } from "@sensei/shared";
function fixture(black: number[], white: number[]) {
  let g = init();
  for (const i of black) g = setup(g, i, 1);
  for (const i of white) g = setup(g, i, 2);
  return g;
}
it.each([9, 13, 19])("coordinates %i", (n) => {
  const g = init(n);
  expect(coord(g, n * n - 1)).toBe(
    ({ 9: "J", 13: "N", 19: "T" }[n] ?? "") + "1",
  );
  expect(group(play(g, 0), 0).libs.size).toBe(2);
});
it.each([-1, 81, NaN, 1.1])("invalid %s", (i) =>
  expect(() => play(init(), i)).toThrow(),
);
it("deduplicates liberties", () =>
  expect(group(fixture([0, 1, 9], []), 0).libs).toEqual(new Set([2, 10, 18])));
it("captures two groups immutably", () => {
  const g = fixture([0, 2, 18], [1, 9]);
  expect(play(g, 10).captures[1]).toBe(2);
  expect(g.b[1]).toBe(2);
});
it("suicide", () => expect(() => play(fixture([], [1, 9]), 0)).toThrow(/Self/));
it("ko", () =>
  expect(() => play(play(fixture([3, 11], [0, 2, 10]), 1), 2)).toThrow(
    /superko/,
  ));
it("older repetition", () => {
  const g = init();
  expect(() =>
    play({ ...g, seen: [play(g, 1).b.join(""), ...g.seen] }, 1),
  ).toThrow(/superko/);
});
it("snapback", () =>
  expect(play(play(fixture([0, 3, 11], [2, 9, 10]), 1), 2).captures[2]).toBe(
    2,
  ));
it("passes", () => {
  const g = play(play(init(), "pass"), "pass");
  expect(g.passes).toBe(2);
  expect(() => play(g, 1)).toThrow();
});
it("dead agreement", () => {
  const g = fixture([1], [3, 4]);
  expect(score(g).result).toBe("W+7.5");
  expect(score(g, [3]).result).toBe("B+74.5");
});
it.each([2, 3, 4, 5, 6, 7, 8, 9])("handicap %i", (h) => {
  const g = init(9, 0, h);
  expect(g.b.filter(Boolean)).toHaveLength(h);
  expect(g.turn).toBe(2);
});
it("variations", () => {
  const t = parse("(;AB[aa]SZ[9]C[a\\]b];W[](;B[bb])(;B[cc]TR[bb]))");
  expect(parse(write(t))).toEqual(t);
  expect(replay(t, [0, 1]).g.b[20]).toBe(1);
  expect(apply(t).b[20]).toBe(0);
});
it.each(["", "(;", "(;SZ[5])", "(;B[zz])", "(;C[bad)", "(;B[aa];W[aa])"])(
  "reject %s",
  (s) => expect(() => parse(s)).toThrow(),
);
it("authored lines", () => {
  for (const p of puzzles)
    for (const l of p.lines) {
      expect(answer(p, l)).toBe("Solved");
      if (p.turn === 1) expect(position(p, l).captures[1]).toBeGreaterThan(0);
    }
  expect(answer(puzzles[2], [10])).toBe(2);
  expect(answer(puzzles[0], [0])).toBe("Try again");
});
