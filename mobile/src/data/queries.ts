import { useQuery } from "@tanstack/react-query";
import type {
  FleetAlert,
  TripDetail,
  TripSummary,
  Vessel,
  VesselMaintenance,
} from "@web/types/data";
import { loadData } from "./load";

function useData<T>(path: string, enabled = true) {
  return useQuery({
    queryKey: ["data", path],
    queryFn: () => loadData<T>(path),
    enabled,
    // The data is the same simulated month for everyone; there is nothing new to fetch often.
    staleTime: 60 * 60 * 1000,
  });
}

export const useVessels = () => useData<Vessel[]>("vessels.json");
export const useTrips = () => useData<TripSummary[]>("trips.json");
export const useAlerts = () => useData<FleetAlert[]>("alerts.json");
export const useMaintenance = () => useData<VesselMaintenance[]>("maintenance.json");
export const useTrip = (tripId: string | undefined) =>
  useData<TripDetail>(`trips/${tripId ?? ""}.json`, tripId !== undefined && tripId !== "");
