import {
  expect,
  test,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const place = (p: Page, label: string) =>
  p.getByLabel(label + " empty", { exact: true }).click();
async function login(p: Page, name: string) {
  await p.goto("/#/lessons");
  await p.getByPlaceholder("Alias").fill(name);
  await p.getByPlaceholder("Password").fill("GoDemo-" + name);
  await button(p, "Sign in").click();
  await expect(p.getByText("Bamboo club")).toBeVisible();
}
async function auth(request: APIRequestContext, alias: string) {
  const res = await request.post("/api/login", {
    data: { alias, password: "GoDemo-" + alias },
  });
  expect(res.ok()).toBe(true);
  return { authorization: (await res.json()).key };
}
test("hint never unlocks a solved or reviewed puzzle and review leaves statistics alone", async ({
  page,
}) => {
  await page.goto("/#/practice");
  await button(page, "Capture either stone").click();
  await place(page, "H7");
  await expect(page.locator("output")).toHaveText("Solved");
  await button(page, "Hint").click();
  await place(page, "A1");
  await expect(page.getByLabel("A1 empty")).toBeVisible();
  const history = () => page.evaluate(() => localStorage.getItem("practice"));
  const before = await history();
  expect(JSON.parse(before!)).toHaveLength(1);
  await button(page, "Solution").click();
  await button(page, "Hint").click();
  await page.getByLabel("A1 empty").press("Enter");
  await expect(page.locator("output")).toHaveText("Solution");
  await expect(page.getByLabel("A1 empty")).toBeVisible();
  await page.getByLabel("Variation").selectOption("1");
  await expect(page.getByText("Move 0 of 1")).toBeVisible();
  await button(page, "First move").press("Enter");
  await expect(page.getByLabel("H7 black")).toBeVisible();
  await button(page, "Return to practice").click();
  await expect(page.locator("output")).toHaveText("Solved");
  await button(page, "Retry").click();
  await expect(page.getByLabel("G7 white")).toBeVisible();
  await expect(page.getByLabel("H7 empty")).toBeVisible();
  await button(page, "Save the corner").click();
  await expect(page.getByText(/White to play/)).toBeVisible();
  await page.getByLabel("A9 white").click();
  await expect(page.locator("output")).toContainText("Illegal");
  expect(await history()).toBe(before);
});
test("server rejects conflicting publications and verifies attempts and retries", async ({
  request,
}) => {
  const teacher = await auth(request, "teacher"),
    student = await auth(request, "student");
  const publish = (lines: number[][]) =>
    request.post("/api/lesson", {
      headers: teacher,
      data: {
        classId: "bamboo",
        text: "Authored test",
        due: "2027-01-01",
        puzzle: {
          title: "Validation",
          hint: "Corner",
          turn: 1,
          black: [1],
          white: [0],
          level: "Easy",
          category: "Capture",
          lines,
        },
      },
    });
  for (const lines of [
    [[9], [9]],
    [[9], [9, 10, 11]],
    [[9, 1, 11]],
    [[9, 10]],
    [[81]],
  ]) {
    const res = await publish(lines);
    expect(res.status()).toBe(400);
    expect((await res.json()).message).toMatch(/Variation|lines/);
  }
  const lesson = await (await publish([[9]])).json();
  const requestId = randomUUID();
  const post = (line: number[]) =>
    request.post("/api/attempt", {
      headers: student,
      data: { id: lesson.id, line, requestId, solved: true },
    });
  const [a, b] = await Promise.all([post([40]), post([40])]);
  expect(a.ok() && b.ok()).toBe(true);
  const result = await a.json();
  expect(result.solved).toBe(false);
  expect((await b.json()).id).toBe(result.id);
  expect((await post([9])).status()).toBe(400);
});
test("teacher variations, mobile review and lost homework response", async ({
  page,
  browser,
}) => {
  const title = "Corner responses " + randomUUID();
  await login(page, "teacher");
  await page.getByPlaceholder("Lesson notes").fill("Compare the replies");
  await page.locator("input[type=date]").fill("2027-06-01");
  await page.getByLabel("title", { exact: true }).fill(title);
  await button(page, "Clear").click();
  await button(page, "black").click();
  for (const cell of ["B9", "H9"]) await place(page, cell);
  await button(page, "white").click();
  for (const cell of ["A9", "J9"]) await place(page, cell);
  await button(page, "solution").click();
  for (const path of [
    ["A8", "E5", "J8"],
    ["A8", "F5", "J8"],
    ["J8", "E5", "A8"],
  ]) {
    for (const cell of path) await place(page, cell);
    await button(page, "Add solution").click();
  }
  await button(page, "Variation 1").click();
  await button(page, "Add solution").click();
  await expect(page.getByText(/duplicates another solution/)).toBeVisible();
  await button(page, "Assign").click();
  await expect(page.getByText("Assigned", { exact: true })).toBeVisible();
  const student = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  try {
    await login(student, "student");
    const lesson = student.locator("section").filter({ hasText: title }).last();
    await lesson.getByText("Practice", { exact: true }).click();
    let requests = 0;
    await student.route("**/api/attempt", async (route) => {
      requests++;
      if (requests === 1) {
        await route.fetch();
        await route.abort();
      } else await route.continue();
    });
    await button(student, "Solution").click();
    for (let i = 0; i < 3; i++) {
      await student.getByLabel("Variation").selectOption(String(i));

      await expect(student.getByText("Move 0 of 3")).toBeVisible();
      await button(student, "Next move").click();
      await expect(
        student.getByLabel(i === 2 ? "J9 empty" : "A9 empty"),
      ).toBeVisible();
      await button(student, "Next move").click();
      await expect(
        student.getByLabel(i === 1 ? "F5 white" : "E5 white"),
      ).toBeVisible();
      await button(student, "Previous move").click();
      await expect(student.getByText("Move 1 of 3")).toBeVisible();
      await button(student, "Last move").click();
      await expect(student.getByText(/Black 2 · White 0/)).toBeVisible();
      await button(student, "Initial position").click();
    }
    expect(
      await student.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    expect(requests).toBe(0);
    await button(student, "Return to practice").click();
    await place(student, "A8");
    await expect(student.getByLabel("E5 white")).toBeVisible();
    await student.getByLabel("Opponent reply").selectOption({ label: "F5" });
    await expect(student.getByLabel("E5 empty")).toBeVisible();
    await expect(student.getByLabel("F5 white")).toBeVisible();
    await place(student, "J8");
    await expect(student.getByText(/Submission not confirmed/)).toBeVisible();
    await expect(student.getByLabel("J8 black")).toBeVisible();
    await place(student, "D3");
    expect(requests).toBe(1);
    await button(student, "Retry submission").click();
    await expect(student.getByText("Attempt recorded")).toBeVisible();
    await place(student, "D3");
    expect(requests).toBe(2);
    await button(student, "Back to lessons").click();
    await expect(lesson.getByText("1 correct / 1 attempts")).toBeVisible();
  } finally {
    await student.close();
  }
});
test("daily corner exercise exposes both defenses and all six variations", async ({
  page,
}) => {
  await page.goto("/#/practice");
  await button(page, "Capture two corners").click();
  await place(page, "A8");
  await expect(page.getByLabel("J8 white")).toBeVisible();
  await page.getByLabel("Opponent reply").selectOption({ label: "J2" });
  await place(page, "J8");
  await expect(page.locator("output")).toHaveText("Solved");
  await button(page, "Solution").click();
  for (let i = 0; i < 6; i++) {
    await page.getByLabel("Variation").selectOption(String(i));
    await button(page, "Last move").click();
    await expect(page.getByText(/Black 2 · White 0/)).toBeVisible();
  }
  await expect(page.getByText("1 solved attempts / 1")).toBeVisible();
});
