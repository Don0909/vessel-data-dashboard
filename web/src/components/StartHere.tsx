import { useState } from "react";
import { Link } from "react-router";
import type { TourStop } from "../lib/tour";

const STORAGE_KEY = "logn:tour-hidden";

function readHidden(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false; // storage can be blocked; then the tour simply shows
  }
}

/** A short guided first look at the demo, for someone with a minute to spare. */
export function StartHere({ stops }: { stops: TourStop[] }) {
  const [hidden, setHidden] = useState(readHidden);
  if (stops.length === 0) return null;

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => {
          setHidden(false);
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch {
            // nothing to undo
          }
        }}
        className="text-sm font-medium text-link hover:underline"
      >
        Show the one-minute tour
      </button>
    );
  }

  return (
    <section
      aria-labelledby="tour-title"
      className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="tour-title" className="text-lg font-bold text-ink">
            Start here: the demo in one minute
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {stops.length} stops, each one a real moment in this month&apos;s data.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setHidden(true);
            try {
              localStorage.setItem(STORAGE_KEY, "1");
            } catch {
              // the tour comes back next time; that is fine
            }
          }}
          className="shrink-0 rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-ink"
        >
          Hide
        </button>
      </div>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {stops.map((stop, i) => {
          const body = (
            <>
              <span className="flex items-center gap-2 font-semibold text-ink">
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-fg"
                >
                  {i + 1}
                </span>
                {stop.title}
              </span>
              <span className="mt-1 block text-sm text-fg">{stop.detail}</span>
            </>
          );
          const className =
            "block h-full rounded-xl border border-line bg-canvas p-3 hover:border-accent focus-visible:border-accent";
          return (
            <li key={stop.title}>
              {stop.to.startsWith("#") ? (
                <a href={stop.to} className={className}>
                  {body}
                </a>
              ) : (
                <Link to={stop.to} className={className}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
