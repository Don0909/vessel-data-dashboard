import AsyncStorage from "@react-native-async-storage/async-storage";

/** The JSON files the Logn web demo publishes; the app reads the same ones. */
export const DATA_URL = "https://don0909.github.io/vessel-data-dashboard/data/";

export class DataError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "DataError";
    this.status = status;
  }
}

/** What a screen gets: the data, when it was downloaded, and whether it came from the phone. */
export interface Loaded<T> {
  data: T;
  savedAt: number;
  offline: boolean;
}

interface Storage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface LoadDeps {
  fetch: typeof fetch;
  storage: Storage;
  now: () => number;
}

const defaultDeps: LoadDeps = {
  fetch: (...args) => fetch(...args),
  storage: AsyncStorage,
  now: () => Date.now(),
};

const cacheKey = (path: string) => `logn:data:${path}`;

async function readCache<T>(storage: Storage, path: string): Promise<Loaded<T> | null> {
  try {
    const raw = await storage.getItem(cacheKey(path));
    if (raw === null) return null;
    const saved = JSON.parse(raw) as { savedAt: number; data: T };
    return { data: saved.data, savedAt: saved.savedAt, offline: true };
  } catch {
    return null;
  }
}

/**
 * Downloads one data file and keeps a copy on the phone. A manager checking the fleet from a
 * harbour or a car often has no signal: when the network or the server fails, the last copy is
 * shown instead, marked as offline so the screen can say how old it is.
 */
export async function loadData<T>(path: string, deps: LoadDeps = defaultDeps): Promise<Loaded<T>> {
  let response: Response;
  try {
    response = await deps.fetch(`${DATA_URL}${path}`);
  } catch {
    const cached = await readCache<T>(deps.storage, path);
    if (cached) return cached;
    throw new DataError(0, "No connection, and this has not been downloaded before.");
  }

  if (response.status === 404) throw new DataError(404, "Not found.");
  if (!response.ok) {
    const cached = await readCache<T>(deps.storage, path);
    if (cached) return cached;
    throw new DataError(response.status, "The data could not be loaded.");
  }

  let data: T;
  try {
    data = (await response.json()) as T;
  } catch {
    throw new DataError(response.status, "The data could not be read.");
  }

  const savedAt = deps.now();
  try {
    await deps.storage.setItem(cacheKey(path), JSON.stringify({ savedAt, data }));
  } catch {
    // A full or unavailable storage only means no offline copy; the data itself is fine.
  }
  return { data, savedAt, offline: false };
}
