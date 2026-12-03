import { Link } from "react-router";
import { useMaintenance, useMeta, useTrips, useVessels } from "../api/data";
import { EfficiencyChart } from "../components/EfficiencyChart";
import { SeverityBadge } from "../components/SeverityBadge";
import { StatTile } from "../components/StatTile";
import { EmptyMessage, ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { alertLabel } from "../lib/alerts";
import { efficiencyByVessel, hasAlerts, statsByVessel, totals } from "../lib/fleetStats";
import { formatDate, formatDateTime, formatNumber } from "../lib/format";

const RECENT_ALERTS = 6;

export function FleetPage() {
  useDocumentTitle("Fleet | Vessel Data Dashboard");
  const vesselsQuery = useVessels();
  const tripsQuery = useTrips();
  const metaQuery = useMeta();
  const maintenanceQuery = useMaintenance();

  const failed = [vesselsQuery, tripsQuery, metaQuery, maintenanceQuery].find((q) => q.isError);
  if (failed) {
    return (
      <ErrorMessage
        error={failed.error}
        onRetry={() => {
          void vesselsQuery.refetch();
          void tripsQuery.refetch();
          void metaQuery.refetch();
          void maintenanceQuery.refetch();
        }}
      />
    );
  }
  if (!vesselsQuery.data || !tripsQuery.data || !metaQuery.data || !maintenanceQuery.data) {
    return <LoadingMessage text="Loading the fleet…" />;
  }

  const vessels = vesselsQuery.data;
  const trips = tripsQuery.data;
  const meta = metaQuery.data;
  const sum = totals(trips);
  const perVessel = statsByVessel(vessels, trips);
  const withAlerts = trips.filter(hasAlerts);
  const needsCheck = maintenanceQuery.data.filter((m) => m.alert !== null);
  const vesselName = (id: string) => vessels.find((v) => v.id === id)?.name ?? id;

  return (
    <div className="space-y-10">
      <section aria-labelledby="fleet-title">
        <h1 id="fleet-title" className="text-3xl font-bold">
          Fleet overview
        </h1>
        <p className="mt-1 text-muted">
          {vessels.length} vessels · {formatDate(meta.periodStart)} to{" "}
          {formatDate(new Date(Date.parse(meta.periodEnd) - 1).toISOString())}
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile
            label="Trips"
            value={formatNumber(sum.trips)}
            detail={`${formatNumber(sum.hours)} hours at sea`}
          />
          <StatTile
            label="Distance"
            value={`${formatNumber(sum.distanceNm)} nm`}
            detail="nautical miles sailed"
          />
          <StatTile
            label="Fuel"
            value={`${formatNumber(sum.fuelL)} L`}
            detail={`${formatNumber(sum.fuelL / sum.distanceNm, 1)} L per nm on average`}
          />
          <StatTile
            label="Alerts"
            value={formatNumber(sum.critical + sum.warning)}
            detail={`${sum.critical} critical · ${sum.warning} warning`}
          />
        </dl>
      </section>

      <section aria-labelledby="maintenance-title">
        <h2 id="maintenance-title" className="text-xl font-bold">
          Maintenance
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Each vessel&apos;s fuel efficiency is compared with its first week. A slow, steady rise of{" "}
          {meta.rules.efficiencyLimitPct} % or more usually means a fouled hull or a damaged
          propeller.
        </p>
        {needsCheck.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-ok-line bg-ok-bg p-4 text-sm text-ok-fg">
            Every vessel burns fuel as it did at the start of the month.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {needsCheck.map((m) => (
              <li key={m.vesselId} className="rounded-2xl border border-line p-4">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    {vesselName(m.vesselId)}: check hull and propeller
                  </span>
                  {m.alert && <SeverityBadge severity={m.alert.severity} />}
                </span>
                <span className="mt-1 block text-sm tabular-nums text-muted">
                  Over the limit since {m.alert && formatDate(`${m.alert.since}T00:00:00Z`)}
                </span>
                <span className="mt-2 block text-sm text-fg">{m.alert?.message}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="efficiency-title">
        <h2 id="efficiency-title" className="text-xl font-bold">
          Fuel use per trip
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Fuel per nautical mile on each trip, compared with the usual (median) for that vessel.
          Vessels burn very different amounts, so this shows which trips were unusual for their own
          boat. Select a dot to open the trip.
        </p>
        <div className="mt-4 rounded-2xl border border-line p-4">
          <EfficiencyChart
            rows={efficiencyByVessel(vessels, trips)}
            alertRatio={meta.rules.highFuelRatio}
          />
        </div>
      </section>

      <section aria-labelledby="vessels-title">
        <h2 id="vessels-title" className="text-xl font-bold">
          Vessels
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Vessel
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Trips
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Distance
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Usual fuel
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Alerts
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Last trip
                </th>
              </tr>
            </thead>
            <tbody>
              {perVessel.map((row) => (
                <tr key={row.vessel.id} className="border-t border-line">
                  <th scope="row" className="px-4 py-3 font-normal">
                    <Link
                      to={`/trips?vessel=${row.vessel.id}`}
                      className="font-semibold text-link hover:underline"
                    >
                      {row.vessel.name}
                    </Link>
                    <span className="block text-xs text-muted">
                      {row.vessel.type} · {row.vessel.homePort}
                    </span>
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums">{row.trips}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(row.distanceNm)} nm
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(row.medianFuelPerNm, 1)} L/nm
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {row.critical + row.warning === 0 ? (
                      <span className="text-muted">None</span>
                    ) : (
                      `${row.critical} critical · ${row.warning} warning`
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {row.lastTrip ? (
                      <Link to={`/trips/${row.lastTrip.id}`} className="text-link hover:underline">
                        {formatDateTime(row.lastTrip.departure)}
                      </Link>
                    ) : (
                      <span className="text-muted">No trips</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="attention-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="attention-title" className="text-xl font-bold">
            Trips with alerts
          </h2>
          {withAlerts.length > RECENT_ALERTS && (
            <Link to="/trips?alerts=only" className="text-sm font-medium text-link hover:underline">
              See all {withAlerts.length}
            </Link>
          )}
        </div>
        {withAlerts.length === 0 ? (
          <div className="mt-4">
            <EmptyMessage>No alerts this month.</EmptyMessage>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
            {withAlerts.slice(0, RECENT_ALERTS).map((trip) => {
              const vessel = vessels.find((v) => v.id === trip.vesselId);
              return (
                <li key={trip.id}>
                  <Link
                    to={`/trips/${trip.id}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-surface"
                  >
                    <span className="w-28 shrink-0 text-sm tabular-nums text-muted">
                      {formatDateTime(trip.departure)}
                    </span>
                    <span className="min-w-40 flex-1">
                      <span className="font-semibold text-ink">
                        {vessel?.name ?? trip.vesselId}
                      </span>
                      <span className="block text-xs text-muted">{trip.routeName}</span>
                    </span>
                    <span className="flex flex-wrap gap-2">
                      {trip.alerts.map((alert, i) => (
                        <SeverityBadge key={i} severity={alert.severity}>
                          {alertLabel[alert.type]}
                        </SeverityBadge>
                      ))}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
