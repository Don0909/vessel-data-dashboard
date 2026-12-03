import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router";
import { DataError, useMeta, useTrip, useTrips, useVessels } from "../api/data";
import { projectFlat, trackCoords } from "../components/map/geometry";
import { PlaybackBar } from "../components/PlaybackBar";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useLiveClock } from "../hooks/useLiveClock";
import { useReplay } from "../hooks/useReplay";
import { formatClock, formatDate, formatNumber, formatTime } from "../lib/format";
import { cardinal, helmMessage, recentPeak, type HelmTone } from "../lib/helm";
import type { TripDetail } from "../types/data";
import { NotFoundPage } from "./NotFoundPage";

/** /helm with no trip: open the latest trip with a critical impact, a good first look. */
export function HelmIndex() {
  const tripsQuery = useTrips();
  if (tripsQuery.isError) {
    return <ErrorMessage error={tripsQuery.error} onRetry={() => void tripsQuery.refetch()} />;
  }
  if (!tripsQuery.data) return <LoadingMessage text="Loading…" />;
  const featured =
    tripsQuery.data.find((t) =>
      t.alerts.some((a) => a.type === "impact" && a.severity === "critical"),
    ) ?? tripsQuery.data[0];
  return featured ? <Navigate to={`/helm/${featured.id}`} replace /> : <NotFoundPage />;
}

export function HelmPage() {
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
    return <LoadingMessage text="Loading the helm view…" />;
  }
  const vessel = vesselsQuery.data.find((v) => v.id === tripQuery.data.trip.vesselId);
  return (
    <Helm
      key={id}
      detail={tripQuery.data}
      vesselName={vessel?.name ?? tripQuery.data.trip.vesselId}
      maxSpeedKn={vessel?.maxSpeedKn ?? 30}
      impactLimitG={metaQuery.data.rules.impactLimitG}
      intervalS={metaQuery.data.sampleIntervalS}
      periodStart={metaQuery.data.periodStart}
      periodEnd={metaQuery.data.periodEnd}
    />
  );
}

const toneStyle: Record<HelmTone, string> = {
  critical: "border-danger-line bg-danger-bg text-danger-fg",
  warning: "border-warn-line bg-warn-bg text-warn-fg",
  advice: "border-warn-line bg-warn-bg text-warn-fg",
  ok: "border-ok-line bg-ok-bg text-ok-fg",
};

interface HelmProps {
  detail: TripDetail;
  vesselName: string;
  maxSpeedKn: number;
  impactLimitG: number;
  intervalS: number;
  periodStart: string;
  periodEnd: string;
}

function Helm({
  detail,
  vesselName,
  maxSpeedKn,
  impactLimitG,
  intervalS,
  periodStart,
  periodEnd,
}: HelmProps) {
  const { trip, samples, alerts } = detail;
  const [day, setDay] = useState(false);
  const replay = useReplay(samples.t.length, intervalS);
  const [params] = useSearchParams();
  // ?live=1 follows the live page's simulated clock instead of a replay.
  const live = params.get("live") === "1";
  const clock = useLiveClock(periodStart, periodEnd, live);
  useDocumentTitle(`Helm: ${vesselName} | Logn`);

  // Opens at ?t= seconds if given, then runs like a live screen would, unless the
  // user asked for less motion.
  const { seek, toggle } = replay;
  useEffect(() => {
    if (live) return;
    const at = Number(params.get("t"));
    if (Number.isFinite(at) && at > 0) seek(at / intervalS);
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) toggle();
    // Once, when the helm opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const last = samples.t.length - 1;
  const liveS = (clock.now - Date.parse(trip.departure)) / 1000;
  const i = live ? Math.max(0, Math.min(last, Math.floor(liveS / intervalS))) : replay.index;
  const speed = samples.speedKn[i] ?? 0;
  const heading = samples.headingDeg[i] ?? 0;
  const hit = recentPeak(samples.impactG, i);
  const message = helmMessage(alerts, samples.t[i] ?? 0, speed, trip.safeSpeedKn);
  const scaleMax = Math.ceil((maxSpeedKn + 5) / 5) * 5;
  const pct = (v: number, max: number) => `${Math.min(100, (v / max) * 100)}%`;
  const overSafe = speed > trip.safeSpeedKn + 0.5;

  return (
    <div className={`${day ? "helm-day" : ""} min-h-screen bg-canvas text-fg`}>
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-4 p-4 md:p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-bold text-ink">
              {vesselName} <span className="font-normal text-muted">· Helm view</span>
            </p>
            <p className="text-xs text-muted">
              {live
                ? `Live · simulated, ${formatDate(trip.departure)}`
                : `Replay of ${formatDate(trip.departure)}, played as if live · simulated data`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-semibold text-ink tabular-nums">
              {formatClock(trip.departure, samples.t[i] ?? 0)}
            </span>
            <button
              type="button"
              onClick={() => setDay(!day)}
              aria-pressed={day}
              className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-surface-2"
            >
              {day ? "Night mode" : "Day mode"}
            </button>
            <Link
              to={live ? "/live" : `/trips/${trip.id}?t=${samples.t[i] ?? 0}`}
              className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-link hover:bg-surface-2"
            >
              Exit
            </Link>
          </div>
        </header>

        {/* One message at a time, as large as the screen allows. */}
        <div
          role="status"
          className={`flex items-center gap-3 rounded-2xl border-2 px-5 py-4 text-xl font-semibold md:text-2xl ${toneStyle[message.tone]}`}
        >
          <span aria-hidden="true" className="size-3 shrink-0 rounded-full bg-current" />
          {message.text}
        </div>

        <section
          aria-label="Speed over ground"
          className="rounded-2xl border border-line bg-surface p-5 md:p-8"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">
              Speed over ground
            </h2>
            <p className="text-sm text-muted">
              Safe speed for these seas:{" "}
              <span className="font-semibold text-ink">{formatNumber(trip.safeSpeedKn, 1)} kn</span>
            </p>
          </div>
          <p
            className={`mt-2 text-7xl font-bold tabular-nums md:text-9xl ${overSafe ? "text-warn-fg" : "text-ink"}`}
          >
            {formatNumber(speed, 1)}
            <span className="ml-3 text-2xl font-semibold text-muted md:text-4xl">kn</span>
          </p>
          <div className="relative mt-6 h-6 rounded-full bg-surface-2">
            <div
              className="absolute inset-y-0 left-0 rounded-l-full bg-ok-bg"
              style={{ width: pct(trip.safeSpeedKn, scaleMax) }}
              aria-hidden="true"
            />
            <div
              className={`absolute inset-y-1 left-1 rounded-full ${overSafe ? "bg-warn-fg" : "bg-series-speed"}`}
              style={{ width: `calc(${pct(speed, scaleMax)} - 0.5rem)` }}
              aria-hidden="true"
            />
            <div
              className="absolute -inset-y-1 w-1 rounded bg-critical"
              style={{ left: pct(maxSpeedKn, scaleMax) }}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted tabular-nums">
            <span>0 kn</span>
            <span>safe up to {formatNumber(trip.safeSpeedKn, 1)}</span>
            <span className="text-danger-fg">limit {maxSpeedKn} kn</span>
            <span>{scaleMax} kn</span>
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          <section
            aria-label="Last impact"
            className="rounded-2xl border border-line bg-surface p-5"
          >
            <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">
              Last impact
            </h2>
            <p
              className={`mt-2 text-5xl font-bold tabular-nums ${hit >= impactLimitG ? "text-danger-fg" : "text-ink"}`}
            >
              {formatNumber(hit, 1)}
              <span className="ml-2 text-xl font-semibold text-muted">g</span>
            </p>
            <div className="relative mt-4 h-3 rounded-full bg-surface-2">
              <div
                className={`absolute inset-y-0 left-0 rounded-full ${hit >= impactLimitG ? "bg-critical" : "bg-series-impact"}`}
                style={{ width: pct(hit, 5) }}
                aria-hidden="true"
              />
              <div
                className="absolute -inset-y-1 w-1 rounded bg-critical"
                style={{ left: pct(impactLimitG, 5) }}
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              Hardest hit in the last 2 minutes · limit {impactLimitG} g
            </p>
          </section>

          <section aria-label="Heading" className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">Heading</h2>
            <p className="mt-2 text-5xl font-bold text-ink tabular-nums">
              {String(heading).padStart(3, "0")}°
              <span className="ml-2 text-xl font-semibold text-muted">{cardinal(heading)}</span>
            </p>
            <p className="mt-4 text-xs text-muted">Course over ground</p>
          </section>

          <section aria-label="Position" className="rounded-2xl border border-line bg-surface p-3">
            <MiniMap detail={detail} index={i} />
          </section>
        </div>

        <div className="mt-auto">
          {live ? (
            <LiveBar
              departure={trip.departure}
              arrival={trip.arrival}
              seconds={liveS}
              duration={samples.t[last] ?? 0}
              rate={clock.rate}
            />
          ) : (
            <PlaybackBar
              departure={trip.departure}
              t={samples.t}
              index={replay.index}
              playing={replay.playing}
              speed={replay.speed}
              alerts={alerts.filter((a) => a.type !== "high_fuel_use")}
              onToggle={replay.toggle}
              onSeek={replay.seek}
              onSpeed={replay.setSpeed}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface LiveBarProps {
  departure: string;
  arrival: string;
  seconds: number;
  duration: number;
  rate: number;
}

/** In live mode there is nothing to scrub: the bar says where the trip stands. */
function LiveBar({ departure, arrival, seconds, duration, rate }: LiveBarProps) {
  const pct = Math.max(0, Math.min(100, (seconds / Math.max(1, duration)) * 100));
  const text =
    seconds < 0
      ? `Leaves at ${formatTime(departure)}`
      : seconds >= duration
        ? `Arrived at ${formatTime(arrival)}`
        : `Live · arrives at ${formatTime(arrival)}`;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
      <span className="flex items-center gap-2 text-sm font-semibold text-warn-fg">
        <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-current" />
        {text}
      </span>
      <div className="h-1.5 min-w-32 flex-1 rounded-full bg-surface-2" aria-hidden="true">
        <div className="h-full rounded-full bg-series-speed" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-muted tabular-nums">clock {rate}×</span>
      <Link to="/live" className="text-sm font-medium text-link hover:underline">
        Live fleet
      </Link>
    </div>
  );
}

const MINI_W = 300;
const MINI_H = 150;

function MiniMap({ detail, index }: { detail: TripDetail; index: number }) {
  const coords = useMemo(() => trackCoords(detail.samples), [detail.samples]);
  const project = useMemo(() => projectFlat(coords, MINI_W, MINI_H, 12), [coords]);
  const d = coords
    .map(
      (p, k) =>
        `${k === 0 ? "M" : "L"}${project(p)
          .map((v) => v.toFixed(1))
          .join(",")}`,
    )
    .join("");
  const [x, y] = project(coords[Math.min(index, coords.length - 1)]);
  const heading = detail.samples.headingDeg[index] ?? 0;
  return (
    <svg
      viewBox={`0 0 ${MINI_W} ${MINI_H}`}
      role="img"
      aria-label="Track of the trip with the boat's position, north up"
      className="h-full w-full"
    >
      <path d={d} className="fill-none stroke-field-line" strokeWidth={2} />
      <g transform={`translate(${x} ${y}) rotate(${heading})`}>
        <path d="M0 -9 6 7 0 4 -6 7Z" className="fill-ink stroke-canvas" strokeWidth={1.5} />
      </g>
    </svg>
  );
}
