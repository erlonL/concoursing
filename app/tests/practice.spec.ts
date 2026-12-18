import { expect, test as base } from "@playwright/test";
import type { AgentHealth } from "../src/lib/agent-client";

// Typed from the generated contract: a change to the agent's /health shape fails typecheck.
const HEALTH_OK: AgentHealth = { status: "ok", claude_cli: { found: true } };

const test = base.extend<{ browserErrors: void }>({
  browserErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await use();
    expect(errors, "Uncaught browser errors").toEqual([]);
  }, { auto: true }],
});

test("review answer, save note, resume, and see the result", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Montar sessão" }).click();
  await expect(page.getByRole("dialog", { name: "Monte sua sessão" })).toBeVisible();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.locator(".runner-top").getByText(/Questão 1 de 69/)).toBeVisible();
  const sessionPath = new URL(page.url()).pathname;
  await page.getByRole("radio", { name: /Estes feijões provêm deste saco, estes feijões são pretos, logo todos/ }).check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await expect(page.getByText("Resposta correta.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Resposta correta.")).toBeVisible();
  const marker = page.getByRole("button", { name: /Salvar questão|Remover dos salvos/ });
  await expect(marker).toBeEnabled();
  if (await marker.getAttribute("aria-pressed") === "true") await marker.click();
  await page.getByRole("button", { name: "Salvar questão", exact: true }).click();
  await expect(page.getByRole("button", { name: "Remover dos salvos" })).toHaveAttribute("aria-pressed", "true");
  const noteId = (await page.getByRole("textbox", { name: "Anotação desta sessão" }).getAttribute("id"))!.slice(5);
  await page.getByRole("textbox", { name: "Anotação desta sessão" }).fill("Rever indução.");
  await page.getByRole("button", { name: "Salvar nota" }).click();
  await expect(page.getByText("Nota salva nesta sessão.")).toBeVisible();
  await page.getByRole("button", { name: "Próxima questão" }).click();
  await expect(page.locator(".runner-top").getByText(/Questão 2 de 69/)).toBeVisible();
  await page.goto("/history");
  await page.locator(`a[href="${sessionPath}"]`).click();
  await expect(page.locator(".runner-top").getByText(/Questão 2 de 69/)).toBeVisible();
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
  await expect(page.getByText("1 corretas / 1 pontuáveis respondidas")).toBeVisible();
  await page.goto("/saved");
  await page.getByRole("link", { name: /Há diferentes processos de raciocínio.*Revisar/ }).click();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByText("Rever indução.")).toHaveCount(0);
  await page.getByRole("button", { name: "Remover dos salvos" }).click();
  await expect(page.getByRole("button", { name: "Salvar questão", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.goto("/saved");
  await expect(page.getByText("Nenhuma questão salva ainda.", { exact: false })).toBeVisible();
  await page.goto("/notes");
  const noteLink = page.locator(`a[href="/notes/${sessionPath.split("/").pop()}/${noteId}"]`);
  await expect(noteLink).toBeVisible();
  await expect(noteLink).toContainText("Rever indução.");
  await page.getByRole("searchbox", { name: "Buscar nas anotações" }).fill("texto inexistente 938218");
  await expect(noteLink).not.toBeVisible();
  await expect(page.getByText("Nenhuma anotação encontrada para esta busca.")).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar nas anotações" }).fill("Rever indução");
  await noteLink.click();
  await expect(page.locator(".note-body")).toHaveText("Rever indução.");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Organize seus estudos para concursos" })).toBeVisible();
  expect(Number(await page.getByRole("progressbar", { name: "Cobertura geral", exact: true }).getAttribute("value"))).toBeGreaterThanOrEqual(1);
});

test("timed mode hides the key until submission without an agent service", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Cronometrado/ }).check();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("radio", { name: /Estes feijões provêm deste saco, estes feijões são pretos, logo todos/ }).check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await expect(page.getByText("Resposta registrada. O gabarito aparece no resultado.")).toBeVisible();
  await expect(page.getByText("Resposta correta:", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.locator(".result-row").first()).not.toContainText("Resposta correta:");
  await page.locator(".result-row").first().getByRole("button", { name: "Mostrar resposta de Questão 1", exact: true }).click();
  await expect(page.locator(".result-row").first()).toContainText("Resposta correta:");
  await page.locator(".result-row").first().getByRole("link").click();
  await expect(page.locator(".option.keyed")).toContainText("Estes feijões provêm deste saco, estes feijões são pretos, logo todos");
});

test("practice works and shows the agent as unavailable when the agent is down", async ({ page }) => {
  await page.route("**/health", (route) => route.abort());
  await page.goto("/practice");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("status").getByText("IA indisponível")).toBeVisible();
  await expect(page.getByRole("status").getByText("IA disponível")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Salvar questão|Remover dos salvos/ })).toBeEnabled();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await expect(page.locator(".option.keyed")).toBeVisible();
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByRole("heading", { name: "Resultados", exact: true })).toBeVisible();
});

test("question page shows the agent as available when /health answers ok", async ({ page }) => {
  await page.route("**/health", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: { "access-control-allow-origin": "*" },
    body: JSON.stringify(HEALTH_OK),
  }));
  await page.goto("/practice");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("status").getByText("IA disponível")).toBeVisible();
});

for (const [category, count] of [["Língua Portuguesa", 20], ["Legislação, PCD e Ética", 9], ["Conhecimentos Específicos", 40]] as const) {
  test(`category practice: ${category}`, async ({ page }) => {
    await page.goto("/practice");
    await page.getByRole("radio", { name: new RegExp(category) }).check();
    await page.getByRole("button", { name: "Iniciar sessão" }).click();
    await expect(page.getByRole("heading", { name: category, exact: true })).toBeVisible();
    await expect(page.locator(".runner-top")).toContainText(`Questão 1 de ${count}`);
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: "Confirmar resposta" }).click();
    await expect(page.getByText("Resposta correta:", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Próxima questão" }).click();
    await expect(page.locator(".runner-top")).toContainText(`Questão 2 de ${count}`);
    await page.getByRole("button", { name: "Encerrar sessão" }).click();
    await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
  });
}

test("shuffled category finishes naturally and persists its result", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Legislação, PCD e Ética/ }).check();
  await page.getByRole("radio", { name: "Embaralhada" }).check();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.locator(".runner-top")).toContainText("Questão 1 de 9");
  const sessionId = new URL(page.url()).pathname.split("/").pop();
  const numbers = new Set<string>();
  for (let i = 0; i < 9; i++) {
    await expect(page.locator(".runner-top")).toContainText(`Questão ${i + 1} de 9`);
    numbers.add(await page.locator(".question-stem").innerText());
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: "Confirmar resposta" }).click();
    await page.getByRole("button", { name: i === 8 ? "Ver resultado" : "Próxima questão" }).click();
  }
  expect(numbers.size).toBe(9);
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
  await page.goto("/history");
  await page.locator(`a[href="/results/${sessionId}"]`).click();
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
});

test("timed countdown persists on reload and expiry advances without an answer", async ({ page }) => {
  await page.clock.install();
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Cronometrado/ }).check();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  const persisted = page.waitForResponse((response) => response.url().endsWith("/timer") && response.status() === 200);
  await page.clock.fastForward(10_000);
  await persisted;
  await page.reload();
  await expect(page.getByRole("timer")).toContainText("1:");
  await page.clock.fastForward(121_000);
  await expect(page.locator(".runner-top")).toContainText("Questão 2 de 69");
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
  await expect(page.getByText("0 corretas / 0 pontuáveis respondidas")).toBeVisible();
});


test("each session has its own note and stable options without source numbering", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  const note = page.getByRole("textbox", { name: "Anotação desta sessão" });
  await expect(note).toBeEnabled();
  const firstPath = new URL(page.url()).pathname;
  const firstOrder = await page.locator(".option").allTextContents();
  await expect(page.locator(".question-card")).not.toContainText(/PDF|Questão \d+ de 69/);
  await expect(page.getByText(/anotações anteriores/i)).toHaveCount(0);
  await note.fill("Primeiro raciocínio sem consulta");
  await page.getByRole("button", { name: "Salvar nota" }).click();
  await expect(page.getByText("Nota salva nesta sessão.")).toBeVisible();
  await page.goto("/practice");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(note).toBeEnabled();
  await expect(note).toHaveValue("");
  const secondPath = new URL(page.url()).pathname;
  await note.fill("Segundo raciocínio independente");
  await page.getByRole("button", { name: "Salvar nota" }).click();
  await expect(page.getByText("Nota salva nesta sessão.")).toBeVisible();
  const secondOrder = await page.locator(".option").allTextContents();
  await page.reload();
  await expect(note).toHaveValue("Segundo raciocínio independente");
  expect(await page.locator(".option").allTextContents()).toEqual(secondOrder);
  await page.goto(firstPath);
  await expect(note).toHaveValue("Primeiro raciocínio sem consulta");
  expect(await page.locator(".option").allTextContents()).toEqual(firstOrder);
  await page.goto(secondPath);
  await expect(note).toHaveValue("Segundo raciocínio independente");
});

test("a custom random sample has the requested count and survives reload", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Conhecimentos Específicos/ }).check();
  await page.getByRole("spinbutton", { name: "Quantidade de questões" }).fill("3");
  await page.getByRole("radio", { name: "Embaralhada", exact: true }).check();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  const stems = new Set<string>();
  for (let i = 0; i < 3; i++) {
    await expect(page.locator(".runner-top")).toContainText(`Questão ${i + 1} de 3`);
    const stem = await page.locator(".question-stem").innerText();
    const options = await page.locator(".option").allTextContents();
    await page.reload();
    await expect(page.locator(".question-stem")).toHaveText(stem);
    expect(await page.locator(".option").allTextContents()).toEqual(options);
    stems.add(stem);
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: "Confirmar resposta" }).click();
    await page.getByRole("button", { name: i === 2 ? "Ver resultado" : "Próxima questão" }).click();
  }
  expect(stems.size).toBe(3);
  await expect(page.locator(".result-row")).toHaveCount(3);
});


test("practice keeps the bookmark subtle on desktop and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/practice");
  await page.getByRole("spinbutton", { name: "Quantidade de questões" }).fill("5");
  await page.screenshot({ path: test.info().outputPath("session-setup-desktop.png"), fullPage: true });
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("textbox", { name: "Anotação desta sessão" })).toBeEnabled();
  const marker = page.getByRole("button", { name: /Salvar questão|Remover dos salvos/ });
  await expect(marker).toBeEnabled();
  expect((await marker.innerText()).trim()).toBe("");
  const box = await marker.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(36);
  expect(box!.height).toBeLessThanOrEqual(36);
  await page.screenshot({ path: test.info().outputPath("practice-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Anotação desta sessão" })).toBeEnabled();
  const card = await page.locator(".question-card").boundingBox();
  expect(card!.x).toBeGreaterThanOrEqual(0);
  expect(card!.x + card!.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: test.info().outputPath("practice-mobile.png"), fullPage: true });
});


test("results open in a modal, close back to the focused row, and retain direct review pages", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Legislação, PCD e Ética/ }).check();
  await expect(page.getByRole("spinbutton", { name: "Quantidade de questões" })).toHaveAttribute("max", "9");
  await page.getByRole("spinbutton", { name: "Quantidade de questões" }).fill("2");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  // Wait for client initialization before choosing an answer.
  await expect(page.getByRole("button", { name: /Salvar questão|Remover dos salvos/ })).toBeEnabled();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  const correctText = (await page.locator(".option.keyed").textContent())!;
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
  const resultUrl = page.url();
  await expect(page.getByText(/Anuladas respondidas|questões visíveis|pontuáveis\./)).toHaveCount(0);
  const row = page.locator(".result-row").first();
  const questionLink = row.getByRole("link");
  const directPath = await questionLink.getAttribute("href");
  await expect(row).not.toContainText("Sua escolha");
  await expect(row).not.toContainText("Resposta correta:");
  await expect(row.getByRole("img")).toHaveAttribute("aria-label", /Correta|Incorreta/);
  await row.getByRole("button", { name: "Mostrar resposta de Questão 1", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(row).toContainText("Resposta correta:");
  await expect(page.locator(".result-row").nth(1)).not.toContainText("Resposta correta:");
  await questionLink.click();
  const modal = page.getByRole("dialog", { name: "Questão 1", exact: true });
  await expect(modal).toBeVisible();
  expect(page.url()).toBe(resultUrl);
  await expect(modal.locator(".option.keyed")).toHaveText(correctText);
  await modal.getByRole("button", { name: "Ocultar resposta de Questão 1", exact: true }).click();
  await expect(modal.locator(".option.keyed")).toHaveCount(0);
  await expect(modal.locator(".key-line")).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("result-review-desktop.png"), fullPage: true });
  await page.keyboard.press("Escape");
  await expect(modal).not.toBeVisible();
  await expect(questionLink).toBeFocused();
  await expect(row).not.toContainText("Resposta correta:");
  await expect(row.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  await page.setViewportSize({ width: 390, height: 844 });
  await questionLink.click();
  await expect(modal.locator(".option.keyed")).toHaveCount(0);
  await modal.getByRole("button", { name: "Mostrar resposta de Questão 1", exact: true }).click();
  await expect(modal.locator(".option.keyed")).toHaveText(correctText);
  await page.screenshot({ path: test.info().outputPath("result-review-mobile.png"), fullPage: true });
  await modal.getByRole("button", { name: "Fechar revisão" }).click();
  await expect(modal).not.toBeVisible();
  await expect(row).toContainText("Resposta correta:");
  await expect(row.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: test.info().outputPath("result-list-mobile.png"), fullPage: true });
  await questionLink.click();
  await modal.getByRole("link", { name: "Abrir página de revisão" }).click();
  await expect(page).toHaveURL(new URL(directPath!, resultUrl).href);
  await expect(page.getByRole("heading", { name: "Questão 1 de 2" })).toBeVisible();
  await expect(page.locator(".option.keyed")).toHaveText(correctText);
});


test("custom time budgets and elapsed times appear in results and question review", async ({ page }) => {
  await page.clock.install();
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Cronometrado/ }).check();
  await page.getByRole("spinbutton", { name: "Quantidade de questões" }).fill("2");
  await page.getByRole("spinbutton", { name: "Tempo por questão (segundos)" }).fill("240");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.clock.fastForward(10000);
  await expect(page.getByRole("timer")).toHaveText(/3:[0-5]\d/);
  await page.getByRole("radio").first().check();
  const answerResponse = page.waitForResponse((response) => response.url().endsWith("/answer") && response.status() === 200);
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  const recorded = (await (await answerResponse).json()).response.elapsedMs as number;
  expect(recorded).toBeGreaterThanOrEqual(10000);
  expect(recorded).toBeLessThan(16000);
  const expected = `${Math.floor(recorded / 60000)}:${String(Math.floor(recorded / 1000) % 60).padStart(2, "0")}`;
  await page.getByRole("button", { name: "Próxima questão" }).click();
  await expect(page.locator(".runner-top")).toContainText("Questão 2 de 2");
  await expect(page.getByRole("timer")).toHaveText(/[34]:[0-5]\d/);
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByText("Tempo nas questões", { exact: true })).toBeVisible();
  await expect(page.getByText("Duração da sessão", { exact: true })).toBeVisible();
  await expect(page.locator(".result-row").first().locator(".result-time")).toHaveText(`Tempo: ${expected}`);
  await page.locator(".result-row").first().click();
  await expect(page.getByRole("dialog").locator(".review-outcome")).toContainText(`Tempo na questão: ${expected}`);
  await page.screenshot({ path: test.info().outputPath("review-with-time.png"), fullPage: true });
});

test("configured expiry records the chosen limit rather than the old default", async ({ page }) => {
  await page.clock.install();
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Cronometrado/ }).check();
  await page.getByRole("spinbutton", { name: "Quantidade de questões" }).fill("2");
  await page.getByRole("spinbutton", { name: "Tempo por questão (segundos)" }).fill("3");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.clock.fastForward(4000);
  await expect(page.locator(".runner-top")).toContainText("Questão 2 de 2");
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.locator(".result-row").first().getByRole("img", { name: "Sem resposta" })).toBeVisible();
  await expect(page.locator(".result-row").first().locator(".result-time")).toHaveText("Tempo: 0:03");
});

test("history can finish and delete a chosen session with cancel available", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("spinbutton", { name: "Quantidade de questões" }).fill("2");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  const note = page.getByRole("textbox", { name: "Anotação desta sessão" });
  await expect(note).toBeEnabled();
  const path = new URL(page.url()).pathname;
  const sessionId = path.split("/").pop()!;
  const questionId = (await note.getAttribute("id"))!.slice(5);
  await note.fill("Nota para consultar após encerrar pelo histórico");
  await page.getByRole("button", { name: "Salvar nota" }).click();
  await expect(page.getByText("Nota salva nesta sessão.")).toBeVisible();
  await page.goto("/history");
  const row = page.locator(".history-entry").filter({ has: page.locator(`a[href="${path}"]`) });
  await row.getByRole("button", { name: "Encerrar sessão" }).click();
  const finishDialog = page.getByRole("dialog", { name: "Encerrar sessão?" });
  await finishDialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(row.getByRole("link", { name: /Retomar/ })).toBeVisible();
  await row.getByRole("button", { name: "Encerrar sessão" }).click();
  await finishDialog.getByRole("button", { name: "Encerrar sessão", exact: true }).click();
  await expect(finishDialog).not.toBeVisible();
  const completed = page.locator(".history-entry").filter({ has: page.locator(`a[href="/results/${sessionId}"]`) });
  await expect(completed.getByRole("link", { name: /Resultado/ })).toBeVisible();
  await completed.getByRole("link", { name: /Resultado/ }).click();
  await page.locator(".result-row").first().click();
  await expect(page.getByRole("dialog").locator(".note-body")).toHaveText("Nota para consultar após encerrar pelo histórico");
  await page.goto("/history");
  await completed.getByRole("button", { name: "Excluir", exact: true }).click();
  const deleteDialog = page.getByRole("dialog", { name: "Excluir sessão?" });
  await deleteDialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(completed).toBeVisible();
  await completed.getByRole("button", { name: "Excluir", exact: true }).click();
  await deleteDialog.getByRole("button", { name: "Excluir sessão", exact: true }).click();
  await expect(deleteDialog).not.toBeVisible();
  await expect(page.locator(`a[href="/results/${sessionId}"]`)).toHaveCount(0);
  await page.reload();
  await expect(page.locator(`a[href="/results/${sessionId}"]`)).toHaveCount(0);
  await page.goto("/notes");
  await expect(page.locator(`a[href="/notes/${sessionId}/${questionId}"]`)).toHaveCount(0);
});

test("review mode also records time and notes remain easy to find outside practice", async ({ page }) => {
  await page.clock.install();
  await page.goto("/practice");
  await page.getByRole("spinbutton", { name: "Quantidade de questões" }).fill("1");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.getByRole("textbox", { name: "Anotação desta sessão" })).toBeEnabled();
  await page.clock.fastForward(6000);
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await page.getByRole("button", { name: "Ver resultado" }).click();
  await expect(page.getByText("Tempo nas questões", { exact: true })).toBeVisible();
  await expect(page.locator(".result-time")).not.toHaveText("Tempo: 0:00");
  await page.screenshot({ path: test.info().outputPath("results-with-time.png"), fullPage: true });
  await page.goto("/notes");
  await expect(page.locator("details")).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Buscar nas anotações" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: test.info().outputPath("notes-mobile.png"), fullPage: true });
});

test("prioritising unseen or missed questions follows what was already answered", async ({ page }) => {
  const correct = /Estes feijões provêm deste saco, estes feijões são pretos, logo todos/;
  // The priority is chosen in the home preferences and every new session starts from it.
  async function prefer(title: string) {
    await page.goto("/");
    await page.getByText("Preferências", { exact: true }).click();
    await page.locator("label.choice-card", { hasText: title }).click();
    await page.goto("/practice");
  }
  await page.goto("/practice");
  await expect(page.getByRole("radio", { name: /Todas as questões.*69 questões/ })).toBeVisible();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  // Question 1 is answered wrong on purpose, then the session is closed.
  await expect(page.locator(".runner-top")).toContainText("Questão 1 de 69");
  await page.getByRole("radio", { name: /Os feijões deste saco são pretos, assim, eles são pretos porque provêm deste saco/ }).check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await expect(page.getByText("Resposta incorreta", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByRole("heading", { name: "Resultados", exact: true })).toBeVisible();

  await page.goto("/practice");
  await expect(page.getByRole("radio", { name: /Todas as questões.*68 questões/ })).toBeVisible();
  await prefer("Que errei");
  await expect(page.getByRole("radio", { name: /Todas as questões.*1 questões/ })).toBeVisible();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.locator(".runner-top")).toContainText("Questão 1 de 1");
  await expect(page.getByRole("radio", { name: correct })).toBeVisible();
  await page.getByRole("radio", { name: correct }).check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByRole("heading", { name: "Resultados", exact: true })).toBeVisible();

  // Fixed that miss, so nothing is left to retry; unseen questions exclude the one already answered.
  await prefer("Que errei");
  await expect(page.getByText("Você não tem questões erradas nesta área.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Iniciar sessão" })).toBeDisabled();
  await prefer("Ainda não respondidas");
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.locator(".runner-top")).toContainText("Questão 1 de 68");
  await expect(page.getByRole("radio", { name: correct })).toHaveCount(0);
});
