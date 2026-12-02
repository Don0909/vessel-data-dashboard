import { Link, useSearchParams } from "react-router";
import { useTrips, useVessels } from "../api/data";
import { SeverityBadge } from "../components/SeverityBadge";
import { EmptyMessage, ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { alertLabel } from "../lib/alerts";
import { formatDateTime, formatDuration, formatNumber } from "../lib/format";
import {
  applyTripFilters,
  defaultFilters,
  parseTripFilters,
  sortOptions,
  tripFiltersToParams,
  type SortKey,
  type TripFilters,
} from "../lib/tripFilters";
import type { TripSummary, Vessel } from "../types/data";

const seaLabel = { calm: "Calm", moderate: "Moderate", rough: "Rough" } as const;

const fieldClass =
  "rounded-lg border border-field-line bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-2";

export function TripsPage() {
  useDocumentTitle("Trips | Vessel Data Dashboard");
  const vesselsQuery = useVessels();
  const tripsQuery = useTrips();
  const [searchParams, setSearchParams] = useSearchParams();

  const failed = vesselsQuery.isError ? vesselsQuery : tripsQuery.isError ? tripsQuery : null;
  if (failed) {
    return (
      <ErrorMessage
        error={failed.error}
        onRetry={() => {
          void vesselsQuery.refetch();
          void tripsQuery.refetch();
        }}
      />
    );
  }
  if (!vesselsQuery.data || !tripsQuery.data) return <LoadingMessage text="Loading trips…" />;

  const vessels = vesselsQuery.data;
  const filters = parseTripFilters(
    searchParams,
    vessels.map((v) => v.id),
  );
  const shown = applyTripFilters(tripsQuery.data, filters);
  const vesselName = (id: string) => vessels.find((v) => v.id === id)?.name ?? id;

  const update = (change: Partial<TripFilters>) =>
    setSearchParams(tripFiltersToParams({ ...filters, ...change }), { replace: true });
  const isFiltered = tripFiltersToParams(filters).toString() !== "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Trips</h1>
        <p className="mt-1 text-muted">
          Every simulated trip this month. Select one to see its track, readings and alerts.
        </p>
      </div>

      <form
        role="search"
        aria-label="Filter trips"
        onSubmit={(e) => e.preventDefault()}
        className="flex flex-wrap items-end gap-4 rounded-2xl border border-line bg-surface p-4"
      >
        <label className="flex flex-col gap-1 text-sm text-muted">
          Vessel
          <select
            className={fieldClass}
            value={filters.vessel ?? ""}
            onChange={(e) => update({ vessel: e.target.value || null })}
          >
            <option value="">All vessels</option>
            {vessels.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          Sort by
          <select
            className={fieldClass}
            value={filters.sort}
            onChange={(e) => update({ sort: e.target.value as SortKey })}
          >
            {Object.entries(sortOptions).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 py-2 text-sm text-ink">
          <input
            type="checkbox"
            className="size-4 accent-link"
            checked={filters.alertsOnly}
            onChange={(e) => update({ alertsOnly: e.target.checked })}
          />
          Only trips with alerts
        </label>
        {isFiltered && (
          <button
            type="button"
            onClick={() => setSearchParams(tripFiltersToParams(defaultFilters), { replace: true })}
            className="rounded-lg border border-field-line px-3 py-2 text-sm text-ink hover:bg-surface-2"
          >
            Clear filters
          </button>
        )}
      </form>

      <p role="status" className="text-sm text-muted">
        Showing {shown.length} of {tripsQuery.data.length} trips
      </p>

      {shown.length === 0 ? (
        <EmptyMessage>
          No trips match these filters.{" "}
          <button
            type="button"
            className="font-medium text-link underline"
            onClick={() => setSearchParams(tripFiltersToParams(defaultFilters), { replace: true })}
          >
            Clear filters
          </button>
        </EmptyMessage>
      ) : (
        <>
          <TripTable trips={shown} vesselName={vesselName} />
          <TripCards trips={shown} vesselName={vesselName} />
        </>
      )}
    </div>
  );
}

interface ListProps {
  trips: TripSummary[];
  vesselName: (id: Vessel["id"]) => string;
}

function AlertBadges({ trip }: { trip: TripSummary }) {
  if (trip.alerts.length === 0) return <span className="text-muted">None</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {trip.alerts.map((alert, i) => (
        <SeverityBadge key={i} severity={alert.severity}>
          {alertLabel[alert.type]}
        </SeverityBadge>
      ))}
    </span>
  );
}

function TripTable({ trips, vesselName }: ListProps) {
  return (
    <div className="hidden overflow-x-auto rounded-2xl border border-line md:block">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Departure
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Vessel and route
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Duration
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Distance
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Fuel
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Sea
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Alerts
            </th>
          </tr>
        </thead>
        <tbody>
          {trips.map((trip) => (
            <tr key={trip.id} className="border-t border-line hover:bg-surface">
              <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                <Link to={`/trips/${trip.id}`} className="font-medium text-link hover:underline">
                  {formatDateTime(trip.departure)}
                </Link>
              </td>
              <td className="px-4 py-3">
                <span className="font-semibold text-ink">{vesselName(trip.vesselId)}</span>
                <span className="block text-xs text-muted">{trip.routeName}</span>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                {formatDuration(trip.durationMin)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                {formatNumber(trip.distanceNm, 1)} nm
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                {formatNumber(trip.fuelL)} L
                <span className="block text-xs text-muted">
                  {formatNumber(trip.fuelPerNm, 1)} L/nm
                </span>
              </td>
              <td className="px-4 py-3">{seaLabel[trip.seaState]}</td>
              <td className="px-4 py-3">
                <AlertBadges trip={trip} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TripCards({ trips, vesselName }: ListProps) {
  return (
    <ul className="space-y-3 md:hidden">
      {trips.map((trip) => (
        <li key={trip.id}>
          <Link
            to={`/trips/${trip.id}`}
            className="block rounded-2xl border border-line p-4 hover:bg-surface"
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-ink">{vesselName(trip.vesselId)}</span>
              <span className="text-sm tabular-nums text-muted">
                {formatDateTime(trip.departure)}
              </span>
            </span>
            <span className="block text-sm text-muted">{trip.routeName}</span>
            <span className="mt-2 block text-sm tabular-nums text-fg">
              {formatDuration(trip.durationMin)} · {formatNumber(trip.distanceNm, 1)} nm ·{" "}
              {formatNumber(trip.fuelPerNm, 1)} L/nm · {seaLabel[trip.seaState]} sea
            </span>
            {trip.alerts.length > 0 && (
              <span className="mt-2 block">
                <AlertBadges trip={trip} />
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
