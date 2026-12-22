export type Color = 1 | 2;
export type Game = {
  n: number;
  b: number[];
  turn: Color;
  komi: number;
  seen: string[];
  captures: number[];
  last: number | null;
  passes: number;
  result: string;
};
export const other = (c: Color): Color => (c === 1 ? 2 : 1);
export function init(n = 9, komi = 6.5, h = 0): Game {
  if (
    ![9, 13, 19].includes(n) ||
    !Number.isFinite(komi) ||
    !Number.isInteger(h) ||
    h < 0 ||
    h === 1 ||
    h > 9
  )
    throw Error("Invalid settings");
  const a = n === 9 ? 2 : 3,
    z = n - 1 - a,
    m = (n - 1) / 2,
    b = Array<number>(n * n).fill(0);
  const points = [
    a * n + z,
    z * n + a,
    a * n + a,
    z * n + z,
    m * n + a,
    m * n + z,
    a * n + m,
    z * n + m,
  ].slice(0, h === 3 ? 3 : h - (h % 2));
  if (h === 5 || h === 7 || h === 9) points.push(m * n + m);
  points.forEach((i) => (b[i] = 1));
  return {
    n,
    b,
    komi,
    turn: h ? 2 : 1,
    seen: [b.join("")],
    captures: [0, 0, 0],
    last: null,
    passes: 0,
    result: "",
  };
}
export function valid(g: Game, i: number) {
  return Number.isInteger(i) && i >= 0 && i < g.n * g.n;
}
export function coord(g: Game, i: number) {
  if (!valid(g, i)) throw Error("Outside board");
  return "ABCDEFGHJKLMNOPQRST"[i % g.n] + (g.n - Math.floor(i / g.n));
}
function adjacent(g: Game, i: number) {
  const n = g.n;
  return [
    i - n,
    i + n,
    i % n ? i - 1 : -1,
    i % n === n - 1 ? -1 : i + 1,
  ].filter((j) => valid(g, j));
}
export function group(g: Game, i: number) {
  if (!valid(g, i)) throw Error("Outside board");
  const stones = new Set([i]),
    libs = new Set<number>(),
    border = new Set<number>();
  for (const p of stones)
    for (const j of adjacent(g, p)) {
      if (g.b[j] === g.b[i]) stones.add(j);
      else if (!g.b[j]) libs.add(j);
      else border.add(g.b[j]);
    }
  return { stones, libs, border };
}
export function setup(g: Game, i: number, c: number) {
  if (!valid(g, i) || ![0, 1, 2].includes(c)) throw Error("Invalid setup");
  const b = g.b.slice();
  b[i] = c;
  return { ...init(g.n, g.komi), b, turn: g.turn, seen: [b.join("")] };
}
export function play(g: Game, i: number | "pass" | "resign"): Game {
  if (g.result || g.passes >= 2) throw Error("Game stopped");
  const turn = other(g.turn);
  if (i === "resign") return { ...g, result: turn === 1 ? "B+R" : "W+R" };
  if (i === "pass") return { ...g, turn, last: null, passes: g.passes + 1 };
  if (!valid(g, i) || g.b[i]) throw Error("Choose an empty intersection");
  const b = g.b.slice(),
    captures = g.captures.slice(),
    next = { ...g, b, captures, turn, last: i, passes: 0 };
  b[i] = g.turn;
  for (const j of adjacent(g, i))
    if (b[j] === turn) {
      const s = group(next, j);
      if (!s.libs.size)
        for (const p of s.stones) {
          b[p] = 0;
          captures[g.turn]++;
        }
    }
  if (!group(next, i).libs.size) throw Error("Self-capture");
  const key = b.join("");
  if (g.seen.includes(key)) throw Error("Positional superko");
  return { ...next, seen: [...g.seen, key] };
}
export function score(g: Game, dead: number[] = []) {
  const b = g.b.slice(),
    visited = new Set<number>(),
    area = [0, 0, g.komi];
  for (const i of dead)
    if (g.b[i]) for (const j of group(g, i).stones) b[j] = 0;
  b.forEach((c, i) => {
    if (c) area[c]++;
    else if (!visited.has(i)) {
      const { stones, border } = group({ ...g, b }, i);
      stones.forEach((j) => visited.add(j));
      if (border.size === 1) area[[...border][0]] += stones.size;
    }
  });
  const d = area[1] - area[2];
  return {
    area,
    result: d === 0 ? "Draw" : (d > 0 ? "B+" : "W+") + Math.abs(d),
  };
}
