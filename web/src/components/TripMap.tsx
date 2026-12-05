import type { FeatureCollection } from "geojson";
import { Marker, type ExpressionSpecification, type GeoJSONSource } from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import type { TripAlert, TripSamples } from "../types/data";
import { FlatTrack } from "./map/FlatTrack";
import {
  alertSegments,
  boundsOf,
  impactStops,
  progressAlong,
  trackCoords,
  trackPaint,
  type AlertSegment,
  type ImpactLevel,
} from "./map/geometry";
import { prefersReducedMotion, supportsWebGL, token } from "./map/mapTheme";
import { useMapLibre } from "./map/useMapLibre";

interface TripMapProps {
  samples: TripSamples;
  /** Alerts with a time window; whole-trip alerts are not drawn on the map. */
  alerts: TripAlert[];
  intervalS: number;
  selectedAlertId: string | null;
  /** The reading the replay or the charts point to: where the boat is drawn. */
  index: number | null;
  impactLimitG: number;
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

function alertPoints(segments: AlertSegment[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: segments.map((s) => ({
      type: "Feature",
      properties: { id: s.id, severity: s.severity },
      geometry: { type: "Point", coordinates: s.coords[0] },
    })),
  };
}

/** The boat: an arrow that turns with the heading and lies flat on the sea. */
function boatElement(): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("aria-hidden", "true");
  element.innerHTML =
    '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 2 19 21 12 17 5 21Z" ' +
    'class="fill-ink stroke-canvas" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  return element;
}

function TripMap3D({
  samples,
  alerts,
  intervalS,
  selectedAlertId,
  index,
  impactLimitG,
}: TripMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const boat = useRef<Marker | null>(null);
  const coords = useMemo(() => trackCoords(samples), [samples]);
  const bounds = useMemo(() => boundsOf(coords), [coords]);
  const segments = useMemo(
    () => alertSegments(samples, alerts, intervalS),
    [samples, alerts, intervalS],
  );
  // The track is what this map is for, so the land is shaded but not raised: raised islands
  // hid stretches of the track behind them from the tilted camera.
  const map = useMapLibre(container, { bounds, exaggeration: 0 });

  // Track coloured by impact level, alert marks, departure and arrival. The map is
  // made once per trip, so the layers are added once too.
  useEffect(() => {
    if (!map) return;
    const canvas = token("canvas");
    const colour: Record<ImpactLevel, string> = {
      low: token("series-speed"),
      raised: token("warn-fg"),
      over: token("critical"),
    };
    const stops = impactStops(progressAlong(coords), samples.impactG, impactLimitG);
    const linePaint = trackPaint(stops, colour) as
      { "line-color": string } | { "line-gradient": ExpressionSpecification };

    map.addSource("track", {
      type: "geojson",
      lineMetrics: true,
      data: {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: coords },
      },
    });
    map.addSource("alerts", { type: "geojson", data: alertFeatures(segments, null) });
    map.addSource("alert-points", { type: "geojson", data: alertPoints(segments) });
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

    // The selected alert gets a light casing under the track, so the colours stay readable.
    map.addLayer({
      id: "alert-casing",
      type: "line",
      source: "alerts",
      filter: ["==", ["get", "selected"], true],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": token("ink"), "line-width": 11, "line-opacity": 0.9 },
    });
    map.addLayer({
      id: "track",
      type: "line",
      source: "track",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-width": 4, ...linePaint },
    });
    map.addLayer({
      id: "alert-points",
      type: "circle",
      source: "alert-points",
      paint: {
        "circle-radius": 5,
        "circle-color": ["match", ["get", "severity"], "critical", colour.over, colour.raised],
        "circle-stroke-color": canvas,
        "circle-stroke-width": 2,
      },
    });
    map.addLayer({
      id: "ends",
      type: "circle",
      source: "ends",
      paint: {
        "circle-radius": 6,
        "circle-color": ["match", ["get", "end"], "start", colour.low, canvas],
        "circle-stroke-color": ["match", ["get", "end"], "start", canvas, colour.low],
        "circle-stroke-width": 2,
      },
    });

    boat.current = new Marker({
      element: boatElement(),
      rotationAlignment: "map",
      pitchAlignment: "map",
    })
      .setLngLat(coords[0])
      .addTo(map);
    return () => {
      boat.current?.remove();
      boat.current = null;
      // Leave the map as it was, so the effect can run again on the same map.
      if (!map.getStyle()) return;
      for (const layer of ["alert-casing", "track", "alert-points", "ends"]) {
        if (map.getLayer(layer)) map.removeLayer(layer);
      }
      for (const source of ["track", "alerts", "alert-points", "ends"]) {
        if (map.getSource(source)) map.removeSource(source);
      }
    };
  }, [map, coords, segments, samples.impactG, impactLimitG]);

  // Emphasise the selected alert and fly to it.
  useEffect(() => {
    const source = map?.getSource<GeoJSONSource>("alerts");
    if (!map || !source) return;
    source.setData(alertFeatures(segments, selectedAlertId));
    const selected = segments.find((s) => s.id === selectedAlertId);
    if (selected) {
      const camera = map.cameraForBounds(boundsOf(selected.coords), {
        padding: 90,
        bearing: map.getBearing(),
        maxZoom: 11.5, // close enough to see the stretch, far enough to keep the coast in view
      });
      if (camera) {
        map.flyTo({
          ...camera,
          pitch: map.getPitch(),
          duration: prefersReducedMotion() ? 0 : 900,
        });
      }
    }
  }, [map, segments, selectedAlertId]);

  // Move and turn the boat.
  useEffect(() => {
    const marker = boat.current;
    if (!marker) return;
    const at = index ?? 0;
    marker.setLngLat(coords[Math.min(at, coords.length - 1)]);
    marker.setRotation(samples.headingDeg[at] ?? 0);
  }, [map, coords, samples.headingDeg, index]);

  return (
    <div
      ref={container}
      role="region"
      aria-label="3D map of the trip track, coloured by impact level, with the boat at the replay time."
      className="h-80 w-full overflow-hidden rounded-2xl border border-line bg-canvas md:h-[28rem]"
    />
  );
}
