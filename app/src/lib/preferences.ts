import type { Priority } from "./exam-public";
import { DEFAULT_SECONDS, MAX_SECONDS } from "./timer";

export type PracticeMode = "review" | "timed";
export type Preferences = { priority: Priority; mode: PracticeMode; secondsPerQuestion: number };

// Kept apart from the study data so clearing one never touches the other.
const STORAGE_KEY = "concoursing:preferences:v1";
export const defaultPreferences: Preferences = { priority: "unseen", mode: "review", secondsPerQuestion: DEFAULT_SECONDS };
const priorities: Priority[] = ["unseen", "missed", "random"];
const modes: PracticeMode[] = ["review", "timed"];

export function isValidSeconds(value: unknown): value is number { return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_SECONDS; }

/** Reads the saved preferences; anything missing or invalid falls back to the default. */
export function loadPreferences(): Preferences {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Preferences> | null;
    return {
      priority: priorities.includes(parsed?.priority as Priority) ? parsed!.priority as Priority : defaultPreferences.priority,
      mode: modes.includes(parsed?.mode as PracticeMode) ? parsed!.mode as PracticeMode : defaultPreferences.mode,
      secondsPerQuestion: isValidSeconds(parsed?.secondsPerQuestion) ? parsed!.secondsPerQuestion! : defaultPreferences.secondsPerQuestion,
    };
  } catch { return { ...defaultPreferences }; }
}

export function savePreferences(preferences: Preferences): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)); } catch { /* storage unavailable: the choice applies to this visit only */ }
}
