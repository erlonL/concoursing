import { expect, test } from "@playwright/test";

test("review answer, save note, resume, and see the result", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Montar sessão" }).click();
  await expect(page.getByRole("dialog", { name: "Monte sua sessão" })).toBeVisible();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByText("Questão 1 de 70")).toBeVisible();
  await page.getByRole("radio", { name: /B Estes feijões provêm/ }).check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await expect(page.getByText("Resposta correta.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Resposta correta.")).toBeVisible();
  await page.getByRole("button", { name: "☆ Salvar questão" }).click();
  await page.getByRole("textbox", { name: "Nota pessoal" }).fill("Rever indução.");
  await page.getByRole("button", { name: "Salvar nota" }).click();
  await expect(page.getByText("Nota salva.")).toBeVisible();
  await page.getByRole("button", { name: "Próxima questão" }).click();
  await expect(page.getByText("Questão 2 de 70")).toBeVisible();
  await page.goto("/history");
  await page.getByRole("link", { name: /Todas as questões.*Retomar/ }).click();
  await expect(page.getByText("Questão 2 de 70")).toBeVisible();
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
  await expect(page.getByText("1 corretas / 1 pontuáveis respondidas")).toBeVisible();
});

test("timed mode hides the key until submission without an agent service", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Cronometrado/ }).check();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("radio", { name: /B Estes feijões provêm/ }).check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await expect(page.getByText("Resposta registrada. O gabarito aparece no resultado.")).toBeVisible();
  await expect(page.getByText("Gabarito FGV:")).toHaveCount(0);
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByText("Gabarito: B").first()).toBeVisible();
});
