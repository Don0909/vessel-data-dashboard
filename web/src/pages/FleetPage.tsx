import { lazy, Suspense } from "react";
import { Link } from "react-router";
import {
  useAlerts,
  useFleetTracks,
  useMaintenance,
  useMeta,
  useTrips,
  useVessels,
  useWeekly,
} from "../api/data";
import { EfficiencyChart } from "../components/EfficiencyChart";
import { SeverityBadge } from "../components/SeverityBadge";
import { Sparkline } from "../components/Sparkline";
import { StartHere } from "../components/StartHere";
import { StatTile } from "../components/StatTile";
import { WeeklySection } from "../components/WeeklySection";
import { EmptyMessage, ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { alertLabel } from "../lib/alerts";
import { efficiencyByVessel, hasAlerts, statsByVessel, totals } from "../lib/fleetStats";
import { formatDate, formatDateTime, formatNumber } from "../lib/format";
import { tourStops } from "../lib/tour";

const RECENT_ALERTS = 6;

// The map library is large, so the map loads after the rest of the page.
const FleetMap = lazy(() => import("../components/FleetMap"));

function formatPercent(ratio: number): string {
  const pct = (ratio - 1) * 100;
  return `${pct >= 0 ? "+" : "−"}${formatNumber(Math.abs(pct), 1)} %`;
}

export function FleetPage() {
  useDocumentTitle("Fleet | Logn");
  const vesselsQuery = useVessels();
  const tripsQuery = useTrips();
  const metaQuery = useMeta();
  const maintenanceQuery = useMaintenance();
  // The map has its own loading state: the page does not wait for it.
  const fleetQuery = useFleetTracks();
  const weeklyQuery = useWeekly();
  const alertsQuery = useAlerts();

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

  const trendOf = (id: string) => maintenanceQuery.data.find((m) => m.vesselId === id);
  const limitRatio = 1 + meta.rules.efficiencyLimitPct / 100;

  return (
    <div className="space-y-10">
      <section aria-labelledby="fleet-title">
        <h1 id="fleet-title" className="text-3xl font-bold">
          Fleet overview
        </h1>
        <p className="mt-1 text-muted">
          {vessels.length} vessels · Faxaflói · {formatDate(meta.periodStart)} to{" "}
          {formatDate(new Date(Date.parse(meta.periodEnd) - 1).toISOString())}
        </p>

        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile
            label="Trips this month"
            value={formatNumber(sum.trips)}
            detail={`${formatNumber(sum.hours)} hours at sea`}
          />
          <StatTile
            label="Distance"
            value={`${formatNumber(sum.distanceNm)} nm`}
            detail="nautical miles sailed"
          />
          <StatTile
            label="Fuel per nm"
            value={`${formatNumber(sum.fuelL / sum.distanceNm, 1)} L`}
            detail={`${formatNumber(sum.fuelL)} L in all`}
          />
          <StatTile
            label="Alerts"
            value={formatNumber(sum.critical + sum.warning)}
            detail={`${sum.critical} critical · ${sum.warning} warning`}
          />
        </dl>
      </section>

      {alertsQuery.data && (
        <StartHere
          stops={tourStops(alertsQuery.data, maintenanceQuery.data, weeklyQuery.data, vessels)}
        />
      )}

      <section aria-labelledby="map-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="map-title" className="text-xl font-bold">
            Where the fleet sailed
          </h2>
          <p className="text-xs text-muted">
            Every trip in the month · dots are hits of {meta.rules.impactLimitG} g or more (red from{" "}
            {meta.rules.impactCriticalG} g) · select one to replay it
          </p>
        </div>
        <div className="mt-4">
          {fleetQuery.data ? (
            <Suspense fallback={<LoadingMessage text="Loading the map…" />}>
              <FleetMap fleet={fleetQuery.data} impactCriticalG={meta.rules.impactCriticalG} />
            </Suspense>
          ) : fleetQuery.isError ? (
            <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
              The map could not be loaded. Every alert is listed below.
            </p>
          ) : (
            <LoadingMessage text="Loading the map…" />
          )}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="vessels-title" className="min-w-0">
          <h2 id="vessels-title" className="text-xl font-bold">
            Vessels
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-surface text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Vessel
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Trips
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-right font-medium">
                    Hits ≥ {meta.rules.impactLimitG} g
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Usual fuel
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Efficiency trend
                  </th>
                </tr>
              </thead>
              <tbody>
                {perVessel.map((row) => {
                  const trend = trendOf(row.vessel.id);
                  const latest = trend?.daily[trend.daily.length - 1]?.ratio;
                  return (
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
                      <td className="px-4 py-3">
                        {trend?.alert ? (
                          <SeverityBadge severity={trend.alert.severity}>Check hull</SeverityBadge>
                        ) : (
                          <span className="text-ok-fg">OK</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{row.trips}</td>
                      <td
                        className={`px-4 py-3 text-right tabular-nums ${row.hardHits > 0 ? "text-danger-fg" : "text-muted"}`}
                      >
                        {row.hardHits}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatNumber(row.medianFuelPerNm, 1)} L/nm
                      </td>
                      <td className="px-4 py-3">
                        {trend && latest !== undefined ? (
                          <span className="flex items-center gap-2">
                            <Sparkline
                              values={trend.daily.map((d) => d.ratio)}
                              limit={limitRatio}
                              domain={[0.95, 1.15]}
                              strokeClass={trend.alert ? "stroke-danger-fg" : "stroke-series-speed"}
                              width={88}
                              height={24}
                              label={`${row.vessel.name}: fuel efficiency ${formatPercent(latest)} against the first week`}
                            />
                            <span className="whitespace-nowrap text-xs tabular-nums text-muted">
                              {formatPercent(latest)}
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted">Not enough trips</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="maintenance-title">
          <h2 id="maintenance-title" className="text-xl font-bold">
            Maintenance
          </h2>
          <p className="mt-1 text-sm text-muted">
            Fuel efficiency against each vessel&apos;s first week. A steady rise of{" "}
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
                <li key={m.vesselId} className="rounded-2xl border border-line bg-surface p-4">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      {vesselName(m.vesselId)}: check hull and propeller
                    </span>
                    {m.alert && <SeverityBadge severity={m.alert.severity} />}
                  </span>
                  <span className="mt-1 block text-sm tabular-nums text-muted">
                    Over the limit since {m.alert && formatDate(`${m.alert.since}T00:00:00Z`)}
                  </span>
                  <div className="mt-3">
                    <Sparkline
                      values={m.daily.map((d) => d.ratio)}
                      limit={limitRatio}
                      domain={[0.95, 1.15]}
                      strokeClass="stroke-danger-fg"
                      width={300}
                      height={56}
                      label={`${vesselName(m.vesselId)}: fuel efficiency by day, now ${formatPercent(m.daily[m.daily.length - 1]?.ratio ?? 1)} against the first week; the dashed line is the ${meta.rules.efficiencyLimitPct} % limit`}
                    />
                  </div>
                  <span className="mt-2 block text-sm text-fg">{m.alert?.message}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {weeklyQuery.data && (
        <WeeklySection
          weekly={weeklyQuery.data}
          vessels={vessels}
          impactLimitG={meta.rules.impactLimitG}
        />
      )}

      <section aria-labelledby="efficiency-title">
        <h2 id="efficiency-title" className="text-xl font-bold">
          Fuel use per trip
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Fuel burned on each trip against what the boat should need at the speeds it sailed,
          compared with the usual (median) for that vessel. Speed is taken out, so a dot far to the
          right points at the boat (a fouled hull, a damaged propeller), not at how fast it went.
          Select a dot to open the trip.
        </p>
        <div className="mt-4 rounded-2xl border border-line p-4">
          <EfficiencyChart
            rows={efficiencyByVessel(vessels, trips)}
            alertRatio={meta.rules.highFuelRatio}
          />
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
