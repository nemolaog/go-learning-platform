import { expect, it } from "vitest";
import { parse, replay, write, type Tree } from "./index";

function chain(count: number): Tree {
  let t: Tree = { p: {}, k: [] };
  while (--count) t = { p: {}, k: [t] };
  return t;
}
for (const n of [999, 1000]) {
  it("round-trips " + n + " nodes", () => {
    const s = "(" + ";".repeat(n) + ")";
    expect(write(chain(n))).toBe(s);
    expect(write(parse(s))).toBe(s);
  });
}
it("rejects 1001 nodes in either direction", () => {
  expect(() => parse("(" + ";".repeat(1001) + ")")).toThrow(/1,000/);
  expect(() => write(chain(1001))).toThrow(/1,000/);
});
it("counts escaped characters in serialized size", () => {
  const comment = "x".repeat(499992) + "]";
  const t: Tree = { p: { C: [comment] }, k: [] };
  const s = write(t);
  expect(s.length).toBe(500000);
  expect(parse(s)).toEqual(t);
  expect(() => parse(s + " ")).toThrow(/500,000/);
  t.p.C[0] += "x";
  expect(() => write(t)).toThrow(/500,000/);
});
it("counts nested forks, not linear moves", () => {
  let t = chain(1);
  for (let i = 0; i < 100; i++) t = { p: {}, k: [t, chain(1)] };
  const s = write(t);
  expect(write(parse(s))).toBe(s);
  expect(() => parse("(;" + s + "(;))")).toThrow(/100 branch/);
  expect(() => write({ p: {}, k: [t, chain(1)] })).toThrow(/100 branch/);
});
for (const nl of ["\n", "\r", "\r\n", "\n\r"]) {
  it("normalizes hard and removes soft breaks " + JSON.stringify(nl), () => {
    const text = "棋\\]\\\\\\" + nl + "手" + nl + "✓";
    const tree = parse(
      "(;SZ[9]C[" +
        text +
        "]XX[a][b];B[aa](;W[bb]C[" +
        text +
        "])(;W[]C[pass]))",
    );
    expect(tree.p.C).toEqual(["棋]\\手\n✓"]);
    expect(tree.p.XX).toEqual(["a", "b"]);
    const copy = parse(write(tree));
    expect(copy).toEqual(tree);
    for (const path of [[], [0], [0, 0], [0, 1]])
      expect(replay(copy, path)).toEqual(replay(tree, path));
  });
}
it.each([
  "B[aa]B[bb]",
  "C[a]C[b]",
  "AB[aa]AW[aa]",
  "AE[bb]AB[bb]",
  "AW[aa]AE[aa]",
  "B[aa][bb]",
  "W[][bb]",
  "PL[X]",
  "PL[B][W]",
  "B[aa]W[bb]",
  "B[aa]PL[B]",
  "W[]AE[cc]",
  "B[aa]AW[cc]",
  "TR[aaX]",
  "SQ[aj]",
  "LB[aa]",
  "LB[ja:X]",
  "AB[za]",
  "W[abz]",
])("rejects %s", (p) => {
  expect(() => parse("(;SZ[9]" + p + ")")).toThrow();
});
