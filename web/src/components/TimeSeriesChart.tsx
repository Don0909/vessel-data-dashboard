import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import type { KeyboardEvent, PointerEvent } from "react";
import { useElementWidth } from "../hooks/useElementWidth";
import { formatClock, formatNumber } from "../lib/format";
import { nearestIndex, timeTicks } from "../lib/timeTicks";
import type { Severity } from "../types/data";

export interface Highlight {
  id: string;
  startS: number;
  endS: number;
  severity: Severity;
  selected: boolean;
}

export interface Threshold {
  value: number;
  label: string;
  /** "limit" (default) is a line not to cross; "guide" is advice, drawn quieter. */
  tone?: "limit" | "guide";
}

interface TimeSeriesChartProps {
  title: string;
  unit: string;
  decimals?: number;
  departure: string;
  t: number[];
  values: number[];
  intervalS: number;
  /** Tailwind classes for the line colour, e.g. "stroke-series-speed". */
  strokeClass: string;
  /** "bars" draws one bar per reading, for peaks like impacts. */
  variant?: "line" | "bars";
  /** Bar colour, and the colour of bars at or over `barLimit`. */
  barClass?: string;
  barOverClass?: string;
  barLimit?: number;
  height?: number;
  /** Read the value out to screen readers when it changes (off while a replay runs). */
  announce?: boolean;
  /** Fixed y range; otherwise it fits the data and the thresholds. */
  domain?: [number, number];
  thresholds?: Threshold[];
  highlights?: Highlight[];
  hoverIndex: number | null;
  onHover: (index: number | null) => void;
}

const TOP = 12;
const BOTTOM = 26;
const LEFT = 44;
const RIGHT = 12;

export function TimeSeriesChart({
  title,
  unit,
  decimals = 1,
  departure,
  t,
  values,
  intervalS,
  strokeClass,
  variant = "line",
  barClass = "fill-series-speed",
  barOverClass = barClass,
  barLimit = Infinity,
  height: HEIGHT = 168,
  announce = true,
  domain,
  thresholds = [],
  highlights = [],
  hoverIndex,
  onHover,
}: TimeSeriesChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const duration = t[t.length - 1] ?? 0;

  const x = scaleLinear()
    .domain([0, duration])
    .range([LEFT, width - RIGHT]);
  const lo = Math.min(...values, ...thresholds.map((th) => th.value));
  const hi = Math.max(...values, ...thresholds.map((th) => th.value));
  const y = scaleLinear()
    .domain(domain ?? [Math.min(0, lo), hi])
    .nice(4)
    .range([HEIGHT - BOTTOM, TOP]);

  const path = line<number>()
    .x((_, i) => x(t[i]))
    .y((v) => y(v))(values);
  const xTicks = timeTicks(departure, duration, width < 480 ? 4 : 7);
  const yTicks = y.ticks(4);

  const min = Math.min(...values);
  const max = Math.max(...values);
  const summary = `${title}: from ${formatNumber(min, decimals)} to ${formatNumber(max, decimals)} ${unit} between ${formatClock(departure, 0)} and ${formatClock(departure, duration)}.`;

  const hovered = hoverIndex !== null && hoverIndex < values.length ? hoverIndex : null;

  function handlePointer(event: PointerEvent<SVGRectElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const seconds = x.invert(LEFT + event.clientX - box.left);
    onHover(nearestIndex(seconds, intervalS, values.length));
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 10 : 1;
    const current = hovered ?? 0;
    const moves: Record<string, number> = {
      ArrowRight: Math.min(values.length - 1, current + step),
      ArrowLeft: Math.max(0, current - step),
      Home: 0,
      End: values.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      onHover(moves[event.key]);
    } else if (event.key === "Escape") {
      onHover(null);
    }
  }

  return (
    <figure className="rounded-2xl border border-line p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-semibold text-ink">
          {title} <span className="font-normal text-muted">({unit})</span>
        </span>
        <span
          aria-live={announce ? "polite" : "off"}
          className="min-h-5 text-sm tabular-nums text-fg"
        >
          {hovered !== null
            ? `${formatClock(departure, t[hovered])} · ${formatNumber(values[hovered], decimals)} ${unit}`
            : ""}
        </span>
      </figcaption>
      <div
        ref={ref}
        tabIndex={0}
        role="img"
        aria-label={`${summary} Use the arrow keys to read values.`}
        onKeyDown={handleKey}
        onBlur={() => onHover(null)}
        className="mt-2 rounded-lg focus-visible:outline-2"
      >
        <svg width={width} height={HEIGHT} className="block touch-pan-y" aria-hidden="true">
          {highlights.map((h) => (
            <rect
              key={h.id}
              x={x(h.startS)}
              y={TOP}
              width={Math.max(3, x(h.endS) - x(h.startS))}
              height={HEIGHT - TOP - BOTTOM}
              className={h.severity === "critical" ? "fill-danger-bg" : "fill-warn-bg"}
              stroke="currentColor"
              strokeWidth={h.selected ? 1.5 : 0}
              color={h.severity === "critical" ? "var(--danger-fg)" : "var(--warn-fg)"}
            />
          ))}

          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                x1={LEFT}
                x2={width - RIGHT}
                y1={y(tick)}
                y2={y(tick)}
                className="stroke-grid"
              />
              <text
                x={LEFT - 8}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-muted text-[11px] tabular-nums"
              >
                {formatNumber(tick)}
              </text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <text
              key={tick}
              x={x(tick)}
              y={HEIGHT - 6}
              textAnchor="middle"
              className="fill-muted text-[11px] tabular-nums"
            >
              {formatClock(departure, tick)}
            </text>
          ))}

          {thresholds.map((th) => {
            const guide = th.tone === "guide";
            return (
              <g key={th.label || th.value}>
                <line
                  x1={LEFT}
                  x2={width - RIGHT}
                  y1={y(th.value)}
                  y2={y(th.value)}
                  className={guide ? "stroke-muted" : "stroke-danger-fg"}
                  strokeWidth={1}
                  strokeDasharray={guide ? "2 4" : "4 3"}
                />
                <text
                  x={guide ? LEFT + 6 : width - RIGHT}
                  y={y(th.value) - 4}
                  textAnchor={guide ? "start" : "end"}
                  className={`text-[11px] font-semibold ${guide ? "fill-muted" : "fill-danger-fg"}`}
                >
                  {th.label}
                </text>
              </g>
            );
          })}

          {variant === "bars" ? (
            <g>
              {values.map((v, i) => {
                const barWidth = Math.max(1, (x(intervalS) - x(0)) * 0.7);
                const top = y(Math.max(v, 0));
                return (
                  <rect
                    key={i}
                    x={x(t[i]) - barWidth / 2}
                    y={top}
                    width={barWidth}
                    height={Math.max(0, y(0) - top)}
                    className={v >= barLimit ? barOverClass : barClass}
                  />
                );
              })}
            </g>
          ) : (
            <path
              d={path ?? ""}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              className={strokeClass}
            />
          )}

          {hovered !== null && (
            <g>
              <line
                x1={x(t[hovered])}
                x2={x(t[hovered])}
                y1={TOP}
                y2={HEIGHT - BOTTOM}
                className="stroke-field-line"
              />
              <circle
                cx={x(t[hovered])}
                cy={y(values[hovered])}
                r={4.5}
                strokeWidth={2}
                className={`fill-canvas ${strokeClass}`}
              />
            </g>
          )}

          <rect
            x={LEFT}
            y={0}
            width={Math.max(0, width - LEFT - RIGHT)}
            height={HEIGHT}
            fill="transparent"
            onPointerMove={handlePointer}
            onPointerDown={handlePointer}
            onPointerLeave={() => onHover(null)}
          />
        </svg>
      </div>
    </figure>
  );
}
