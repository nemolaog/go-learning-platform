import { group, init, setup, play } from "@sensei/go-engine";
import { z } from "zod";

export const points = z.array(z.number().int().min(0).max(80)).max(81);
const schema = z
  .object({
    size: z.literal(9).optional(),
    title: z.string().min(1),
    hint: z.string(),
    category: z.string(),
    level: z.string(),
    turn: z.union([z.literal(1), z.literal(2)]),
    black: points,
    white: points,
    lines: z.array(points.min(1)).min(1).max(50),
  })
  .strict();
export type Puzzle = z.infer<typeof schema>;
export type Branch = { terminal: boolean; children: Map<number, Branch> };
function branch(): Branch {
  return { terminal: false, children: new Map() };
}
export function position(p: Puzzle, line: number[] = []) {
  let g = init();
  for (const i of p.black) g = setup(g, i, 1);
  for (const i of p.white) g = setup(g, i, 2);
  g.turn = p.turn;
  for (const i of line) g = play(g, i);
  return g;
}
export function compile(input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw Error((issue.path.join(".") || "Puzzle") + ": " + issue.message);
  }
  const puzzle = result.data;
  const stones = [...puzzle.black, ...puzzle.white];
  if (new Set(stones).size !== stones.length)
    throw Error("Remove duplicate or overlapping setup stones.");
  const initial = position(puzzle);
  for (const i of stones)
    if (!group(initial, i).libs.size)
      throw Error("Every starting group needs a liberty.");
  const root = branch();
  puzzle.lines.forEach((line, k) => {
    const label = "Variation " + (k + 1);
    if (line.length % 2 === 0)
      throw Error(label + " must end on the learner’s move.");
    let node = root,
      g = initial;
    for (const [j, i] of line.entries()) {
      if (node.terminal)
        throw Error(label + " extends an existing terminal solution.");
      try {
        g = play(g, i);
      } catch (e) {
        throw Error(label + ", move " + (j + 1) + ": " + String(e));
      }
      const child: Branch = node.children.get(i) ?? branch();
      node.children.set(i, child);
      node = child;
    }
    if (node.terminal) throw Error(label + " duplicates another solution.");
    if (node.children.size)
      throw Error(
        label + " ends before a longer solution with the same prefix.",
      );
    node.terminal = true;
  });
  return { puzzle, root, initial };
}
export type Exercise = ReturnType<typeof compile>;
export function findBranch(root: Branch, line: number[]) {
  let node: Branch | undefined = root;
  for (const i of line) node = node?.children.get(i);
  return node;
}
export function replies(ex: Exercise, line: number[]) {
  return [...(findBranch(ex.root, line)?.children.keys() ?? [])];
}
export function verifyAttempt(ex: Exercise, line: number[]) {
  if (!line.length || line.length % 2 === 0)
    throw Error("Submit a learner move.");
  const prefix = findBranch(ex.root, line.slice(0, -1));
  if (!prefix || prefix.terminal) throw Error("Invalid continuation.");
  position(ex.puzzle, line);
  const end = prefix.children.get(line[line.length - 1]);
  if (end && !end.terminal) throw Error("Finish the variation first.");
  return !!end;
}
export function answer(p: Puzzle, line: number[]) {
  const ex = compile(p);
  position(p, line);
  const node = findBranch(ex.root, line);
  if (!node) return "Try again";
  if (node.terminal) return "Solved";
  return replies(ex, line)[0];
}
