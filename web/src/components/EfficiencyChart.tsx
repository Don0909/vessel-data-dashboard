import { scaleLinear } from "d3-scale";
import { useState } from "react";
import { Link } from "react-router";
import { useElementWidth } from "../hooks/useElementWidth";
import { percentVsUsual, type EfficiencyPoint } from "../lib/fleetStats";
import { formatDate, formatNumber } from "../lib/format";
import type { Vessel } from "../types/data";

interface Row {
  vessel: Vessel;
  points: EfficiencyPoint[];
}

interface EfficiencyChartProps {
  rows: Row[];
  /** Trips above this ratio raise a "High fuel use" alert. */
  alertRatio: number;
}

const ROW_HEIGHT = 56;
const TOP = 28;
const BOTTOM = 36;
const RIGHT = 20;

/** Small, repeatable vertical spread so trips with the same value do not hide each other. */
function jitter(index: number): number {
  return ((index * 7) % 5) * 5 - 10;
}

export function EfficiencyChart({ rows, alertRatio }: EfficiencyChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ point: EfficiencyPoint; x: number; y: number } | null>(null);

  const left = width < 480 ? 84 : 132;
  const height = TOP + rows.length * ROW_HEIGHT + BOTTOM;
  const ratios = rows.flatMap((r) => r.points.map((p) => p.ratio));
  const x = scaleLinear()
    .domain([Math.min(0.9, ...ratios), Math.max(alertRatio + 0.2, ...ratios)])
    .nice()
    .range([left, width - RIGHT]);
  const ticks = x.ticks(width < 480 ? 4 : 6);
  const labelOnLeft = width - RIGHT - x(alertRatio) < 120;
  // On narrow screens the dates of flagged trips would overlap; the link and tooltip still name them.
  const showDates = width >= 480;

  return (
    <div ref={ref} className="relative">
      <svg
        width={width}
        height={height}
        role="group"
        aria-label="Fuel burned on each trip against what the boat should need at the speeds sailed, compared with the usual for that vessel"
        className="block overflow-visible"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={x(tick)}
              x2={x(tick)}
              y1={TOP}
              y2={height - BOTTOM}
              className={tick === 1 ? "stroke-field-line" : "stroke-grid"}
              strokeWidth={1}
            />
            <text
              x={x(tick)}
              y={height - BOTTOM + 18}
              textAnchor="middle"
              className="fill-muted text-[11px] tabular-nums"
            >
              {percentVsUsual(tick)}
            </text>
          </g>
        ))}

        <line
          x1={x(alertRatio)}
          x2={x(alertRatio)}
          y1={TOP - 8}
          y2={height - BOTTOM}
          className="stroke-danger-fg"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        <text
          // Near the right edge the label sits on the left of the line, so it is never cut off.
          x={x(alertRatio) + (labelOnLeft ? -6 : 6)}
          y={TOP - 10}
          textAnchor={labelOnLeft ? "end" : "start"}
          className="fill-danger-fg text-[11px] font-semibold"
        >
          Alert above {percentVsUsual(alertRatio)}
        </text>

        {rows.map((row, rowIndex) => {
          const centre = TOP + rowIndex * ROW_HEIGHT + ROW_HEIGHT / 2;
          return (
            <g key={row.vessel.id}>
              <line
                x1={left}
                x2={width - RIGHT}
                y1={centre}
                y2={centre}
                className="stroke-grid"
                strokeWidth={1}
              />
              <text x={0} y={centre - 2} className="fill-ink text-[13px] font-semibold">
                {row.vessel.name}
              </text>
              <text x={0} y={centre + 14} className="fill-muted text-[11px]">
                {row.points.length} trips
              </text>
              {row.points.map((point, i) => {
                const cx = x(point.ratio);
                const cy = centre + jitter(i);
                const flagged = point.ratio > alertRatio;
                const label = `${row.vessel.name}, ${formatDate(point.trip.departure)}: ${percentVsUsual(point.ratio)} fuel compared with usual for the speeds sailed, ${formatNumber(point.trip.fuelPerNm, 1)} litres per nautical mile${flagged ? ", high fuel use alert" : ""}`;
                return (
                  <Link
                    key={point.trip.id}
                    to={`/trips/${point.trip.id}`}
                    aria-label={label}
                    onMouseEnter={() => setHover({ point, x: cx, y: cy })}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover({ point, x: cx, y: cy })}
                    onBlur={() => setHover(null)}
                    className="group outline-none"
                  >
                    <circle cx={cx} cy={cy} r={12} className="fill-transparent" />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={flagged ? 6 : 4.5}
                      strokeWidth={2}
                      className={`stroke-canvas group-focus-visible:stroke-ring ${
                        flagged ? "fill-danger-fg" : "fill-series-speed"
                      }`}
                    />
                    {flagged && showDates && (
                      <text
                        x={cx}
                        y={cy - 11}
                        textAnchor="middle"
                        className="fill-danger-fg text-[11px] font-semibold"
                      >
                        {formatDate(point.trip.departure).replace(/^\w+ /, "")}
                      </text>
                    )}
                  </Link>
                );
              })}
            </g>
          );
        })}
      </svg>

      {hover && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 rounded-lg border border-line bg-canvas p-3 text-xs shadow-card"
          style={{ left: Math.min(Math.max(hover.x, 112), width - 112), top: hover.y + 16 }}
        >
          <p className="font-semibold text-ink">{formatDate(hover.point.trip.departure)}</p>
          <p className="text-muted">{hover.point.trip.routeName}</p>
          <p className="mt-1 tabular-nums">
            {percentVsUsual(hover.point.ratio)} vs usual ·{" "}
            {formatNumber(hover.point.trip.fuelPerNm, 1)} L per nm
          </p>
        </div>
      )}
    </div>
  );
}
