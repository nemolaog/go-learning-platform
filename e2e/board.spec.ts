import { expect, test } from "@playwright/test";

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
