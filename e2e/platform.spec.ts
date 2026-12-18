import { test, expect } from "@playwright/test";
import { io, type Socket } from "socket.io-client";
test("review and local play", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Go board")).toBeVisible();
  await page.screenshot({ path: "docs/studio.png", fullPage: true });
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "test.sgf",
      mimeType: "text/plain",
      buffer: Buffer.from("(;SZ[9];B[aa])"),
    });
  await page.getByLabel("Next").click();
  await expect(page.getByLabel("A9 black")).toBeVisible();
  await page.getByText("Local play").click();
  await page.getByLabel("A9 empty").click();
  await expect(page.getByText("White to play")).toBeVisible();
  await page.getByLabel("Previous").click();
  await expect(page.getByLabel("A9 empty")).toBeVisible();
  await page.getByText("Tsumego").click();
  await page.getByRole("button", { name: "Capture either stone" }).click();
  await page.getByLabel("D7 empty").click();
  await expect(page.locator("output")).toHaveText("Solved");
});
test("school and live permissions", async ({ request }) => {
  async function login(alias: string) {
    const r = await request.post("/api/login", {
      data: { alias, password: "GoDemo-" + alias },
    });
    expect(r.ok()).toBeTruthy();
    return { authorization: (await r.json()).key };
  }
  const teacher = await login("teacher"),
    student = await login("student");
  const data = {
    classId: "bamboo",
    text: "Corner",
    due: "2027-01-01",
    puzzle: {
      title: "Capture",
      hint: "Edge",
      level: "Easy",
      category: "Capture",
      turn: 1,
      white: [0],
      black: [1],
      lines: [[9]],
    },
  };
  expect(
    (await request.post("/api/lesson", { headers: student, data })).status(),
  ).toBe(403);
  const l = await (
    await request.post("/api/lesson", { headers: teacher, data })
  ).json();
  expect(
    (
      await (
        await request.post("/api/attempt", {
          headers: student,
          data: { id: l.id, line: [9] },
        })
      ).json()
    ).solved,
  ).toBe(true);
  await request.post("/api/records", {
    headers: teacher,
    data: { sgf: "(;SZ[9])" },
  });
  expect(
    (await (await request.get("/api/records", { headers: teacher })).json())
      .length,
  ).toBeGreaterThan(0);
  const [a, b] = [teacher, student].map((h) =>
    io("http://127.0.0.1:3187", { auth: { key: h.authorization } }),
  );
  const action = async (
    s: Socket,
    op: string,
    code = "",
    v = 0,
    event = "state",
  ) => {
    await new Promise((r) => setTimeout(r, 120));
    return new Promise<{ code: string; v: number; g: { b: number[] } }>(
      (resolve) => {
        s.once(event, resolve);
        s.emit("action", { op, code, v, i: 4 });
      },
    );
  };
  try {
    const { code } = await action(a, "create");
    await action(b, "join", code);
    await action(b, "move", code, 0, "denied");
    await action(a, "grant", code);
    expect((await action(b, "move", code, 1)).g.b[4]).toBe(1);
    expect((await action(b, "move", code, 1)).v).toBe(2);
    b.disconnect();
    b.connect();
    expect((await action(b, "join", code)).v).toBe(2);
    const second = await action(a, "create");
    await action(b, "move", second.code, 0, "denied");
  } finally {
    a.disconnect();
    b.disconnect();
  }
});
test("visual assignment workflow", async ({ page, browser }) => {
  const student = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  for (const [p, alias] of [
    [page, "teacher"],
    [student, "student"],
  ] as const) {
    await p.goto("/#/lessons");
    await p.getByPlaceholder("Alias").fill(alias);
    await p.getByPlaceholder("Password").fill("GoDemo-" + alias);
    await p.getByRole("button", { name: "Sign in" }).click();
    await expect(p.getByText("Bamboo club")).toBeVisible();
    if (alias === "teacher") {
      await p.getByPlaceholder("Lesson notes").fill("Find the last liberty");
      await p.locator("input[type=date]").fill("2027-06-01");
      await p.getByLabel("title", { exact: true }).fill("Two targets");
      await p.getByRole("button", { name: "Assign", exact: true }).click();
      await expect(p.getByText("Assigned", { exact: true })).toBeVisible();
    }
  }
  await student
    .locator("section")
    .filter({ hasText: "Two targets" })
    .last()
    .getByText("Practice", { exact: true })
    .click();
  await student.getByLabel("D7 empty").click();
  await expect(student.locator("output")).toHaveText("Solved");
  await expect
    .poll(async () =>
      student.evaluate(() => document.documentElement.scrollWidth),
    )
    .toBeLessThanOrEqual(390);
  await student.close();
});
