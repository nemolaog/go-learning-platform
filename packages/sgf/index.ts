import { init, play, setup, type Game } from "@sensei/go-engine";
export type Props = Record<string, string[]>;
export type Tree = { p: Props; k: Tree[] };
const maxNodes = 1000,
  maxDepth = 100,
  maxLength = 500000;
function checkLimits(count: number, depth: number, length: number) {
  if (count > maxNodes)
    throw Error("SGF exceeds 1,000 nodes. Remove a branch first.");
  if (depth > maxDepth) throw Error("SGF exceeds 100 branch levels.");
  if (length > maxLength) throw Error("SGF exceeds 500,000 characters.");
}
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
  for (const key of ["B", "W", "PL", "SZ", "GM", "HA", "KM", "FF", "C", "RE"])
    if (p[key] && p[key].length !== 1) throw Error(key + " requires one value");
  if (p.PL && !["B", "W"].includes(p.PL[0])) throw Error("PL must be B or W");
  if ((p.B || p.W) && (p.PL || p.AB || p.AW || p.AE))
    throw Error("Separate moves and setup into different nodes");
  let a = g ?? init(Number(p.SZ?.[0] ?? 19), Number(p.KM?.[0] ?? 0));
  for (const k of ["TR", "SQ", "MA", "CR", "SL", "LB"])
    for (const s of p[k] ?? []) {
      if (k === "LB" && (s[2] !== ":" || s.length < 4))
        throw Error("Invalid SGF label");
      index(a.n, k === "LB" ? s.slice(0, 2) : s);
    }
  if (!g && Number(p.HA?.[0]) > 1) a.turn = 2;
  const used = new Set<string>();
  for (const [c, key] of ["AE", "AB", "AW"].entries())
    for (const s of p[key] ?? []) {
      if (used.has(s)) throw Error("Conflicting setup at " + s);
      used.add(s);
      a = setup(a, index(a.n, s), c);
    }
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
    checkLimits(count, depth, s.length);
    expect("(");
    let first: Tree | undefined, last: Tree | undefined;
    do {
      expect(";");
      checkLimits(++count, depth, s.length);
      const p: Props = {};
      while (peek() && /[A-Z]/.test(s[i])) {
        const start = i;
        while (i < s.length && /[A-Z]/.test(s[i])) i++;
        const key = s.slice(start, i);
        if (p[key]) throw Error("Duplicate SGF property " + key);
        p[key] = [];
        do {
          expect("[");
          let v = "";
          while (i < s.length && s[i] !== "]") {
            const escaped = s[i] === "\\";
            if (escaped) i++;
            if (i === s.length) throw Error("Unfinished SGF escape");
            if (s[i] === "\r" || s[i] === "\n") {
              const first = s[i++];
              if (s[i] === (first === "\r" ? "\n" : "\r")) i++;
              if (!escaped) v += "\n";
              continue;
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
  checkLimits(0, 0, s.length);
  const t = tree(0);
  if (peek()) throw Error("One game per file");
  return t;
}
export function write(t: Tree): string {
  let out = "",
    count = 0;
  function branch(t: Tree, depth: number) {
    out += "(";
    for (;;) {
      checkLimits(++count, depth, out.length);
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
      if (t.k.length !== 1) {
        for (const child of t.k) branch(child, depth + 1);
        out += ")";
        checkLimits(count, depth, out.length);
        return;
      }
      t = t.k[0];
    }
  }
  branch(t, 0);
  return out;
}
export function replay(t: Tree, path: number[]) {
  let g = apply(t);
  for (const j of path) {
    t = t.k[j];
    g = apply(t, g);
  }
  return { t, g };
}
