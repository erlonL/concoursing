import { describe, expect, it } from "vitest";
import { formatDuration, clampRemaining, displayedRemaining, nextPosition, persistedRemaining } from "./timer";

describe("timed session transitions", () => {
  it("never increases persisted time after a delayed or repeated save", () => {
    expect(persistedRemaining(70, 95)).toBe(70);
    expect(persistedRemaining(70, 65)).toBe(65);
    expect(clampRemaining(300)).toBe(120);
    expect(clampRemaining(400, 300)).toBe(300);
    expect(persistedRemaining(250, 299, 300)).toBe(250);
    expect(displayedRemaining(65, 5000)).toBe(60);
    expect(displayedRemaining(2, 7000)).toBe(0);
  });
  it("advances the last question to the completed position", () => {
    expect(nextPosition(9, 10)).toBe(10);
    expect(() => nextPosition(10, 10)).toThrow();
  });
  it("formats measured durations and distinguishes unrecorded historical time", () => {
    expect(formatDuration(null)).toBe("Não registrado");
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(73500)).toBe("1:13");
    expect(formatDuration(3605000)).toBe("1:00:05");
  });

});
