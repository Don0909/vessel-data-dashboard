import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { DataError, useMeta, useTrip, useVessels } from "../api/data";
import { SeverityBadge } from "../components/SeverityBadge";
import { StatTile } from "../components/StatTile";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { TimeSeriesChart, type Highlight } from "../components/TimeSeriesChart";
import { TripMap } from "../components/TripMap";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { alertLabel, alertSeries, type AlertSeries } from "../lib/alerts";
import { formatClock, formatDate, formatDuration, formatNumber, formatTime } from "../lib/format";
import type { TripAlert, TripDetail } from "../types/data";
import { NotFoundPage } from "./NotFoundPage";

const seaLabel = { calm: "Calm sea", moderate: "Moderate sea", rough: "Rough sea" } as const;

/** Whole-trip alerts (high fuel use) have no window to point at on the map or charts. */
function isWindowed(alert: TripAlert): boolean {
  return alert.type !== "high_fuel_use";
}

export function TripDetailPage() {
  const { id = "" } = useParams();
  const tripQuery = useTrip(id);
  const vesselsQuery = useVessels();
  const metaQuery = useMeta();

  if (tripQuery.error instanceof DataError && tripQuery.error.status === 404) {
    return <NotFoundPage message="There is no trip with this id." />;
  }
  const failed = [tripQuery, vesselsQuery, metaQuery].find((q) => q.isError);
  if (failed) {
    return (
      <ErrorMessage
        error={failed.error}
        onRetry={() => {
          void tripQuery.refetch();
          void vesselsQuery.refetch();
          void metaQuery.refetch();
        }}
      />
    );
  }
  if (!tripQuery.data || !vesselsQuery.data || !metaQuery.data) {
    return <LoadingMessage text="Loading the trip…" />;
  }

  const vessel = vesselsQuery.data.find((v) => v.id === tripQuery.data.trip.vesselId);
  return (
    <TripView
      key={id}
      detail={tripQuery.data}
      vesselName={vessel?.name ?? tripQuery.data.trip.vesselId}
      maxSpeedKn={vessel?.maxSpeedKn ?? null}
      rollLimitDeg={metaQuery.data.rules.rollLimitDeg}
      impactLimitG={metaQuery.data.rules.impactLimitG}
      intervalS={metaQuery.data.sampleIntervalS}
    />
  );
}

interface TripViewProps {
  detail: TripDetail;
  vesselName: string;
  maxSpeedKn: number | null;
  rollLimitDeg: number;
  impactLimitG: number;
  intervalS: number;
}

function TripView({
  detail,
  vesselName,
  maxSpeedKn,
  rollLimitDeg,
  impactLimitG,
  intervalS,
}: TripViewProps) {
  const { trip, samples, alerts } = detail;
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  useDocumentTitle(`${vesselName}, ${formatDate(trip.departure)} | Vessel Data Dashboard`);

  const windowed = useMemo(() => alerts.filter(isWindowed), [alerts]);
  const highlightsFor = (series: AlertSeries): Highlight[] =>
    windowed
      .filter((a) => alertSeries[a.type] === series)
      .map((a) => ({
        id: a.id,
        startS: a.startS,
        endS: a.endS,
        severity: a.severity,
        selected: a.id === selectedAlertId,
      }));

  const chartProps = {
    departure: trip.departure,
    t: samples.t,
    intervalS,
    hoverIndex,
    onHover: setHoverIndex,
  };

  return (
    <div className="space-y-8">
      <div>
        <Link to="/trips" className="text-sm font-medium text-link hover:underline">
          ← All trips
        </Link>
        <h1 className="mt-2 text-3xl font-bold">
          {vesselName}: {trip.routeName}
        </h1>
        <p className="mt-1 text-muted">
          {formatDate(trip.departure)} · {formatTime(trip.departure)} to {formatTime(trip.arrival)}{" "}
          · {seaLabel[trip.seaState]}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Duration" value={formatDuration(trip.durationMin)} />
        <StatTile label="Distance" value={`${formatNumber(trip.distanceNm, 1)} nm`} />
        <StatTile
          label="Speed"
          value={`${formatNumber(trip.avgSpeedKn, 1)} kn`}
          detail={`average · top ${formatNumber(trip.maxSpeedKn, 1)} kn`}
        />
        <StatTile
          label="Fuel"
          value={`${formatNumber(trip.fuelL)} L`}
          detail={`${formatNumber(trip.fuelPerNm, 1)} L per nm`}
        />
      </dl>

      <div className="grid gap-6 lg:grid-cols-5">
        <section aria-labelledby="map-title" className="lg:col-span-3">
          <h2 id="map-title" className="sr-only">
            Track
          </h2>
          <TripMap
            samples={samples}
            alerts={windowed}
            intervalS={intervalS}
            selectedAlertId={selectedAlertId}
            hoverIndex={hoverIndex}
          />
          <p className="mt-2 text-xs text-muted">
            Point at a chart to see where the boat was. Alert sections are drawn in red (critical)
            or orange (warning).
          </p>
        </section>

        <section aria-labelledby="alerts-title" className="lg:col-span-2">
          <h2 id="alerts-title" className="text-xl font-bold">
            Alerts
          </h2>
          {alerts.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-ok-line bg-ok-bg p-4 text-sm text-ok-fg">
              No alerts on this trip: every reading stayed within the limits.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {alerts.map((alert) => {
                const selected = alert.id === selectedAlertId;
                const whole = !isWindowed(alert);
                return (
                  <li key={alert.id}>
                    <button
                      type="button"
                      aria-pressed={whole ? undefined : selected}
                      disabled={whole}
                      onClick={() => setSelectedAlertId(selected ? null : alert.id)}
                      className={`w-full rounded-2xl border p-4 text-left ${
                        selected ? "border-ink bg-surface-2" : "border-line hover:bg-surface"
                      } disabled:cursor-default disabled:hover:bg-transparent`}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-ink">{alertLabel[alert.type]}</span>
                        <SeverityBadge severity={alert.severity} />
                      </span>
                      <span className="mt-1 block text-sm tabular-nums text-muted">
                        {whole
                          ? "Whole trip"
                          : `${formatClock(trip.departure, alert.startS)} to ${formatClock(trip.departure, alert.endS)}`}
                      </span>
                      <span className="mt-2 block text-sm text-fg">{alert.message}</span>
                      {!whole && (
                        <span className="mt-2 block text-xs font-medium text-link">
                          {selected ? "Showing on the map and chart" : "Show on the map and chart"}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="readings-title" className="space-y-4">
        <h2 id="readings-title" className="text-xl font-bold">
          Readings
        </h2>
        <p className="text-sm text-muted">
          One reading every {intervalS} seconds. Shaded areas are alerts. Focus a chart and use the
          arrow keys to step through the readings.
        </p>
        <TimeSeriesChart
          {...chartProps}
          title="Speed"
          unit="kn"
          values={samples.speedKn}
          strokeClass="stroke-series-speed"
          thresholds={[
            ...(maxSpeedKn !== null
              ? [{ value: maxSpeedKn, label: `Limit ${maxSpeedKn} kn` }]
              : []),
            { value: trip.safeSpeedKn, label: `Safe ${trip.safeSpeedKn} kn` },
          ]}
          highlights={highlightsFor("speed")}
        />
        <TimeSeriesChart
          {...chartProps}
          title="Fuel burn"
          unit="L/h"
          decimals={0}
          values={samples.fuelLph}
          strokeClass="stroke-series-fuel"
          highlights={highlightsFor("fuel")}
        />
        <TimeSeriesChart
          {...chartProps}
          title="Roll"
          unit="°"
          values={samples.rollDeg}
          strokeClass="stroke-series-roll"
          domain={[-30, 30]}
          thresholds={[
            { value: rollLimitDeg, label: `±${rollLimitDeg}°` },
            { value: -rollLimitDeg, label: "" },
          ]}
          highlights={highlightsFor("roll")}
        />
        <TimeSeriesChart
          {...chartProps}
          title="Impacts"
          unit="g"
          values={samples.impactG}
          strokeClass="stroke-series-impact"
          domain={[0, 5]}
          thresholds={[{ value: impactLimitG, label: `Limit ${impactLimitG} g` }]}
          highlights={highlightsFor("impact")}
        />
        <ReadingsTable detail={detail} intervalS={intervalS} />
      </section>
    </div>
  );
}

const TABLE_EVERY_S = 300;

function ReadingsTable({ detail, intervalS }: { detail: TripDetail; intervalS: number }) {
  const { trip, samples } = detail;
  const step = Math.max(1, Math.round(TABLE_EVERY_S / intervalS));
  const rows = samples.t
    .map((_, i) => i)
    .filter((i) => i % step === 0 || i === samples.t.length - 1);

  return (
    <details className="rounded-2xl border border-line">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-link">
        Show the readings as a table (every {TABLE_EVERY_S / 60} minutes)
      </summary>
      <div className="max-h-96 overflow-auto border-t border-line">
        <table className="w-full text-right text-sm tabular-nums">
          <thead className="sticky top-0 bg-surface text-muted">
            <tr>
              <th scope="col" className="px-4 py-2 text-left font-medium">
                Time
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Speed (kn)
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Fuel (L/h)
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Engine (rpm)
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Roll (°)
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Pitch (°)
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Impact (g)
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i} className="border-t border-line">
                <th scope="row" className="px-4 py-1.5 text-left font-normal">
                  {formatClock(trip.departure, samples.t[i])}
                </th>
                <td className="px-4 py-1.5">{formatNumber(samples.speedKn[i], 1)}</td>
                <td className="px-4 py-1.5">{formatNumber(samples.fuelLph[i])}</td>
                <td className="px-4 py-1.5">{formatNumber(samples.rpm[i])}</td>
                <td className="px-4 py-1.5">{formatNumber(samples.rollDeg[i], 1)}</td>
                <td className="px-4 py-1.5">{formatNumber(samples.pitchDeg[i], 1)}</td>
                <td className="px-4 py-1.5">{formatNumber(samples.impactG[i], 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
