import { expect, test } from "@playwright/test";

async function startSession(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Montar sessão" }).click();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.locator(".runner-top").getByText(/Questão 1 de/)).toBeVisible();
}

// Selects `length` characters from the start of the stem's first text node and returns them.
async function selectInStem(page: import("@playwright/test").Page, length: number) {
  return page.evaluate((count) => {
    const stem = document.querySelector("p.question-stem")!;
    const walker = document.createTreeWalker(stem, NodeFilter.SHOW_TEXT);
    const node = walker.nextNode() as Text;
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, Math.min(count, node.length));
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString().replace(/\s+/g, " ").trim();
  }, length);
}

test("selecting stem text sends it to the notes as a quote", async ({ page }) => {
  await startSession(page);
  await expect(page.getByRole("button", { name: "Anotar" })).toHaveCount(0);

  const first = await selectInStem(page, 24);
  await page.getByRole("button", { name: "Anotar" }).click();
  const note = page.getByRole("textbox", { name: "Anotações" });
  await expect(note).toBeVisible();
  await expect(note).toBeFocused();
  await expect(note).toHaveValue(`"${first}" -> `);
  await expect(page.getByRole("button", { name: "Anotar" })).toHaveCount(0);

  await page.keyboard.type("minha dúvida");
  const second = await selectInStem(page, 12);
  await page.getByRole("button", { name: "Anotar" }).click();
  await expect(note).toHaveValue(`"${first}" -> minha dúvida\n\n"${second}" -> `);

  // Autosave: the quote survives a reload.
  await expect(page.getByText("✓ Salvo")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Anotações" })).toHaveValue(`"${first}" -> minha dúvida\n\n"${second}" -> `);
});

test("text selected outside the stem offers no quote button", async ({ page }) => {
  await startSession(page);
  await page.evaluate(() => {
    const heading = document.querySelector(".runner-top h1")!;
    const range = document.createRange();
    range.selectNodeContents(heading);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
  });
  await expect(page.getByRole("button", { name: "Anotar" })).toHaveCount(0);
});

test("the button waits for the mouse release and sits at the start of the stem", async ({ page }) => {
  await startSession(page);
  const stem = (await page.locator("p.question-stem").boundingBox())!;
  await page.mouse.move(stem.x + 2, stem.y + 8);
  await page.mouse.down();
  await page.mouse.move(stem.x + 160, stem.y + 8, { steps: 8 });
  expect(await page.evaluate(() => window.getSelection()!.toString().length)).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  await expect(page.getByRole("button", { name: "Anotar" })).toHaveCount(0);
  await page.mouse.up();
  const button = page.getByRole("button", { name: "Anotar" });
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  expect(Math.abs(box.x - stem.x)).toBeLessThan(2);
  expect(box.y + box.height).toBeLessThanOrEqual(stem.y);
});
