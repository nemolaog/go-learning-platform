import { init, play, setup, type Game } from "@sensei/go-engine";
export type Props = Record<string, string[]>;
export type Tree = { p: Props; k: Tree[] };
export function root(n = 9, komi = 6.5, h = 0): Tree {
  const g = init(n, komi, h);
  return {
    p: {
      GM: ["1"],
      FF: ["4"],
      SZ: [String(n)],
      KM: [String(komi)],
      ...(h
        ? {
            HA: [String(h)],
            AB: g.b.flatMap((c, i) => (c ? [point(n, i)] : [])),
            PL: ["W"],
          }
        : {}),
    },
    k: [],
  };
}
export const point = (n: number, i: number) =>
  String.fromCharCode(97 + (i % n), 97 + Math.floor(i / n));
export function index(n: number, s: string) {
  const x = s.charCodeAt(0) - 97,
    y = s.charCodeAt(1) - 97;
  if (s.length !== 2 || Math.min(x, y) < 0 || Math.max(x, y) >= n)
    throw Error("Invalid SGF point");
  return y * n + x;
}
export function apply(t: Tree, g?: Game): Game {
  const p = t.p;
  let a = g ?? init(Number(p.SZ?.[0] ?? 19), Number(p.KM?.[0] ?? 0));
  for (const k of ["TR", "SQ", "MA", "CR", "SL", "LB"])
    for (const s of p[k] ?? []) index(a.n, s.slice(0, 2));
  if (!g && Number(p.HA?.[0]) > 1) a.turn = 2;
  for (const [c, key] of ["AE", "AB", "AW"].entries())
    for (const s of p[key] ?? []) a = setup(a, index(a.n, s), c);
  if (p.PL) a = { ...a, turn: p.PL[0] === "W" ? 2 : 1 };
  if (p.B && p.W) throw Error("Two moves");
  const s = (p.B ?? p.W)?.[0];
  return s === undefined
    ? a
    : play({ ...a, turn: p.B ? 1 : 2 }, s ? index(a.n, s) : "pass");
}
export function parse(s: string) {
  let i = 0,
    count = 0;
  function peek() {
    while (i < s.length && /\s/.test(s[i])) i++;
    return s[i];
  }
  function expect(c: string) {
    if (peek() !== c) throw Error("Malformed SGF at " + i);
    i++;
  }
  function tree(depth: number, g?: Game): Tree {
    if (depth > 100) throw Error("Too many branches");
    expect("(");
    let first: Tree | undefined, last: Tree | undefined;
    do {
      expect(";");
      if (++count > 1000) throw Error("Record too long");
      const p: Props = {};
      while (peek() && /[A-Z]/.test(s[i])) {
        const start = i;
        while (i < s.length && /[A-Z]/.test(s[i])) i++;
        const key = s.slice(start, i);
        p[key] = [];
        do {
          expect("[");
          let v = "";
          while (i < s.length && s[i] !== "]") {
            if (s[i] === "\\") {
              i++;
              if (s[i] === "\n") {
                i++;
                continue;
              }
            }
            v += s[i++];
          }
          expect("]");
          p[key].push(v);
        } while (peek() === "[");
      }
      const node: Tree = { p, k: [] };
      if (!first) {
        first = node;
        if (!g && p.GM && p.GM[0] !== "1") throw Error("Only Go supported");
      }
      if (last) last.k.push(node);
      last = node;
      g = apply(node, g);
    } while (peek() === ";");
    while (peek() === "(") last.k.push(tree(depth + 1, g));
    expect(")");
    return first;
  }
  if (s.length > 500000) throw Error("File too large");
  const t = tree(0);
  if (peek()) throw Error("One game per file");
  return t;
}
export function write(t: Tree): string {
  let out = "(";
  for (;;) {
    out +=
      ";" +
      Object.entries(t.p)
        .map(
          ([key, values]) =>
            key +
            values
              .map((v) => "[" + v.replace(/[\\\]]/g, "\\$&") + "]")
              .join(""),
        )
        .join("");
    if (t.k.length !== 1) return out + t.k.map(write).join("") + ")";
    t = t.k[0];
  }
}
export function replay(t: Tree, path: number[]) {
  let g = apply(t);
  for (const j of path) {
    t = t.k[j];
    g = apply(t, g);
  }
  return { t, g };
}
