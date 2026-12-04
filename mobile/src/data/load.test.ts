import { DATA_URL, loadData, type LoadDeps } from "./load";

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: async (key: string) => items.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      items.set(key, value);
    },
  };
}

function deps(fetchImpl: () => Promise<Response>, storage = memoryStorage()): LoadDeps {
  return { fetch: jest.fn(fetchImpl), storage, now: () => 1_000 };
}

const vessels = [{ id: "lundi", name: "Lundi" }];

describe("loadData", () => {
  it("downloads the file from the published demo and keeps a copy", async () => {
    const storage = memoryStorage();
    const d = deps(async () => Response.json(vessels), storage);

    await expect(loadData("vessels.json", d)).resolves.toEqual({
      data: vessels,
      savedAt: 1_000,
      offline: false,
    });
    expect(d.fetch).toHaveBeenCalledWith(`${DATA_URL}vessels.json`);
    expect(JSON.parse(storage.items.get("logn:data:vessels.json") ?? "")).toEqual({
      savedAt: 1_000,
      data: vessels,
    });
  });

  it("shows the last copy, marked offline, when there is no connection", async () => {
    const storage = memoryStorage({
      "logn:data:vessels.json": JSON.stringify({ savedAt: 500, data: vessels }),
    });
    const d = deps(() => Promise.reject(new TypeError("Network request failed")), storage);

    await expect(loadData("vessels.json", d)).resolves.toEqual({
      data: vessels,
      savedAt: 500,
      offline: true,
    });
  });

  it("also falls back to the copy when the server fails", async () => {
    const storage = memoryStorage({
      "logn:data:vessels.json": JSON.stringify({ savedAt: 500, data: vessels }),
    });
    const d = deps(async () => new Response("down", { status: 503 }), storage);

    await expect(loadData("vessels.json", d)).resolves.toMatchObject({ offline: true });
  });

  it("explains the problem when there is no connection and no copy", async () => {
    const d = deps(() => Promise.reject(new TypeError("Network request failed")));

    await expect(loadData("vessels.json", d)).rejects.toMatchObject({
      name: "DataError",
      status: 0,
      message: "No connection, and this has not been downloaded before.",
    });
  });

  it("never hides a missing file behind an old copy", async () => {
    const storage = memoryStorage({
      "logn:data:trips/x.json": JSON.stringify({ savedAt: 500, data: {} }),
    });
    const d = deps(async () => new Response("", { status: 404 }), storage);

    await expect(loadData("trips/x.json", d)).rejects.toMatchObject({ status: 404 });
  });
});
