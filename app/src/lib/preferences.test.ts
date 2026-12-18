import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultPreferences, loadPreferences, savePreferences } from "./preferences";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("session preferences", () => {
  it("defaults to unseen questions in review mode", () => {
    expect(loadPreferences()).toEqual(defaultPreferences);
    expect(defaultPreferences).toEqual({ priority: "unseen", mode: "review", secondsPerQuestion: 120 });
  });

  it("round-trips a saved choice", () => {
    savePreferences({ priority: "missed", mode: "timed", secondsPerQuestion: 90 });
    expect(loadPreferences()).toEqual({ priority: "missed", mode: "timed", secondsPerQuestion: 90 });
  });

  it("ignores corrupt or unknown values field by field", () => {
    store.set("concoursing:preferences:v1", JSON.stringify({ priority: "nonsense", mode: "timed", secondsPerQuestion: 0 }));
    expect(loadPreferences()).toEqual({ priority: "unseen", mode: "timed", secondsPerQuestion: 120 });
    store.set("concoursing:preferences:v1", "{not json");
    expect(loadPreferences()).toEqual(defaultPreferences);
  });
});
