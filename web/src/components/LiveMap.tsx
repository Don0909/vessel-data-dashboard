import type { FeatureCollection } from "geojson";
import { Marker, type GeoJSONSource } from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import type { Bounds, LonLat } from "./map/geometry";
import { supportsWebGL, token } from "./map/mapTheme";
import { useMapLibre } from "./map/useMapLibre";

export type BoatState = "ok" | "fast" | "hit";

export interface LiveBoat {
  tripId: string;
  vesselName: string;
  lon: number;
  lat: number;
  headingDeg: number;
  state: BoatState;
  /** The last few minutes of track, oldest first, ending at the boat. */
  trail: LonLat[];
}

interface LiveMapProps {
  boats: LiveBoat[];
  bounds: Bounds;
}

const arrowClass: Record<BoatState, string> = {
  ok: "fill-ink",
  fast: "fill-warn-fg",
  hit: "fill-critical",
};

/** The boats at sea right now, each with a short trail, on the same 3D map as the fleet. */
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
  path: SVGPathElement;
}

function arrowElement(
  onOpen: () => void,
  name: string,
): { element: HTMLElement; path: SVGPathElement } {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "cursor-pointer";
  element.setAttribute("aria-label", `Open the helm view of ${name}`);
  element.innerHTML =
    '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M12 2 19 21 12 17 5 21Z" ' +
    'class="stroke-canvas" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  element.addEventListener("click", onOpen);
  return { element, path: element.querySelector("path")! };
}

function labelElement(name: string): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("aria-hidden", "true");
  element.className =
    "pointer-events-none rounded bg-canvas/80 px-1.5 py-0.5 text-[11px] font-semibold text-ink";
  element.textContent = name;
  return element;
}

function LiveMap3D({ boats, bounds }: LiveMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<string, BoatMarkers>());
  const navigate = useNavigate();
  const map = useMapLibre(container, {
    bounds,
    pitch: 45,
    bearing: -10,
    padding: 16,
    closeIn: false,
  });

  useEffect(() => {
    if (!map) return;
    map.addSource("live-trails", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    map.addLayer({
      id: "live-trails",
      type: "line",
      source: "live-trails",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": token("series-speed"), "line-width": 2.5, "line-opacity": 0.7 },
    });
    const current = markers.current;
    return () => {
      for (const m of current.values()) {
        m.arrow.remove();
        m.label.remove();
      }
      current.clear();
      if (!map.getStyle()) return;
      if (map.getLayer("live-trails")) map.removeLayer("live-trails");
      if (map.getSource("live-trails")) map.removeSource("live-trails");
    };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    const trails: FeatureCollection = {
      type: "FeatureCollection",
      features: boats
        .filter((b) => b.trail.length >= 2)
        .map((b) => ({
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: b.trail },
        })),
    };
    (map.getSource("live-trails") as GeoJSONSource | undefined)?.setData(trails);

    const seen = new Set<string>();
    for (const boat of boats) {
      seen.add(boat.tripId);
      let m = markers.current.get(boat.tripId);
      if (!m) {
        const { element, path } = arrowElement(
          () => void navigate(`/helm/${boat.tripId}?live=1`),
          boat.vesselName,
        );
        m = {
          arrow: new Marker({ element, rotationAlignment: "map", pitchAlignment: "map" })
            .setLngLat([boat.lon, boat.lat])
            .addTo(map),
          label: new Marker({ element: labelElement(boat.vesselName), offset: [0, -24] })
            .setLngLat([boat.lon, boat.lat])
            .addTo(map),
          path,
        };
        markers.current.set(boat.tripId, m);
      }
      m.arrow.setLngLat([boat.lon, boat.lat]).setRotation(boat.headingDeg);
      m.label.setLngLat([boat.lon, boat.lat]);
      m.path.setAttribute("class", `stroke-canvas ${arrowClass[boat.state]}`);
    }
    for (const [id, m] of markers.current) {
      if (seen.has(id)) continue;
      m.arrow.remove();
      m.label.remove();
      markers.current.delete(id);
    }
  }, [map, boats, navigate]);

  return (
    <div
      ref={container}
      role="region"
      aria-label={`Live map: ${boats.length === 1 ? "1 boat" : `${boats.length} boats`} at sea. Select a boat to open its helm view.`}
      className="h-80 w-full overflow-hidden rounded-2xl border border-line bg-canvas md:h-[30rem]"
    />
  );
}
