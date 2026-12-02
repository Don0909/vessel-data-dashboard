import { afterEach, describe, expect, it, vi } from "vitest";
import { DataError, describeError, fetchData } from "./data";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchData", () => {
  it("reads a JSON file from the data folder", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('[{"id":"kria"}]', {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchData("vessels.json")).resolves.toEqual([{ id: "kria" }]);
    expect(fetchMock).toHaveBeenCalledWith("/data/vessels.json");
  });

  it("turns a missing file into a 404 DataError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 404 })));
    await expect(fetchData("trips/nope.json")).rejects.toMatchObject({ status: 404 });
  });

  it("explains a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const error = await fetchData("trips.json").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataError);
    expect(describeError(error)).toMatch(/could not reach/i);
  });

  it("treats an HTML page served for a missing file as not found", async () => {
    const page = new Response("<!doctype html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(page));
    await expect(fetchData("trips/nope.json")).rejects.toMatchObject({ status: 404 });
  });

  it("reports a damaged file", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("{not json", {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    await expect(fetchData("trips.json")).rejects.toThrow(/damaged/);
  });
});
