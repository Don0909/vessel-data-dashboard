import type { TripAlert, TripSamples } from "../../types/data";
import { alertSegments, projectFlat, trackCoords } from "./geometry";

const WIDTH = 640;
const HEIGHT = 384;

interface FlatTrackProps {
  samples: TripSamples;
  alerts: TripAlert[];
  intervalS: number;
  selectedAlertId: string | null;
  hoverIndex: number | null;
}

/** The track as a plain drawing, for browsers without WebGL. North is up. */
export function FlatTrack({
  samples,
  alerts,
  intervalS,
  selectedAlertId,
  hoverIndex,
}: FlatTrackProps) {
  const coords = trackCoords(samples);
  const project = projectFlat(coords, WIDTH, HEIGHT, 24);
  const path = (points: [number, number][]) =>
    points
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"}${project(p)
            .map((v) => v.toFixed(1))
            .join(",")}`,
      )
      .join("");
  const boat =
    hoverIndex !== null && hoverIndex < coords.length ? project(coords[hoverIndex]) : null;
  const [startX, startY] = project(coords[0]);
  const [endX, endY] = project(coords[coords.length - 1]);

  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-canvas">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Trip track, drawn flat with north up. Alert sections are drawn in red or orange."
        className="h-72 w-full md:h-96"
      >
        <path d={path(coords)} className="fill-none stroke-series-speed" strokeWidth={3} />
        {alertSegments(samples, alerts, intervalS).map((segment) => (
          <path
            key={segment.id}
            d={path(segment.coords)}
            className={`fill-none ${segment.severity === "critical" ? "stroke-critical" : "stroke-warn-fg"}`}
            strokeWidth={segment.id === selectedAlertId ? 9 : 6}
            strokeLinecap="round"
          >
            <title>{segment.message}</title>
          </path>
        ))}
        <circle
          cx={startX}
          cy={startY}
          r={6}
          className="fill-series-speed stroke-canvas"
          strokeWidth={2}
        />
        <circle
          cx={endX}
          cy={endY}
          r={6}
          className="fill-canvas stroke-series-speed"
          strokeWidth={3}
        />
        {boat && (
          <circle
            cx={boat[0]}
            cy={boat[1]}
            r={6}
            className="fill-ink stroke-canvas"
            strokeWidth={2}
          />
        )}
      </svg>
      <figcaption className="border-t border-line px-3 py-2 text-xs text-muted">
        This browser cannot show the 3D map, so the track is drawn flat.
      </figcaption>
    </figure>
  );
}
