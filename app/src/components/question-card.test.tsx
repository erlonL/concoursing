import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuestionCard } from "./question-card";
import { questions } from "@/lib/exam";

describe("audited question rendering", () => {
  it("renders source underlines as text markup", () => {
    const html = renderToStaticMarkup(<QuestionCard question={questions[4]} />);
    expect(html).toContain("<u>aonde</u>");
    expect(html).not.toContain("dangerouslySetInnerHTML");
  });
  it("renders restored formula and annulment status", () => {
    const formula = renderToStaticMarkup(<QuestionCard question={questions[50]} />);
    const annulled = renderToStaticMarkup(<QuestionCard question={questions[29]} />);
    expect(formula).toContain("1/(1+e⁻ᶻ)");
    expect(annulled).toContain("Questão anulada pela FGV");
  });
});
