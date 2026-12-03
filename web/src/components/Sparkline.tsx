import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";

interface SparklineProps {
  values: number[];
  /** A guide line, e.g. the alert limit. */
  limit?: number;
  /** Fixed y range; otherwise it fits the values and the limit. */
  domain?: [number, number];
  label: string;
  strokeClass?: string;
  width?: number;
  height?: number;
}

/** A small line chart with no axes, for a trend at a glance. */
export function Sparkline({
  values,
  limit,
  domain,
  label,
  strokeClass = "stroke-series-speed",
  width = 120,
  height = 32,
}: SparklineProps) {
  if (values.length < 2) return null;
  const lo = Math.min(...values, limit ?? Infinity);
  const hi = Math.max(...values, limit ?? -Infinity);
  const x = scaleLinear()
    .domain([0, values.length - 1])
    .range([2, width - 2]);
  const y = scaleLinear()
    .domain(domain ?? [lo, hi])
    .range([height - 3, 3]);
  const path = line<number>()
    .x((_, i) => x(i))
    .y((v) => y(v))(values);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={label}
      className="block max-w-full"
    >
      {limit !== undefined && (
        <line
          x1={0}
          x2={width}
          y1={y(limit)}
          y2={y(limit)}
          className="stroke-danger-fg"
          strokeDasharray="3 3"
          strokeWidth={1}
        />
      )}
      <path d={path ?? ""} fill="none" strokeWidth={1.75} className={strokeClass} />
      <circle
        cx={x(values.length - 1)}
        cy={y(values[values.length - 1])}
        r={2.5}
        fill="none"
        strokeWidth={1.75}
        className={strokeClass}
      />
    </svg>
  );
}
