import type { FeatureCollection } from "geojson";
import type { MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import type { FleetTracks } from "../types/data";
import { boundsOf, type LonLat } from "./map/geometry";
import { supportsWebGL, token } from "./map/mapTheme";
import { useMapLibre } from "./map/useMapLibre";

interface FleetMapProps {
  fleet: FleetTracks;
  impactCriticalG: number;
}

/** Every trip of the month on one 3D map, with the hard hits as points. */
export default function FleetMap(props: FleetMapProps) {
  const webgl = useMemo(() => supportsWebGL(), []);
  if (!webgl) {
    return (
      <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
        This browser cannot show the 3D map. Every alert is listed below.
      </p>
    );
  }
  return <FleetMap3D {...props} />;
}

function FleetMap3D({ fleet, impactCriticalG }: FleetMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const bounds = useMemo(
    () => boundsOf(fleet.tracks.flatMap((t) => t.coords as LonLat[])),
    [fleet],
  );
  const map = useMapLibre(container, { bounds, pitch: 45, bearing: -10, padding: 30 });

  useEffect(() => {
    if (!map) return;
    const tracks: FeatureCollection = {
      type: "FeatureCollection",
      features: fleet.tracks.map((t) => ({
        type: "Feature",
        properties: { tripId: t.tripId },
        geometry: { type: "LineString", coordinates: t.coords },
      })),
    };
    const hits: FeatureCollection = {
      type: "FeatureCollection",
      features: fleet.impacts.map((hit) => ({
        type: "Feature",
        properties: { tripId: hit.tripId, t: hit.t, g: hit.g },
        geometry: { type: "Point", coordinates: [hit.lon, hit.lat] },
      })),
    };
    map.addSource("fleet-tracks", { type: "geojson", data: tracks });
    map.addSource("fleet-hits", { type: "geojson", data: hits });
    map.addLayer({
      id: "fleet-tracks",
      type: "line",
      source: "fleet-tracks",
      layout: { "line-join": "round" },
      paint: { "line-color": token("series-speed"), "line-width": 1, "line-opacity": 0.18 },
    });
    map.addLayer({
      id: "fleet-hits",
      type: "circle",
      source: "fleet-hits",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["get", "g"], 3, 4, 5, 8],
        "circle-color": [
          "case",
          [">=", ["get", "g"], impactCriticalG],
          token("critical"),
          token("series-impact"),
        ],
        "circle-opacity": 0.85,
        "circle-stroke-color": token("canvas"),
        "circle-stroke-width": 1,
      },
    });

    // A hit opens its trip's replay at that moment.
    const open = (event: MapLayerMouseEvent) => {
      const props = event.features?.[0]?.properties;
      if (props) void navigate(`/trips/${props.tripId}?t=${props.t}`);
    };
    const pointer = () => (map.getCanvas().style.cursor = "pointer");
    const plain = () => (map.getCanvas().style.cursor = "");
    map.on("click", "fleet-hits", open);
    map.on("mouseenter", "fleet-hits", pointer);
    map.on("mouseleave", "fleet-hits", plain);
    return () => {
      map.off("click", "fleet-hits", open);
      map.off("mouseenter", "fleet-hits", pointer);
      map.off("mouseleave", "fleet-hits", plain);
      if (!map.getStyle()) return;
      for (const id of ["fleet-hits", "fleet-tracks"]) {
        if (map.getLayer(id)) map.removeLayer(id);
        if (map.getSource(id)) map.removeSource(id);
      }
    };
  }, [map, fleet, impactCriticalG, navigate]);

  return (
    <div
      ref={container}
      role="region"
      aria-label={`3D map of the month: ${fleet.tracks.length} trips and ${fleet.impacts.length} hard hits. Select a hit to replay its trip.`}
      className="h-80 w-full overflow-hidden rounded-2xl border border-line bg-canvas md:h-[26rem]"
    />
  );
}
