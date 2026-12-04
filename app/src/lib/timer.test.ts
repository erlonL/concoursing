import { describe, expect, it } from "vitest";
import { clampRemaining, displayedRemaining, nextPosition, persistedRemaining } from "./timer";

describe("timed session transitions", () => {
  it("never increases persisted time after a delayed or repeated save", () => {
    expect(persistedRemaining(70, 95)).toBe(70);
    expect(persistedRemaining(70, 65)).toBe(65);
    expect(clampRemaining(300)).toBe(120);
    expect(displayedRemaining(65, 5000)).toBe(60);
    expect(displayedRemaining(2, 7000)).toBe(0);
  });
  it("advances the last question to the completed position", () => {
    expect(nextPosition(9, 10)).toBe(10);
    expect(() => nextPosition(10, 10)).toThrow();
  });
});
