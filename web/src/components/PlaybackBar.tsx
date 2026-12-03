import { REPLAY_SPEEDS, type ReplaySpeed } from "../hooks/useReplay";
import { formatClock } from "../lib/format";
import type { TripAlert } from "../types/data";

interface PlaybackBarProps {
  departure: string;
  t: number[];
  index: number;
  playing: boolean;
  speed: ReplaySpeed;
  alerts: TripAlert[];
  onToggle: () => void;
  onSeek: (index: number) => void;
  onSpeed: (speed: ReplaySpeed) => void;
}

/** Play, pause and scrub through a trip. Alerts are marked on the timeline. */
export function PlaybackBar({
  departure,
  t,
  index,
  playing,
  speed,
  alerts,
  onToggle,
  onSeek,
  onSpeed,
}: PlaybackBarProps) {
  const last = t.length - 1;
  const duration = t[last] ?? 0;
  const now = t[index] ?? 0;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2">
      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? "Pause the replay" : "Play the trip"}
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink hover:bg-line"
      >
        {playing ? (
          <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 fill-current">
            <rect x="2" y="1.5" width="3" height="9" />
            <rect x="7" y="1.5" width="3" height="9" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 fill-current">
            <path d="M3 1.5v9l7.5-4.5z" />
          </svg>
        )}
      </button>

      <span className="w-12 shrink-0 text-sm font-semibold text-ink tabular-nums">
        {formatClock(departure, now)}
      </span>

      <div className="relative min-w-40 flex-1">
        {/* Alert marks sit behind the slider and never catch the pointer. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-1/2 h-3 -translate-y-1/2"
        >
          {alerts.map((alert) => (
            <span
              key={alert.id}
              title={alert.message}
              className={`absolute top-0 h-3 w-0.5 rounded ${
                alert.severity === "critical" ? "bg-critical" : "bg-warn-fg"
              }`}
              style={{ left: `${duration > 0 ? (alert.startS / duration) * 100 : 0}%` }}
            />
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={index}
          onChange={(event) => onSeek(Number(event.target.value))}
          aria-label="Trip time"
          aria-valuetext={formatClock(departure, now)}
          className="relative w-full accent-accent"
        />
      </div>

      <span className="hidden shrink-0 text-xs text-muted tabular-nums sm:inline">
        {formatClock(departure, 0)}–{formatClock(departure, duration)}
      </span>

      <div role="group" aria-label="Replay speed" className="flex shrink-0 gap-1">
        {REPLAY_SPEEDS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === speed}
            onClick={() => onSpeed(option)}
            title={`${option} minute${option === 1 ? "" : "s"} of the trip per second`}
            className={`rounded-md px-2 py-1 text-xs font-semibold tabular-nums ${
              option === speed ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {option}×
          </button>
        ))}
      </div>
    </div>
  );
}
