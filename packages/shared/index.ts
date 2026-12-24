import type { Puzzle } from "./solutions";
export * from "./solutions";
export * from "./practice";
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
  {
    title: "Capture two corners",
    hint: "Three white stones are in Atari. After White extends, capture the remaining isolated stone.",
    black: [1, 7, 79],
    white: [0, 8, 80],
    turn: 1,
    lines: [
      [9, 17, 71],
      [9, 71, 17],
      [17, 9, 71],
      [17, 71, 9],
      [71, 9, 17],
      [71, 17, 9],
    ],
    category: "Capture",
    level: "Beginner",
  },
];
