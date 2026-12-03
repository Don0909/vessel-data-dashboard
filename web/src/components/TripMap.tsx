import type { FeatureCollection } from "geojson";
import type { GeoJSONSource } from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import type { TripAlert, TripSamples } from "../types/data";
import { FlatTrack } from "./map/FlatTrack";
import { alertSegments, boundsOf, trackCoords, type AlertSegment } from "./map/geometry";
import { prefersReducedMotion, supportsWebGL, token } from "./map/mapTheme";
import { useMapLibre } from "./map/useMapLibre";

interface TripMapProps {
  samples: TripSamples;
  /** Alerts with a time window; whole-trip alerts are not drawn on the map. */
  alerts: TripAlert[];
  intervalS: number;
  selectedAlertId: string | null;
  hoverIndex: number | null;
}

export function TripMap(props: TripMapProps) {
  // Decided once: WebGL does not come and go while the page is open.
  const webgl = useMemo(() => supportsWebGL(), []);
  return webgl ? <TripMap3D {...props} /> : <FlatTrack {...props} />;
}

function alertFeatures(segments: AlertSegment[], selectedId: string | null): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: segments.map((s) => ({
      type: "Feature",
      properties: { id: s.id, severity: s.severity, selected: s.id === selectedId },
      geometry: { type: "LineString", coordinates: s.coords },
    })),
  };
}

function TripMap3D({ samples, alerts, intervalS, selectedAlertId, hoverIndex }: TripMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const coords = useMemo(() => trackCoords(samples), [samples]);
  const bounds = useMemo(() => boundsOf(coords), [coords]);
  const segments = useMemo(
    () => alertSegments(samples, alerts, intervalS),
    [samples, alerts, intervalS],
  );
  const map = useMapLibre(container, { bounds });

  // Track, alert stretches, departure and arrival. The map is made once per trip,
  // so the layers are added once too.
  useEffect(() => {
    if (!map) return;
    const speed = token("series-speed");
    const canvas = token("canvas");
    map.addSource("track", {
      type: "geojson",
      data: {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: coords },
      },
    });
    map.addSource("alerts", { type: "geojson", data: alertFeatures(segments, null) });
    map.addSource("ends", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { end: "start" },
            geometry: { type: "Point", coordinates: coords[0] },
          },
          {
            type: "Feature",
            properties: { end: "finish" },
            geometry: { type: "Point", coordinates: coords[coords.length - 1] },
          },
        ],
      },
    });
    map.addSource("boat", { type: "geojson", data: { type: "FeatureCollection", features: [] } });

    map.addLayer({
      id: "track",
      type: "line",
      source: "track",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": speed, "line-width": 3 },
    });
    map.addLayer({
      id: "alerts",
      type: "line",
      source: "alerts",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": [
          "match",
          ["get", "severity"],
          "critical",
          token("critical"),
          token("warn-fg"),
        ],
        "line-width": ["case", ["get", "selected"], 9, 6],
      },
    });
    map.addLayer({
      id: "ends",
      type: "circle",
      source: "ends",
      paint: {
        "circle-radius": 6,
        "circle-color": ["match", ["get", "end"], "start", speed, canvas],
        "circle-stroke-color": ["match", ["get", "end"], "start", canvas, speed],
        "circle-stroke-width": 2,
      },
    });
    map.addLayer({
      id: "boat",
      type: "circle",
      source: "boat",
      paint: {
        "circle-radius": 6,
        "circle-color": token("ink"),
        "circle-stroke-color": canvas,
        "circle-stroke-width": 2,
      },
    });
  }, [map, coords, segments]);

  // Emphasise the selected alert and fly to it.
  useEffect(() => {
    const source = map?.getSource<GeoJSONSource>("alerts");
    if (!map || !source) return;
    source.setData(alertFeatures(segments, selectedAlertId));
    const selected = segments.find((s) => s.id === selectedAlertId);
    if (selected) {
      map.fitBounds(boundsOf(selected.coords), {
        padding: 80,
        maxZoom: 13,
        duration: prefersReducedMotion() ? 0 : 900,
      });
    }
  }, [map, segments, selectedAlertId]);

  // Where the boat was at the reading the charts point to.
  useEffect(() => {
    const source = map?.getSource<GeoJSONSource>("boat");
    if (!source) return;
    const point = hoverIndex !== null ? coords[hoverIndex] : undefined;
    source.setData({
      type: "FeatureCollection",
      features: point
        ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: point } }]
        : [],
    });
  }, [map, coords, hoverIndex]);

  return (
    <div
      ref={container}
      role="region"
      aria-label="3D map of the trip track. Alert sections are drawn in red or orange."
      className="h-72 w-full overflow-hidden rounded-2xl border border-line bg-canvas md:h-96"
    />
  );
}
