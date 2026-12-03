import { useQuery } from "@tanstack/react-query";
import type {
  DatasetMeta,
  FleetAlert,
  FleetTracks,
  TripDetail,
  TripSummary,
  Vessel,
  VesselMaintenance,
  Weekly,
} from "../types/data";

export class DataError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "DataError";
    this.status = status;
  }
}

/** Reads one of the generated JSON files that ship with the site. */
export async function fetchData<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
  } catch {
    throw new DataError(0, "Could not reach the server. Check your connection and try again.");
  }
  if (response.status === 404) throw new DataError(404, "Not found.");
  if (!response.ok) throw new DataError(response.status, "The data could not be loaded.");
  // Hosts that serve the app for unknown paths answer a missing file with the HTML page
  // and a 200, so anything that is not JSON counts as missing.
  if (!(response.headers.get("content-type") ?? "").includes("json")) {
    throw new DataError(404, "Not found.");
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new DataError(response.status, "The data file is damaged.");
  }
}

export function describeError(error: unknown): string {
  return error instanceof DataError ? error.message : "Something went wrong.";
}

const TRIP_ID = /^[a-z0-9-]{1,64}$/;

export function useVessels() {
  return useQuery({ queryKey: ["vessels"], queryFn: () => fetchData<Vessel[]>("vessels.json") });
}

export function useTrips() {
  return useQuery({ queryKey: ["trips"], queryFn: () => fetchData<TripSummary[]>("trips.json") });
}

export function useMeta() {
  return useQuery({ queryKey: ["meta"], queryFn: () => fetchData<DatasetMeta>("meta.json") });
}

export function useMaintenance() {
  return useQuery({
    queryKey: ["maintenance"],
    queryFn: () => fetchData<VesselMaintenance[]>("maintenance.json"),
  });
}

export function useWeekly() {
  return useQuery({ queryKey: ["weekly"], queryFn: () => fetchData<Weekly>("weekly.json") });
}

export function useAlerts() {
  return useQuery({ queryKey: ["alerts"], queryFn: () => fetchData<FleetAlert[]>("alerts.json") });
}

export function useFleetTracks() {
  return useQuery({
    queryKey: ["fleet-tracks"],
    queryFn: () => fetchData<FleetTracks>("fleet-tracks.json"),
  });
}

/** The query for one trip's readings, shared by every page that needs them. */
export function tripQuery(id: string) {
  return {
    queryKey: ["trip", id],
    queryFn: () => {
      // Only well-formed ids reach the network: anything else is simply not a trip.
      if (!TRIP_ID.test(id)) throw new DataError(404, "Not found.");
      return fetchData<TripDetail>(`trips/${id}.json`);
    },
  };
}

export function useTrip(id: string) {
  return useQuery(tripQuery(id));
}
