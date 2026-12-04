export const DEFAULT_SECONDS = 120;

export function clampRemaining(seconds: number): number {
  if (!Number.isFinite(seconds)) throw new Error("Invalid remaining time");
  return Math.max(0, Math.min(DEFAULT_SECONDS, Math.floor(seconds)));
}

export function persistedRemaining(current: number, reported: number): number {
  return Math.min(clampRemaining(current), clampRemaining(reported));
}

export function displayedRemaining(saved: number, elapsedMilliseconds: number): number {
  return Math.max(0, saved - Math.floor(Math.max(0, elapsedMilliseconds) / 1000));
}

export function nextPosition(position: number, questionCount: number): number {
  if (position < 0 || questionCount < 1 || position >= questionCount) throw new Error("Invalid session position");
  return Math.min(position + 1, questionCount);
}
