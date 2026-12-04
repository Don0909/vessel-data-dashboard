import type { Loaded } from "../data/load";

/** The oldest copy a screen is showing from the phone, or null when everything is fresh. */
export function offlineSince(loaded: (Loaded<unknown> | undefined)[]): number | null {
  const offline = loaded.filter((l): l is Loaded<unknown> => l !== undefined && l.offline);
  if (offline.length === 0) return null;
  return Math.min(...offline.map((l) => l.savedAt));
}
