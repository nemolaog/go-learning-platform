import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("storage write failure keeps the last saved study", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("study", "(;SZ[9]C[original])"),
  );
  await page.reload();
  await page.getByLabel("Notes").fill("revised");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("output")).toContainText("Could not save");
  expect(await saved(page)).toBe("(;SZ[9]C[original])");
  await expect(page.getByLabel("Notes")).toHaveValue("revised");
});

for (const [route, title] of [
  ["play", "Local play"],
  ["practice", "Daily practice"],
]) {
  test("direct hash route and refresh " + route, async ({ page }) => {
    await page.goto("/#/" + route);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByLabel("Go board")).toBeVisible();
  });
}

async function load(page: Page, text: string) {
  await page.locator("input[type=file]").setInputFiles({
    name: "study.sgf",
    mimeType: "application/x-go-sgf",
    buffer: Buffer.from(text),
  });
}
const saved = (page: Page) =>
  page.evaluate(() => localStorage.getItem("study"));

const saveButton = (page: Page) => page.getByRole("button", { name: "Save" });

async function holdStudyLock(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((ready, reject) => {
        navigator.locks
          .request(
            "gosensei:study",
            () =>
              new Promise<void>((release) => {
                window.addEventListener("release-study-lock", () => release(), {
                  once: true,
                });
                ready();
              }),
          )
          .catch(reject);
      }),
  );
}

async function releaseStudyLock(page: Page) {
  await page.evaluate(() =>
    window.dispatchEvent(new Event("release-study-lock")),
  );
}

const queuedSaves = (page: Page) =>
  page.evaluate(
    async () =>
      (await navigator.locks.query()).pending?.filter(
        (lock) => lock.name === "gosensei:study",
      ).length,
  );

test("pending save reports newer edits and a second save survives reload", async ({
  page,
}) => {
  await page.goto("/");
  const notes = page.getByLabel("Notes");
  const status = page.locator("output");
  await notes.fill("first");
  await holdStudyLock(page);
  try {
    await saveButton(page).click();
    await expect.poll(() => queuedSaves(page)).toBe(1);
    await notes.fill("second");
    expect(await saved(page)).toBeNull();
  } finally {
    await releaseStudyLock(page);
  }
  await expect(status).toContainText("unsaved changes");
  expect(await saved(page)).toContain("C[first]");
  await expect(notes).toHaveValue("second");
  page.once("dialog", (dialog) => dialog.accept());
  await saveButton(page).click();
  await expect(status).toHaveText("Saved on this device");
  expect(await saved(page)).toContain("C[second]");
  await page.reload();
  await expect(notes).toHaveValue("second");
});

test("repeated clicks queue only one save while the lock is held", async ({
  page,
}) => {
  await page.goto("/");
  const button = saveButton(page);
  await holdStudyLock(page);
  try {
    await button.click();
    await expect(button).toBeDisabled();
    const box = await button.boundingBox();
    if (!box) throw Error("Save button is not visible");
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(() => queuedSaves(page)).toBe(1);
  } finally {
    await releaseStudyLock(page);
  }
  await expect(button).toBeEnabled();
  await expect(page.locator("output")).toHaveText("Saved on this device");
});

for (const fallback of [false, true]) {
  test(
    "confirmation race preserves the newer study" +
      (fallback ? " without Web Locks" : ""),
    async ({ page, context }) => {
      if (fallback)
        await context.addInitScript(() =>
          Object.defineProperty(navigator, "locks", { value: undefined }),
        );
      await page.goto("/");
      await page.evaluate(() =>
        localStorage.setItem("study", "(;SZ[9]C[original])"),
      );
      const other = await context.newPage();
      await Promise.all([page.reload(), other.goto("/")]);
      for (const tab of [page, other])
        await expect(tab.getByLabel("Notes")).toHaveValue("original");
      await page.getByLabel("Notes").fill("older");
      await other.getByLabel("Notes").fill("newer");
      const prompt = page.waitForEvent("dialog");
      const pending = saveButton(page).click();
      const dialog = await prompt;
      try {
        expect(dialog.type()).toBe("confirm");
        other.once("dialog", (d) => d.accept());
        await saveButton(other).click();
        await expect(other.locator("output")).toContainText(
          "Saved on this device",
        );
        expect(await saved(other)).toBe("(;SZ[9]C[newer])");
      } finally {
        await dialog.accept();
        await pending;
      }
      await expect(page.locator("output")).not.toBeEmpty();
      expect(await saved(page)).toBe("(;SZ[9]C[newer])");
      await expect(page.locator("output")).toContainText("changed");
      await expect(page.getByLabel("Notes")).toHaveValue("older");
      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: "SGF", exact: true }).click();
      expect(await readFile(await (await download).path(), "utf8")).toBe(
        "(;SZ[9]C[older])",
      );
    },
  );
}

test("two first saves keep one winner and one editable conflict", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  const tabs = [page, other];
  await Promise.all(
    tabs.map(async (tab, i) => {
      await tab.goto("/");
      expect(await saved(tab)).toBeNull();
      await tab.getByLabel("Notes").fill("candidate" + i);
    }),
  );
  await Promise.all(tabs.map((tab) => saveButton(tab).click()));
  for (const tab of tabs) await expect(tab.locator("output")).not.toBeEmpty();
  const results = await Promise.all(
    tabs.map((tab) => tab.locator("output").innerText()),
  );
  const winner = results.indexOf("Saved on this device");
  expect(winner).toBeGreaterThanOrEqual(0);
  expect(results[1 - winner]).toContain("changed");
  expect(await saved(page)).toContain("C[candidate" + winner + "]");
  await expect(tabs[1 - winner].getByLabel("Notes")).toHaveValue(
    "candidate" + (1 - winner),
  );
});

test("cancel then confirm replacement of a valid study", async ({ page }) => {
  await page.goto("/");
  await saveButton(page).click();
  await expect(page.locator("output")).toHaveText("Saved on this device");
  const original = await saved(page);
  await page.getByLabel("Notes").fill("replacement");
  page.once("dialog", (d) => d.dismiss());
  await saveButton(page).click();
  expect(await saved(page)).toBe(original);
  page.once("dialog", (d) => d.accept());
  await saveButton(page).click();
  await expect(page.locator("output")).toHaveText("Saved on this device");
  await page.reload();
  await expect(page.getByLabel("Notes")).toHaveValue("replacement");
});

for (const n of [9, 13, 19]) {
  test("keyboard edges on " + n, async ({ page }) => {
    await page.goto("/#/play");
    await page.getByRole("button", { name: /New board/ }).click();
    await page.getByRole("radio", { name: n + " × " + n }).check();
    await page.getByRole("button", { name: "Create board" }).click();
    const cells = page.getByLabel("Go board").getByRole("button");
    await expect(cells).toHaveCount(n * n);
    const mid = (n - 1) / 2;
    for (const row of [0, mid, n - 1])
      for (const col of [0, mid, n - 1]) {
        if (row === mid && col === mid) continue;
        const i = row * n + col;
        for (const [key, delta] of Object.entries({
          ArrowLeft: col === 0 ? 0 : -1,
          ArrowRight: col === n - 1 ? 0 : 1,
          ArrowUp: row === 0 ? 0 : -n,
          ArrowDown: row === n - 1 ? 0 : n,
        })) {
          await cells.nth(i).focus();
          await page.keyboard.press(key);
          await expect(cells.nth(i + delta)).toBeFocused();
        }
      }
  });
}
test("failed import preserves edits and both saved variations", async ({
  page,
}) => {
  await page.goto("/");
  await load(page, "(;SZ[9](;B[aa])(;B[cc]))");
  await page.getByRole("button", { name: "2", exact: true }).click();
  await page.getByLabel("D7 empty").click();
  await page.getByLabel("Notes").fill("棋譜 ]");
  await load(page, "(;B[bb]B[aa])");
  await expect(page.locator("output")).toContainText("Duplicate");
  await expect(page.getByLabel("D7 white")).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("output")).toContainText("Saved");
  await page.reload();
  await page.getByLabel("Next").click();
  await expect(page.getByLabel("A9 black")).toBeVisible();
  await page.getByLabel("First").click();
  await page.getByRole("button", { name: "2", exact: true }).click();
  await page.getByLabel("Next").click();
  await expect(page.getByLabel("Notes")).toHaveValue("棋譜 ]");
  await expect(page.getByLabel("D7 white")).toBeVisible();
});
test("corrupt storage remains downloadable and replace requires consent", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("study", "(;C[broken"));
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("unreadable");
  const download = page.waitForEvent("download");
  await page.getByText("Download original").click();
  expect(await readFile(await (await download).path(), "utf8")).toBe(
    "(;C[broken",
  );
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Save" }).click();
  expect(await saved(page)).toBe("(;C[broken");
});
test("last valid save survives excess edits and concurrent writes", async ({
  page,
}) => {
  await page.goto("/");
  await load(page, "(;SZ[9]" + ";".repeat(998) + ")");
  await page.getByLabel("Last").click();
  await page.getByLabel("A9 empty").click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("output")).toHaveText("Saved on this device");
  const raw = await saved(page);
  expect(raw?.split(";").length).toBe(1001);
  await page.getByLabel("B9 empty").click();
  await expect(page.locator("output")).toContainText("1,000");
  await expect(page.getByLabel("B9 empty")).toBeVisible();
  await page.reload();
  await page.getByLabel("Last").click();
  await expect(page.getByLabel("A9 black")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("study", "(;C[newer])"));
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("output")).toContainText("changed");
  expect(await saved(page)).toBe("(;C[newer])");
});
test("read-only solution ignores pointer and keyboard", async ({ page }) => {
  await page.goto("/#/practice");
  await page.getByRole("button", { name: "Solution" }).click();
  const cell = page.getByLabel("A1 empty");
  await cell.click();
  await cell.press("Enter");
  await expect(page.locator("output")).toHaveText("Solution");
  await expect(cell).toBeVisible();
});
