export const DEFAULT_SECONDS = 120;
export const MAX_SECONDS = 3600;

export function clampRemaining(seconds: number, limit = DEFAULT_SECONDS): number {
  if (!Number.isFinite(seconds)) throw new Error("Invalid remaining time");
  return Math.max(0, Math.min(limit, Math.floor(seconds)));
}

export function persistedRemaining(current: number, reported: number, limit = DEFAULT_SECONDS): number {
  return Math.min(clampRemaining(current, limit), clampRemaining(reported, limit));
}

export function displayedRemaining(saved: number, elapsedMilliseconds: number): number {
  return Math.max(0, saved - Math.floor(Math.max(0, elapsedMilliseconds) / 1000));
}

export function nextPosition(position: number, questionCount: number): number {
  if (position < 0 || questionCount < 1 || position >= questionCount) throw new Error("Invalid session position");
  return Math.min(position + 1, questionCount);
}


export function formatDuration(milliseconds: number | null): string {
  if (milliseconds === null) return "Não registrado";
  const seconds = Math.floor(Math.max(0, milliseconds) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}:` : ""}${hours ? String(minutes).padStart(2, "0") : minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
