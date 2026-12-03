import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { DataError, useMeta, useTrip, useVessels } from "../api/data";
import { SeverityBadge } from "../components/SeverityBadge";
import { StatTile } from "../components/StatTile";
import { PlaybackBar } from "../components/PlaybackBar";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { TimeSeriesChart, type Highlight } from "../components/TimeSeriesChart";
import { TripMap } from "../components/TripMap";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useReplay } from "../hooks/useReplay";
import { alertLabel, alertSeries, severityLabel, type AlertSeries } from "../lib/alerts";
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

const severityRank = { critical: 0, warning: 1 } as const;

/** The alert whose window contains `seconds`, staying up a minute after it ends. */
function activeAlert(alerts: TripAlert[], seconds: number): TripAlert | null {
  const LINGER_S = 60;
  const current = alerts.filter((a) => a.startS <= seconds && seconds <= a.endS + LINGER_S);
  current.sort(
    (a, b) => severityRank[a.severity] - severityRank[b.severity] || b.startS - a.startS,
  );
  return current[0] ?? null;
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
  const [params] = useSearchParams();
  const replay = useReplay(samples.t.length, intervalS);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(() => params.get("alert"));
  useDocumentTitle(`${vesselName}, ${formatDate(trip.departure)} | Logn`);

  // A link can open the replay at a given second (?t=) or alert (?alert=).
  const { seek } = replay;
  useEffect(() => {
    const fromLink =
      alerts.find((a) => a.id === params.get("alert"))?.startS ?? Number(params.get("t"));
    if (Number.isFinite(fromLink) && fromLink > 0) seek(fromLink / intervalS);
    // Only when the trip opens: later changes to the URL are not seeks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const windowed = useMemo(() => alerts.filter(isWindowed), [alerts]);
  const sorted = useMemo(
    () =>
      [...alerts].sort(
        (a, b) => severityRank[a.severity] - severityRank[b.severity] || a.startS - b.startS,
      ),
    [alerts],
  );
  // Pointing at a chart shows that moment; otherwise the replay's.
  const shown = hoverIndex ?? replay.index;
  const shownS = samples.t[shown] ?? 0;
  const current = activeAlert(windowed, shownS);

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
    hoverIndex: shown,
    onHover: setHoverIndex,
    height: 132,
    announce: !replay.playing,
  };

  function selectAlert(alert: TripAlert) {
    const selected = alert.id === selectedAlertId;
    setSelectedAlertId(selected ? null : alert.id);
    if (!selected) replay.seek(alert.startS / intervalS);
  }

  return (
    <div className="space-y-6">
      <div>
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link to="/trips" className="text-link underline underline-offset-2">
            Trips
          </Link>{" "}
          / {vesselName} / {formatDate(trip.departure)}
        </nav>
        <h1 className="mt-2 text-3xl font-bold">
          {vesselName}: {trip.routeName}
        </h1>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted">
            {formatTime(trip.departure)} to {formatTime(trip.arrival)} · {seaLabel[trip.seaState]} ·
            safe speed {formatNumber(trip.safeSpeedKn, 1)} kn
          </p>
          <Link
            to={`/helm/${trip.id}?t=${shownS}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-link hover:bg-surface-2"
          >
            Open the helm view
          </Link>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-3">
          <section aria-labelledby="map-title" className="relative">
            <h2 id="map-title" className="sr-only">
              Track and replay
            </h2>
            <TripMap
              samples={samples}
              alerts={windowed}
              intervalS={intervalS}
              selectedAlertId={selectedAlertId}
              index={shown}
              impactLimitG={impactLimitG}
            />
            <ImpactLegend limit={impactLimitG} behindCard={current !== null} />
            {current && (
              <div
                aria-live="polite"
                className={`absolute left-3 top-3 max-w-xs rounded-xl border bg-surface/95 p-3 text-sm shadow-card ${
                  current.severity === "critical" ? "border-danger-line" : "border-warn-line"
                }`}
              >
                <span className="flex items-center justify-between gap-3">
                  <SeverityBadge severity={current.severity}>
                    {`${severityLabel[current.severity]} · ${alertLabel[current.type]}`}
                  </SeverityBadge>
                  <span className="text-xs text-muted tabular-nums">
                    {formatClock(trip.departure, current.startS)}
                  </span>
                </span>
                <span className="mt-2 block text-fg">{current.message}</span>
              </div>
            )}
          </section>

          <PlaybackBar
            departure={trip.departure}
            t={samples.t}
            index={replay.index}
            playing={replay.playing}
            speed={replay.speed}
            alerts={windowed}
            onToggle={replay.toggle}
            onSeek={replay.seek}
            onSpeed={replay.setSpeed}
          />

          <section aria-labelledby="readings-title" className="space-y-3">
            <h2 id="readings-title" className="sr-only">
              Readings
            </h2>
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
                { value: trip.safeSpeedKn, label: `Safe ${trip.safeSpeedKn} kn`, tone: "guide" },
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
              title="Vertical impacts"
              unit="g"
              values={samples.impactG}
              strokeClass="stroke-series-impact"
              variant="bars"
              barClass="fill-series-impact/60"
              barOverClass="fill-critical"
              barLimit={impactLimitG}
              domain={[0, 5]}
              thresholds={[{ value: impactLimitG, label: `Limit ${impactLimitG} g` }]}
              highlights={highlightsFor("impact")}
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
            <p className="text-xs text-muted">
              One reading every {intervalS} seconds; impacts are the hardest hit in each reading.
              Shaded areas are alerts. Focus a chart and use the arrow keys to step through it.
            </p>
            <ReadingsTable detail={detail} intervalS={intervalS} />
          </section>
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="stats-title">
            <h2 id="stats-title" className="text-sm font-semibold text-muted">
              Trip stats
            </h2>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <StatTile label="Duration" value={formatDuration(trip.durationMin)} />
              <StatTile label="Distance" value={`${formatNumber(trip.distanceNm, 1)} nm`} />
              <StatTile
                label="Avg speed"
                value={`${formatNumber(trip.avgSpeedKn, 1)} kn`}
                detail={`top ${formatNumber(trip.maxSpeedKn, 1)} kn`}
              />
              <StatTile
                label="Fuel per nm"
                value={`${formatNumber(trip.fuelPerNm, 1)} L`}
                detail={`${formatNumber(trip.fuelL)} L in all`}
              />
            </dl>
          </section>

          <section aria-labelledby="alerts-title">
            <div className="flex items-baseline justify-between">
              <h2 id="alerts-title" className="text-xl font-bold">
                Alerts
              </h2>
              <span className="text-xs text-muted">Most severe first</span>
            </div>
            {alerts.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-ok-line bg-ok-bg p-4 text-sm text-ok-fg">
                No alerts on this trip: every reading stayed within the limits.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {sorted.map((alert) => {
                  const selected = alert.id === selectedAlertId;
                  const whole = !isWindowed(alert);
                  return (
                    <li key={alert.id}>
                      <button
                        type="button"
                        aria-pressed={whole ? undefined : selected}
                        disabled={whole}
                        onClick={() => selectAlert(alert)}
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
                            {selected ? "Showing on the map and charts" : "Jump to this moment"}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function ImpactLegend({ limit, behindCard }: { limit: number; behindCard: boolean }) {
  const items = [
    { label: `under ${limit - 1} g`, className: "bg-series-speed" },
    { label: `${limit - 1}–${limit} g`, className: "bg-warn-fg" },
    { label: `${limit} g and over`, className: "bg-critical" },
  ];
  return (
    // On narrow screens the alert card takes the top of the map, so the legend steps aside.
    <div
      className={`absolute right-3 top-3 rounded-lg border border-line bg-surface/95 px-3 py-2 text-xs text-muted ${
        behindCard ? "hidden md:block" : ""
      }`}
    >
      <span className="font-semibold text-fg">Track by impact</span>
      <ul className="mt-1 space-y-0.5">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-1 w-4 rounded ${item.className}`} />
            {item.label}
          </li>
        ))}
      </ul>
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
