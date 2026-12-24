import { expect, test } from "@playwright/test";

test("board settings preserve edits until confirmed", async ({ page }) => {
  await page.goto("/");
  const cells = page.getByLabel("Go board").getByRole("button");
  await expect(cells).toHaveCount(361);
  await page.getByLabel("T19 empty").click();
  const open = page.getByRole("button", { name: /New board/ });
  await open.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Komi").fill("0.5");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("T19 black")).toBeVisible();
  await page.setViewportSize({ width: 375, height: 700 });
  await open.click();
  await expect(dialog.getByLabel("Komi")).toHaveValue("6.5");
  await dialog.getByRole("radio", { name: "13 × 13" }).check();
  await dialog.getByLabel("Komi").fill("0.5");
  await dialog.getByLabel("Handicap").selectOption("3");
  await dialog.getByText("Create board").click();
  await expect(cells).toHaveCount(169);
  await expect(page.getByText("White to play")).toBeVisible();
  await expect(page.getByText(/Komi 0\.5/)).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("output")).toHaveText("Saved on this device");
  await page.reload();
  await expect(cells).toHaveCount(169);
  await page.goto("/#/play");
  await expect(cells).toHaveCount(361);
});

test("pointer and keyboard focus stay within one intersection", async ({
  page,
}) => {
  await page.goto("/#/play");
  const board = page.getByLabel("Go board");
  for (const point of ["E5", "F5", "E4"]) {
    await board.getByLabel(point + " empty").click();
    const cell = board.getByLabel(new RegExp("^" + point + " (black|white)$"));
    await expect(cell).toBeFocused();
    await expect(cell).toHaveCSS("outline-style", "none");
  }
  await page.keyboard.press("ArrowRight");
  const next = board.getByLabel("F4 empty");
  await expect(next).toBeFocused();
  await expect(next.locator("rect")).toHaveCSS("stroke-width", "0.045px");
  await page.keyboard.press("Enter");
  await expect(board.getByLabel("F4 white")).toBeVisible();
  await board.screenshot({ path: test.info().outputPath("moves.png") });
});
