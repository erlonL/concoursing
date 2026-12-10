// Records the demo walkthrough (timed practice -> history -> result -> question review).
// Usage: node scripts/record-demo.mjs <baseUrl> <outDir>
// The app keeps all data in localStorage, so state is carried between browser
// contexts with storageState. Serve the static export (app/out) on <baseUrl>.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const require = createRequire(join(dirname(fileURLToPath(import.meta.url)), "../app/package.json"));
const { chromium } = require("@playwright/test");

const base = process.argv[2] ?? "http://127.0.0.1:3102";
const outDir = process.argv[3] ?? "/tmp/concoursing-demo";
const size = { width: 1120, height: 760 };
const NOTE = "Dúvida entre C e D. Revisar as funções da escrita (registrar x transmitir).";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const cursorScript = () => {
  const make = () => {
    if (document.getElementById("demo-cursor")) return;
    const c = document.createElement("div");
    c.id = "demo-cursor"; c.setAttribute("popover", "manual");
    c.style.cssText = "position:fixed;inset:auto;margin:0;padding:0;border:0;background:transparent;overflow:visible;pointer-events:none;width:0;height:0;left:-50px;top:-50px;transition:transform .08s linear";
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" style="position:absolute;left:0;top:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))"><path d="M4 2l15 9-6.5 1.6L9.5 19z" fill="#1A2320" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><span id="demo-ripple" style="position:absolute;left:-18px;top:-18px;width:36px;height:36px;border-radius:50%;background:rgba(217,121,89,.45);opacity:0;transform:scale(.3)"></span>';
    document.documentElement.appendChild(c);
    c.showPopover();
    const top = () => { try { c.hidePopover(); c.showPopover(); } catch {} };
    addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; top(); }, true);
    addEventListener("mousedown", () => {
      const r = c.querySelector("#demo-ripple");
      r.animate([{ opacity: 0.9, transform: "scale(.3)" }, { opacity: 0, transform: "scale(1.6)" }], { duration: 450, easing: "ease-out" });
    }, true);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", make); else make();
};


const browser = await chromium.launch();
const newCtx = (extra = {}) => browser.newContext({ viewport: size, deviceScaleFactor: 1, locale: "pt-BR", ...extra });

// Starts a practice through the UI. Returns the page already on the first question.
async function startPractice(page, { category, mode, count }) {
  await page.goto(base + "/practice/");
  await page.locator(".choice-card", { hasText: category }).click();
  await page.locator(".choice-card", { hasText: mode }).click();
  await page.getByRole("radio", { name: String(count), exact: true }).click();
  await page.getByRole("button", { name: "Iniciar sessão" }).click();
}
async function answerFast(page, from, total) {
  for (let i = from; i < total; i++) {
    await page.locator(".runner-top").getByText(new RegExp(`Questão ${i + 1} de ${total}`)).waitFor();
    await page.locator(".option").nth(i % 5).click();
    await page.getByRole("button", { name: "Confirmar resposta" }).click();
    await page.getByRole("button", { name: i === total - 1 ? "Ver resultado" : "Próxima questão" }).click();
  }
  await page.getByRole("heading", { name: "Resultados" }).waitFor().catch(async (e) => { await page.screenshot({ path: "/tmp/fail.png" }); throw e; });
}

// 0. Prior sessions so Histórico looks lived-in (not recorded).
let state;
{
  const ctx = await newCtx(); const page = await ctx.newPage();
  for (const plan of [
    { category: "Legislação", mode: "Revisão", count: 3 },
    { category: "Conhecimentos", mode: "Cronometrado", count: 5 },
    { category: "Língua Portuguesa", mode: "Revisão", count: 5 },
  ]) {
    await startPractice(page, plan);
    await answerFast(page, 0, plan.count);
    await wait(1100);
  }
  state = await ctx.storageState(); await ctx.close();
}

// A. Recorded: pick a timed practice, answer Q1 and Q2 (with a note on Q2).
const dirA = join(outDir, "a"), dirB = join(outDir, "b");
let sessionUrl;
{
  const ctx = await newCtx({ storageState: state, recordVideo: { dir: dirA, size } });
  await ctx.addInitScript(cursorScript);
  const page = await ctx.newPage();
  async function glide(locator) {
    await locator.scrollIntoViewIfNeeded(); await wait(150);
    const box = await locator.boundingBox();
    await page.mouse.move(box.x + box.width / 2 + (Math.random() * 6 - 3), box.y + Math.min(box.height / 2, 24), { steps: 28 });
    await wait(220);
  }
  globalThis.click = async (locator, after = 500) => { await glide(locator); await page.mouse.down(); await wait(70); await page.mouse.up(); await wait(after); };
  const click = globalThis.click;

  await page.goto(base + "/");
  await page.mouse.move(size.width / 2, 120);
  await page.locator("#home-title").waitFor();
  await wait(1400);
  await click(page.getByRole("button", { name: "Montar sessão" }), 900);
  await click(page.locator(".choice-card", { hasText: "Língua Portuguesa" }), 500);
  await click(page.locator(".choice-card", { hasText: "Cronometrado" }), 800);
  await click(page.getByRole("radio", { name: "5", exact: true }), 800);
  await click(page.getByRole("button", { name: "Iniciar sessão" }), 400);

  const picks = [1, 3];
  for (let i = 0; i < 2; i++) {
    await page.locator(".runner-top").getByText(new RegExp(`Questão ${i + 1} de 5`)).waitFor();
    await page.waitForFunction(() => { const t = document.querySelector("textarea"); return t && !t.disabled; });
    await wait(1300);
    if (i === 1) {
      await click(page.locator(".tools-card summary"), 600);
      await click(page.getByRole("textbox", { name: "Anotações" }), 300);
      await page.keyboard.type(NOTE, { delay: 38 });
      await page.getByText("✓ Salvo").waitFor();
      await wait(1100);
    }
    await click(page.locator(".option").nth(picks[i]), 700);
    await click(page.getByRole("button", { name: "Confirmar resposta" }), 1100);
    if (i === 0) await click(page.getByRole("button", { name: "Próxima questão" }), 600);
  }
  sessionUrl = page.url();
  state = await ctx.storageState();
  await ctx.close();
}

// Cut: finish the remaining questions off-camera.
{
  const ctx = await newCtx({ storageState: state }); const page = await ctx.newPage();
  await page.goto(sessionUrl);
  await page.getByRole("button", { name: "Próxima questão" }).click();
  await answerFast(page, 2, 5);
  state = await ctx.storageState(); await ctx.close();
}

// B. Recorded: Histórico -> Resultados -> annotated question.
{
  const ctx = await newCtx({ storageState: state, recordVideo: { dir: dirB, size } });
  await ctx.addInitScript(cursorScript);
  const page = await ctx.newPage();
  async function click(locator, after = 500) {
    await locator.scrollIntoViewIfNeeded(); await wait(150);
    const box = await locator.boundingBox();
    await page.mouse.move(box.x + box.width / 2 + (Math.random() * 6 - 3), box.y + Math.min(box.height / 2, 24), { steps: 28 });
    await wait(220); await page.mouse.down(); await wait(70); await page.mouse.up(); await wait(after);
  }
  await page.goto(base + "/history/");
  await page.mouse.move(size.width / 2, 300);
  await page.locator(".history-session-link").first().waitFor();
  await wait(1800);
  await click(page.locator(".history-session-link").first(), 400);

  await page.getByRole("heading", { name: "Resultados" }).waitFor();
  await wait(2200);
  await page.mouse.wheel(0, 380);
  await wait(1000);
  const noted = page.locator(".result-row").filter({ has: page.getByRole("img", { name: "Tem anotação" }) }).first();
  await click(noted.locator(".result-question-link"), 400);
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await wait(1500);
  await click(dialog.getByRole("button", { name: /^Mostrar resposta correta e sua resposta/ }), 1200);
  await dialog.locator(".review-note").scrollIntoViewIfNeeded();
  await wait(3000);
  await ctx.close();
}
await browser.close();
console.log("videos written to", dirA, dirB);
