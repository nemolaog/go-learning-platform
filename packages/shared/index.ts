import { init, setup, play, type Color } from "@sensei/go-engine";
export type Puzzle = {
  title: string;
  hint: string;
  turn: Color;
  black: number[];
  white: number[];
  lines: number[][];
  category: string;
  level: string;
};
export const puzzles: Puzzle[] = [
  {
    title: "Capture either stone",
    hint: "Look for a white stone with one liberty.",
    black: [19, 11, 29, 23, 15, 33],
    white: [20, 24],
    lines: [[21], [25]],
    turn: 1,
    category: "Capture",
    level: "Beginner",
  },
  {
    title: "Save the corner",
    hint: "Connect the corner stone to the outside.",
    black: [1],
    white: [0],
    turn: 2,
    lines: [[9]],
    category: "Connection",
    level: "Beginner",
  },
  {
    title: "Chase along the edge",
    hint: "Start at B8 to force White toward C9.",
    black: [0, 4, 11, 12],
    white: [1],
    turn: 1,
    lines: [[10, 2, 3]],
    category: "Atari",
    level: "Intermediate",
  },
];
export function position(p: Puzzle, line: number[] = []) {
  let g = init();
  for (const i of p.black) g = setup(g, i, 1);
  for (const i of p.white) g = setup(g, i, 2);
  g.turn = p.turn;
  for (const i of line) g = play(g, i);
  return g;
}
export function answer(p: Puzzle, line: number[]) {
  position(p, line);
  const options = p.lines.filter((l) => line.every((v, i) => v === l[i]));
  if (!options.length) return "Try again";
  if (options.some((l) => l.length === line.length)) return "Solved";
  return options[0][line.length];
}
