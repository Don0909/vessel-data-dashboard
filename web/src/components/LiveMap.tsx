import type { FeatureCollection } from "geojson";
import { Marker, type GeoJSONSource } from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import { boundsOf, levelRuns, type Bounds, type ImpactLevel, type LonLat } from "./map/geometry";
import { prefersReducedMotion, supportsWebGL, token } from "./map/mapTheme";
import { useMapLibre } from "./map/useMapLibre";

export type BoatState = "ok" | "fast" | "hit";

export interface LiveBoat {
  tripId: string;
  vesselName: string;
  lon: number;
  lat: number;
  headingDeg: number;
  state: BoatState;
  /** Everything sailed since leaving port, oldest first, ending at the boat. */
  sailed: LonLat[];
  /** The impact reading at each point of `sailed`. */
  impactG: number[];
}

interface LiveMapProps {
  boats: LiveBoat[];
  bounds: Bounds;
  impactLimitG: number;
  selectedId: string | null;
  /** Selecting the selected boat again clears the selection. */
  onSelect: (tripId: string | null) => void;
}

const arrowClass: Record<BoatState, string> = {
  ok: "fill-ink",
  fast: "fill-warn-fg",
  hit: "fill-critical",
};

/** The boats at sea right now with the route each has sailed, on the same map as the fleet. */
export default function LiveMap(props: LiveMapProps) {
  const webgl = useMemo(() => supportsWebGL(), []);
  if (!webgl) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
        This browser cannot show the 3D map. The boats at sea are listed here.
      </p>
    );
  }
  return <LiveMap3D {...props} />;
}

interface BoatMarkers {
  arrow: Marker;
  label: Marker;
  button: HTMLButtonElement;
  path: SVGPathElement;
}

function arrowElement(name: string): { button: HTMLButtonElement; path: SVGPathElement } {
  const button = document.createElement("button");
  button.type = "button";
  button.className =
    "cursor-pointer rounded-full p-0.5 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2 aria-pressed:ring-offset-canvas";
  button.setAttribute("aria-label", `Show ${name}'s route`);
  button.innerHTML =
    '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M12 2 19 21 12 17 5 21Z" ' +
    'class="stroke-canvas" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  return { button, path: button.querySelector("path")! };
}

function labelElement(name: string): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("aria-hidden", "true");
  element.className =
    "pointer-events-none rounded bg-canvas/80 px-1.5 py-0.5 text-[11px] font-semibold text-ink";
  element.textContent = name;
  return element;
}

const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };

function LiveMap3D({ boats, bounds, impactLimitG, selectedId, onSelect }: LiveMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<string, BoatMarkers>());
  // Markers are made once per boat; their click handler reads the latest callback from here.
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);
  // The routes are what this map is for, so the land is shaded but not raised: a raised island
  // would hide the stretch of route behind it from the tilted camera.
  const map = useMapLibre(container, {
    bounds,
    pitch: 45,
    bearing: -10,
    padding: 16,
    closeIn: false,
    exaggeration: 0,
  });

  useEffect(() => {
    if (!map) return;
    map.addSource("live-routes", { type: "geojson", data: EMPTY });
    map.addSource("live-selected", { type: "geojson", data: EMPTY });
    // Every boat's route so far, faint, so the fleet's movements read at a glance.
    map.addLayer({
      id: "live-routes",
      type: "line",
      source: "live-routes",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": token("series-speed"), "line-width": 2.5, "line-opacity": 0.35 },
    });
    // The selected boat's route on top, opaque and coloured by impact as on the trip page.
    const colour: Record<ImpactLevel, string> = {
      low: token("series-speed"),
      raised: token("warn-fg"),
      over: token("critical"),
    };
    map.addLayer({
      id: "live-selected",
      type: "line",
      source: "live-selected",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: {
        "line-width": 4,
        "line-color": [
          "match",
          ["get", "level"],
          "over",
          colour.over,
          "raised",
          colour.raised,
          colour.low,
        ],
      },
    });
    const current = markers.current;
    return () => {
      for (const m of current.values()) {
        m.arrow.remove();
        m.label.remove();
      }
      current.clear();
      if (!map.getStyle()) return;
      for (const layer of ["live-selected", "live-routes"]) {
        if (map.getLayer(layer)) map.removeLayer(layer);
      }
      for (const source of ["live-selected", "live-routes"]) {
        if (map.getSource(source)) map.removeSource(source);
      }
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    const selected = boats.find((b) => b.tripId === selectedId) ?? null;

    const routes: FeatureCollection = {
      type: "FeatureCollection",
      features: boats
        .filter((b) => b.sailed.length >= 2 && b !== selected)
        .map((b) => ({
          type: "Feature",
          properties: { tripId: b.tripId },
          geometry: { type: "LineString", coordinates: b.sailed },
        })),
    };
    map.getSource<GeoJSONSource>("live-routes")?.setData(routes);
    // With a boat selected, the others step back further.
    if (map.getLayer("live-routes")) {
      map.setPaintProperty("live-routes", "line-opacity", selected ? 0.2 : 0.35);
    }
    const highlighted: FeatureCollection = {
      type: "FeatureCollection",
      features: selected
        ? levelRuns(selected.sailed, selected.impactG, impactLimitG).map((run) => ({
            type: "Feature",
            properties: { level: run.level },
            geometry: { type: "LineString", coordinates: run.coords },
          }))
        : [],
    };
    map.getSource<GeoJSONSource>("live-selected")?.setData(highlighted);

    const seen = new Set<string>();
    for (const boat of boats) {
      seen.add(boat.tripId);
      let m = markers.current.get(boat.tripId);
      if (!m) {
        const { button, path } = arrowElement(boat.vesselName);
        const tripId = boat.tripId;
        button.addEventListener("click", () => select.current(tripId));
        m = {
          arrow: new Marker({ element: button, rotationAlignment: "map", pitchAlignment: "map" })
            .setLngLat([boat.lon, boat.lat])
            .addTo(map),
          label: new Marker({ element: labelElement(boat.vesselName), offset: [0, -24] })
            .setLngLat([boat.lon, boat.lat])
            .addTo(map),
          button,
          path,
        };
        markers.current.set(boat.tripId, m);
      }
      m.arrow.setLngLat([boat.lon, boat.lat]).setRotation(boat.headingDeg);
      m.label.setLngLat([boat.lon, boat.lat]);
      m.path.setAttribute("class", `stroke-canvas ${arrowClass[boat.state]}`);
      m.button.setAttribute("aria-pressed", String(boat === selected));
    }
    for (const [id, m] of markers.current) {
      if (seen.has(id)) continue;
      m.arrow.remove();
      m.label.remove();
      markers.current.delete(id);
    }
  }, [map, boats, selectedId, impactLimitG]);

  // Selecting a boat flies to its route; clearing the selection goes back to the whole bay.
  // Only a change of selection moves the camera, not every tick of the clock.
  const latestBoats = useRef(boats);
  useEffect(() => {
    latestBoats.current = boats;
  }, [boats]);
  useEffect(() => {
    if (!map) return;
    const selected = latestBoats.current.find((b) => b.tripId === selectedId);
    const camera = map.cameraForBounds(selected ? boundsOf(selected.sailed) : bounds, {
      padding: selected ? 80 : 16,
      bearing: map.getBearing(),
      maxZoom: 11.5,
    });
    if (camera) {
      map.flyTo({ ...camera, pitch: map.getPitch(), duration: prefersReducedMotion() ? 0 : 900 });
    }
  }, [map, selectedId, bounds]);

  return (
    <div
      ref={container}
      role="region"
      aria-label={`Live map: ${boats.length === 1 ? "1 boat" : `${boats.length} boats`} at sea, each with the route sailed so far. Select a boat to highlight its route.`}
      className="h-80 w-full overflow-hidden rounded-2xl border border-line bg-canvas md:h-[30rem]"
    />
  );
}
