import { Link } from "react-router";
import { formatDayRange, formatNumber } from "../lib/format";
import type { Vessel, WeekNumbers, Weekly } from "../types/data";

interface WeeklySectionProps {
  weekly: Weekly;
  vessels: Vessel[];
  impactLimitG: number;
}

function OverSafe({ value, max }: { value: number | null; max: number }) {
  if (value === null) return <span className="text-muted">No trips</span>;
  const high = value >= 5;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-grid">
        <span
          className={`block h-full rounded-full ${high ? "bg-warn-fg" : "bg-series-speed"}`}
          style={{ width: `${max > 0 ? Math.max(value > 0 ? 6 : 0, (value / max) * 100) : 0}%` }}
        />
      </span>
      <span className={`tabular-nums ${high ? "font-semibold text-warn-fg" : ""}`}>
        {formatNumber(value, 1)} %
      </span>
    </span>
  );
}

function Cell({ week, max }: { week: WeekNumbers; max: number }) {
  return (
    <td className="px-3 py-2.5 align-top">
      <OverSafe value={week.overSafePct} max={max} />
      <span
        className={`mt-0.5 block text-xs tabular-nums ${week.hardHits > 0 ? "text-danger-fg" : "text-muted"}`}
      >
        {week.hardHits === 1 ? "1 hard hit" : `${week.hardHits} hard hits`}
      </span>
    </td>
  );
}

/**
 * Week by week, for each vessel: how much of the time under way it sailed above the
 * safe speed, and how many hard hits it took. The point is to see whether things get
 * better, which single alerts cannot show.
 */
export function WeeklySection({ weekly, vessels, impactLimitG }: WeeklySectionProps) {
  const name = (id: string) => vessels.find((v) => v.id === id)?.name ?? id;
  const max = Math.max(0, ...weekly.vessels.flatMap((v) => v.weeks.map((w) => w.overSafePct ?? 0)));

  return (
    <section aria-labelledby="weekly-title">
      <h2 id="weekly-title" className="text-xl font-bold">
        Week by week
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">
        Alerts tell you what went wrong on one trip. This shows whether it is getting better: the
        share of time under way more than 1 kn above the safe speed for the day&apos;s seas, and the
        hits of {impactLimitG} g or more.
      </p>

      {weekly.findings.map((f) => (
        <div
          key={f.vesselId}
          className="mt-4 rounded-2xl border border-ok-line bg-ok-bg p-4 text-sm"
          data-testid="weekly-finding"
        >
          <p className="font-semibold text-ok-fg">{name(f.vesselId)} is sailing more safely</p>
          <p className="mt-1 text-fg">{f.message}</p>
          <p className="mt-2 text-xs text-muted">
            The numbers show what changed, not why: worth asking the skipper what they do
            differently, and sharing it with the rest of the crew.{" "}
            <Link to={`/trips?vessel=${f.vesselId}`} className="font-medium text-link underline">
              See {name(f.vesselId)}&apos;s trips
            </Link>
          </p>
        </div>
      ))}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">
            Time above the safe speed and hard hits, by vessel and week
          </caption>
          <thead className="bg-surface text-muted">
            <tr>
              <th scope="col" className="px-3 py-3 font-medium">
                Vessel
              </th>
              {weekly.weeks.map((w) => (
                <th key={w.number} scope="col" className="px-3 py-3 font-medium">
                  <span className="block text-ink">Week {w.number}</span>
                  <span className="block text-xs font-normal">
                    {formatDayRange(w.start, w.end)}
                    {w.days !== 7 && ` (${w.days} days)`}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weekly.vessels.map((v) => (
              <tr key={v.vesselId} className="border-t border-line">
                <th scope="row" className="px-3 py-2.5 font-semibold text-ink">
                  {name(v.vesselId)}
                </th>
                {v.weeks.map((w, i) => (
                  <Cell key={i} week={w} max={max} />
                ))}
              </tr>
            ))}
            <tr className="border-t-2 border-line bg-surface">
              <th scope="row" className="px-3 py-2.5 font-semibold text-ink">
                Whole fleet
              </th>
              {weekly.fleet.map((w, i) => (
                <Cell key={i} week={w} max={max} />
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
