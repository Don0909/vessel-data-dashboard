import { useQueries } from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { tripQuery, useAlerts, useMeta, useTrips, useVessels } from "../api/data";
import type { BoatState, LiveBoat } from "../components/LiveMap";
import type { Bounds } from "../components/map/geometry";
import { SeverityBadge } from "../components/SeverityBadge";
import { ErrorMessage, LoadingMessage } from "../components/StatusMessage";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useLiveClock } from "../hooks/useLiveClock";
import { alertLabel } from "../lib/alerts";
import { formatDate, formatNumber, formatTime } from "../lib/format";
import { recentPeak } from "../lib/helm";
import {
  CLOCK_RATES,
  isAtSea,
  liveEvents,
  nextDeparture,
  positionAt,
  sailedSoFar,
} from "../lib/live";
import type { DatasetMeta, FleetAlert, TripSummary, Vessel } from "../types/data";

// The map library is large, so the map loads after the rest of the page.
const LiveMap = lazy(() => import("../components/LiveMap"));

/** Every route of the fleet fits in this box: Faxaflói bay and the waters off Reykjanes. */
const BAY: Bounds = [
  [-22.95, 63.99],
  [-21.82, 64.39],
];
const EVENT_WINDOW_MS = 60 * 60_000;
const SAFE_SPEED_SLACK_KN = 1; // the same slack as the weekly numbers
const SKIP_LEAD_MS = 20_000; // land just before the departure, to see the boat leave
// Which trips are out is worked out every 5 simulated seconds, a step ahead, so a boat's
// readings are already loaded when it leaves.
const SLOT_MS = 5_000;

export function LivePage() {
  useDocumentTitle("Live | Logn");
  const tripsQuery = useTrips();
  const vesselsQuery = useVessels();
  const metaQuery = useMeta();
  const alertsQuery = useAlerts();

  const failed = [tripsQuery, vesselsQuery, metaQuery, alertsQuery].find((q) => q.isError);
  if (failed) {
    return (
      <ErrorMessage
        error={failed.error}
        onRetry={() => {
          void tripsQuery.refetch();
          void vesselsQuery.refetch();
          void metaQuery.refetch();
          void alertsQuery.refetch();
        }}
      />
    );
  }
  if (!tripsQuery.data || !vesselsQuery.data || !metaQuery.data || !alertsQuery.data) {
    return <LoadingMessage text="Loading the live fleet…" />;
  }
  return (
    <Live
      trips={tripsQuery.data}
      vessels={vesselsQuery.data}
      meta={metaQuery.data}
      alerts={alertsQuery.data}
    />
  );
}

interface LiveProps {
  trips: TripSummary[];
  vessels: Vessel[];
  meta: DatasetMeta;
  alerts: FleetAlert[];
}

const stateText: Record<BoatState, string> = {
  ok: "Within limits",
  fast: "Above the safe speed",
  hit: "Hard hit",
};

const stateClass: Record<BoatState, string> = {
  ok: "text-ok-fg",
  fast: "text-warn-fg",
  hit: "text-danger-fg",
};

function Live({ trips, vessels, meta, alerts }: LiveProps) {
  const clock = useLiveClock(meta.periodStart, meta.periodEnd);
  const now = clock.now;
  const nowIso = new Date(now).toISOString();
  const name = (id: string) => vessels.find((v) => v.id === id)?.name ?? id;
  const intervalS = meta.sampleIntervalS;

  const slot = Math.floor(now / SLOT_MS);
  const atSea = useMemo(
    () => trips.filter((t) => isAtSea(t, slot * SLOT_MS) || isAtSea(t, (slot + 1) * SLOT_MS)),
    [trips, slot],
  );
  const details = useQueries({ queries: atSea.map((t) => tripQuery(t.id)) });

  // The selected boat lives in the address, so a view of one boat can be shared or reloaded.
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("boat");
  const select = useCallback(
    (tripId: string | null) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (tripId === null || tripId === current.get("boat")) next.delete("boat");
          else next.set("boat", tripId);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  useEffect(() => {
    if (!selectedId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, select]);

  const boats: (LiveBoat & { trip: TripSummary; speedKn: number; hardestG: number })[] = [];
  atSea.forEach((trip, k) => {
    const detail = details[k]?.data;
    if (!detail || !isAtSea(trip, now)) return;
    const pos = positionAt(detail.samples, (now - Date.parse(trip.departure)) / 1000, intervalS);
    const sailed = sailedSoFar(detail.samples, pos);
    const state: BoatState =
      recentPeak(detail.samples.impactG, pos.index) >= meta.rules.impactLimitG
        ? "hit"
        : pos.speedKn > trip.safeSpeedKn + SAFE_SPEED_SLACK_KN
          ? "fast"
          : "ok";
    boats.push({
      tripId: trip.id,
      vesselName: name(trip.vesselId),
      lon: pos.lon,
      lat: pos.lat,
      headingDeg: pos.headingDeg,
      state,
      sailed: sailed.coords,
      impactG: sailed.impactG,
      trip,
      speedKn: pos.speedKn,
      hardestG: Math.max(0, ...sailed.impactG),
    });
  });

  // A boat that has come back into port is no longer selected.
  const selected = boats.find((b) => b.tripId === selectedId) ?? null;
  const events = liveEvents(alerts, now, EVENT_WINDOW_MS);
  const next = nextDeparture(trips, now);
  const upcoming = trips
    .filter((t) => Date.parse(t.departure) > now)
    .sort((a, b) => a.departure.localeCompare(b.departure))
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <section aria-labelledby="live-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 id="live-title" className="flex items-center gap-3 text-3xl font-bold">
              Live
              <span className="flex items-center gap-1.5 rounded-full border border-warn-line bg-warn-bg px-2.5 py-0.5 text-xs font-semibold text-warn-fg">
                <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-current" />
                Simulated
              </span>
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Logn has no real boats, so this page plays {formatDate(nowIso)} as if it were today,
              on today&apos;s clock. Readings arrive every {intervalS} seconds and alerts show up
              the moment they happen.
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-4xl font-semibold text-ink tabular-nums" aria-label="Simulated time">
              {new Date(now).toISOString().slice(11, 19)}
            </p>
            <div role="group" aria-label="Clock speed" className="mt-2 flex gap-1 sm:justify-end">
              {CLOCK_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  aria-pressed={clock.rate === rate}
                  onClick={() => clock.setRate(rate)}
                  className={`rounded-lg px-2.5 py-1 text-sm font-medium tabular-nums ${
                    clock.rate === rate
                      ? "bg-accent text-accent-fg"
                      : "border border-line text-muted hover:text-ink"
                  }`}
                >
                  {rate}×
                </button>
              ))}
              <button
                type="button"
                onClick={clock.reset}
                className="rounded-lg border border-line px-2.5 py-1 text-sm font-medium text-muted hover:text-ink"
              >
                Now
              </button>
            </div>
          </div>
        </div>
      </section>

      {atSea.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-6 text-center">
          <p className="font-semibold text-ink">The whole fleet is in port.</p>
          {next && (
            <>
              <p className="mt-1 text-sm text-muted">
                Next out: {name(next.vesselId)} at {formatTime(next.departure)} on{" "}
                {formatDate(next.departure)}: {next.routeName}.
              </p>
              <button
                type="button"
                onClick={() => clock.jumpTo(Date.parse(next.departure) - SKIP_LEAD_MS)}
                className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-fg hover:bg-accent-hover"
              >
                Skip to {name(next.vesselId)}&apos;s departure
              </button>
            </>
          )}
        </div>
      )}

      <div className="relative">
        <Suspense fallback={<LoadingMessage text="Loading the map…" />}>
          <LiveMap
            boats={boats}
            bounds={BAY}
            impactLimitG={meta.rules.impactLimitG}
            selectedId={selected?.tripId ?? null}
            onSelect={select}
          />
        </Suspense>
        {selected && (
          <section
            aria-labelledby="selected-title"
            className="absolute top-3 left-3 w-72 max-w-[calc(100%-1.5rem)] rounded-xl border border-line bg-surface/95 p-3 shadow-card"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="selected-title" className="font-semibold text-ink">
                  {selected.vesselName}
                </h2>
                <p className="text-xs text-muted">{selected.trip.routeName}</p>
              </div>
              <button
                type="button"
                onClick={() => select(null)}
                aria-label="Clear the selection"
                className="rounded-md px-1.5 text-lg leading-none text-muted hover:text-ink"
              >
                ×
              </button>
            </div>
            <p className={`mt-2 text-xs font-semibold ${stateClass[selected.state]}`}>
              {stateText[selected.state]}
            </p>
            <p className="mt-1 text-sm tabular-nums">
              {formatNumber(selected.speedKn, 1)} kn{" "}
              <span className="text-muted">
                · safe {formatNumber(selected.trip.safeSpeedKn, 1)} kn
              </span>
            </p>
            <p className="text-xs text-muted tabular-nums">
              Hardest hit so far {formatNumber(selected.hardestG, 1)} g · arrives{" "}
              {formatTime(selected.trip.arrival)}
            </p>
            <Link
              to={`/helm/${selected.tripId}?live=1`}
              className="mt-3 inline-block rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-fg hover:bg-accent-hover"
            >
              Open the helm view
            </Link>
          </section>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <section aria-labelledby="at-sea-title">
          <h2 id="at-sea-title" className="text-lg font-bold">
            At sea now <span className="font-normal text-muted">({boats.length})</span>
          </h2>
          {boats.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No boats out.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {boats.map((b) => (
                <li key={b.tripId} className="rounded-xl border border-line bg-surface p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <Link
                      to={`/helm/${b.tripId}?live=1`}
                      className="font-semibold text-link hover:underline"
                    >
                      {b.vesselName}
                    </Link>
                    <span className={`text-xs font-semibold ${stateClass[b.state]}`}>
                      {stateText[b.state]}
                    </span>
                  </div>
                  <p className="text-xs text-muted">{b.trip.routeName}</p>
                  <p className="mt-1 text-sm tabular-nums">
                    {formatNumber(b.speedKn, 1)} kn{" "}
                    <span className="text-muted">
                      · safe {formatNumber(b.trip.safeSpeedKn, 1)} kn · arrives{" "}
                      {formatTime(b.trip.arrival)}
                    </span>
                  </p>
                  <button
                    type="button"
                    aria-pressed={b.tripId === selected?.tripId}
                    onClick={() => select(b.tripId)}
                    className="mt-2 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-muted hover:text-ink aria-pressed:border-accent aria-pressed:text-ink"
                  >
                    {b.tripId === selected?.tripId ? "Shown on the map" : "Show on the map"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="events-title">
          <h2 id="events-title" className="text-lg font-bold">
            Alerts in the last hour
          </h2>
          <div role="log" aria-live="polite" aria-labelledby="events-title">
            <ul className="mt-2 space-y-2">
              {events.length === 0 && <li className="text-sm text-muted">Nothing so far.</li>}
              {events.map((e) => (
                <li key={e.id} className="rounded-xl border border-line bg-surface p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      {formatTime(e.start)} · {name(e.vesselId)}
                    </span>
                    <SeverityBadge severity={e.severity}>{alertLabel[e.type]}</SeverityBadge>
                  </div>
                  <p className="mt-1 text-fg">{e.message}</p>
                  <Link
                    to={`/trips/${e.tripId}?alert=${e.id}`}
                    className="mt-1 inline-block text-xs font-medium text-link hover:underline"
                  >
                    Replay
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {upcoming.length > 0 && (
          <section aria-labelledby="next-title">
            <h2 id="next-title" className="text-lg font-bold">
              Next departures
            </h2>
            <ul className="mt-2 space-y-1 text-sm">
              {upcoming.map((t) => (
                <li key={t.id} className="flex justify-between gap-2">
                  <span>
                    <span className="font-medium text-ink">{name(t.vesselId)}</span>{" "}
                    <span className="text-muted">· {t.routeName}</span>
                  </span>
                  <span className="tabular-nums text-muted">{formatTime(t.departure)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
