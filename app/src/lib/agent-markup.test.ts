import { describe, expect, it } from "vitest";
import { withMarkup } from "./agent-markup";

describe("withMarkup", () => {
  it("returns the text untouched without marks", () => {
    expect(withMarkup("sem destaque")).toBe("sem destaque");
  });

  it("wraps underline as __x__ and italic as *x*", () => {
    expect(withMarkup("um termo e outro", [{ start: 3, end: 8, kind: "underline" }, { start: 11, end: 16, kind: "italic" }])).toBe("um __termo__ e *outro*");
  });

  it("handles marks given out of order and at the edges", () => {
    expect(withMarkup("abc", [{ start: 2, end: 3, kind: "italic" }, { start: 0, end: 1, kind: "underline" }])).toBe("__a__b*c*");
  });
});
