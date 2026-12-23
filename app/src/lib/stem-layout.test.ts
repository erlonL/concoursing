import { describe, expect, it } from "vitest";
import { questions } from "./exam";
import { layoutStem, stemBreaks } from "./stem-layout";

const find = (key: string) => questions.find((question) => question.id.endsWith(`-${key}`))!;

describe("layoutStem", () => {
  it("puts each V/F item and the closing line of question 50 in its own paragraph", () => {
    const { id, stem } = find("q50");
    const paragraphs = layoutStem(id, stem).split("\n\n");
    expect(paragraphs).toHaveLength(6);
    expect(paragraphs[0]).toContain("curvas de desempenho.\nCom base nas");
    expect(paragraphs.slice(1, 5).every((paragraph) => paragraph.startsWith("( ) "))).toBe(true);
    expect(paragraphs[5]).toBe("A sequência correta é:");
  });

  it.each(Object.entries(stemBreaks))("matches every phrase of %s and changes only whitespace", (key, { line = [], blank = [] }) => {
    const { id, stem, marks } = find(key);
    const laidOut = layoutStem(id, stem);
    for (const phrase of line) expect(laidOut).toContain(`\n${phrase}`);
    for (const phrase of blank) expect(laidOut).toContain(`\n\n${phrase}`);
    expect(laidOut.replace(/\s+/g, " ")).toBe(stem.replace(/\s+/g, " "));
    // Added characters shift the offsets of any underline or italic mark that comes after them.
    for (const { start, end } of marks.stem ?? []) expect(laidOut.slice(start, end)).toBe(stem.slice(start, end));
  });

  it("leaves other questions as they are", () => {
    const { id, stem } = find("q01");
    expect(layoutStem(id, stem)).toBe(stem);
  });
});
