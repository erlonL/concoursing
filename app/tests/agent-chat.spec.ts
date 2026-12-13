import { expect, test } from "@playwright/test";
import { FakeAgent } from "./fake-agent";

const QUESTION_URL = "/questions/tjrj-analista-ia-t1-2026-r1/tjrj-analista-ia-t1-2026-q01";
const agent = new FakeAgent();

test.beforeAll(async () => { await agent.start(); });
test.beforeEach(() => agent.reset());
test.afterAll(async () => { await agent.stop(); });

test("chat streams the reply as it arrives and keeps the history after reload", async ({ page }) => {
  await page.goto(QUESTION_URL);
  const input = page.getByRole("textbox", { name: "Mensagem para o tutor" });
  await expect(input).toBeEnabled();
  await input.fill("Explique a resposta.");
  await page.getByRole("button", { name: "Enviar" }).click();

  const log = page.getByRole("log", { name: "Conversa com o tutor" });
  await expect(log.getByText("Explique a resposta.")).toBeVisible();
  // The first chunk is on screen before the rest has been sent: the reply is streamed.
  await expect(log.locator(".chat-msg.assistant")).toHaveText("Olá");
  await expect(log.locator(".chat-msg.assistant")).toHaveText("Olá, mundo");
  await expect(input).toBeEnabled();

  await page.reload();
  await expect(log.locator(".chat-msg.user")).toHaveText("Explique a resposta.");
  await expect(log.locator(".chat-msg.assistant")).toHaveText("Olá, mundo");

  // The question page always shows the key, so the agent is told it is revealed.
  expect(agent.received.at(-1)?.key).toMatchObject({ key_status: "revealed", official_key: "B" });
});

test("a failed reply shows an error and retrying keeps the same idempotency key", async ({ page }) => {
  await page.goto(QUESTION_URL.replace("q01", "q02"));
  const input = page.getByRole("textbox", { name: "Mensagem para o tutor" });
  await expect(input).toBeEnabled();
  await input.fill("vai falhar");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.locator(".chat-error")).toContainText("O Claude falhou ao responder.");
  agent.failOn = "nunca-mais";
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.locator(".chat-msg.assistant")).toHaveText("Olá, mundo");
  const keys = agent.received.filter((m) => m.text === "vai falhar").map((m) => m.idempotency_key);
  expect(keys).toHaveLength(2);
  expect(new Set(keys).size).toBe(1);
});

test("the chat is disabled when the agent is not available", async ({ page }) => {
  await page.route("**/health", (route) => route.abort());
  await page.goto(QUESTION_URL);
  await expect(page.getByRole("status").getByText("IA indisponível")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Mensagem para o tutor" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Enviar" })).toBeDisabled();
});

test("in results review the agent is told the key is hidden until the learner reveals it", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("radio", { name: /Cronometrado/ }).check();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
  await expect(page.locator(".runner-top").getByText(/Questão 1 de/)).toBeVisible();
  await page.locator(".options").getByRole("radio").first().check();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await page.locator(".result-row").first().getByRole("link").click();

  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("textbox", { name: "Mensagem para o tutor" });
  await expect(input).toBeEnabled();
  await input.fill("Qual é a certa?");
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.locator(".chat-msg.assistant")).toHaveText("Olá, mundo");
  expect(agent.received.at(-1)?.key).toMatchObject({ key_status: "hidden", official_key: null, learner_answer: null });

  await dialog.getByRole("button", { name: /^Mostrar resposta correta e sua resposta/ }).click();
  await input.fill("E agora?");
  await dialog.getByRole("button", { name: "Enviar" }).click();
  await expect(dialog.locator(".chat-msg.assistant")).toHaveCount(2);
  const key = agent.received.at(-1)?.key;
  expect(key?.key_status).toBe("revealed");
  expect(key?.official_key).toMatch(/^[A-E]$/);
  expect(key?.learner_answer).toMatch(/^[A-E]$/);
});
