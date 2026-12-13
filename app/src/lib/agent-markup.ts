import type { Mark } from "./exam";

/**
 * Plain text for the tutor with the exam's typography kept: underlined passages as `__x__`,
 * italic ones as `*x*`. Many questions ("os termos destacados…") cannot be answered without it.
 * Keep in sync with `with_markup` in agent/src/agent_service/evals/bank.py.
 */
export function withMarkup(value: string, marks: Mark[] = []): string {
  let out = "";
  let offset = 0;
  for (const mark of [...marks].sort((a, b) => a.start - b.start)) {
    const wrap = mark.kind === "underline" ? "__" : "*";
    out += value.slice(offset, mark.start) + wrap + value.slice(mark.start, mark.end) + wrap;
    offset = mark.end;
  }
  return out + value.slice(offset);
}
