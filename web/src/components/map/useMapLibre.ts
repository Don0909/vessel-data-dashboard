import { Map as MapLibreMap, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre decodes tiles in a web worker that lives in its own file. Vite bundles
// that file (with what it imports) and gives back its URL.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Bounds } from "./geometry";
import { addTerrain, applyTheme, BASE_STYLE } from "./mapTheme";

setWorkerUrl(workerUrl);

export interface MapOptions {
  bounds: Bounds;
  pitch?: number;
  bearing?: number;
  /** How much taller the mountains look; 1 is real height, 0 shades the land without raising it. */
  exaggeration?: number;
  padding?: number;
  /** Come closer once tilted (the tilt shows more sea at the top). Off when every edge matters. */
  closeIn?: boolean;
}

/**
 * Creates a MapLibre map in `container` with the Logn colours and 3D relief, and
 * removes it when the component goes away. `map` is null until the style has loaded
 * (the base tiles may still be arriving).
 */
export function useMapLibre(container: RefObject<HTMLDivElement | null>, options: MapOptions) {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const initial = useRef(options);

  useEffect(() => {
    if (!container.current) return;
    const {
      bounds,
      pitch = 55,
      bearing = -15,
      exaggeration = 1.5,
      padding = 40,
      closeIn = true,
    } = initial.current;
    const instance = new MapLibreMap({
      container: container.current,
      style: BASE_STYLE,
      bounds,
      fitBoundsOptions: { padding },
      pitch,
      bearing,
      maxPitch: 70,
      attributionControl: { compact: true },
      // The page scrolls past the map: the wheel zooms only with Ctrl (or ⌘), and on
      // phones one finger scrolls the page while two fingers move the map.
      cooperativeGestures: true,
    });
    // "style.load" comes as soon as the style is ready; "load" waits for every visible tile,
    // which left the map empty for seconds on a slow connection. Our lines and markers do not
    // need the base tiles, so they appear first and the coast fills in around them.
    instance.once("style.load", () => {
      // Credits stay one click away instead of covering the bottom of a small map.
      container.current
        ?.querySelector(".maplibregl-ctrl-attrib")
        ?.classList.remove("maplibregl-compact-show");
      applyTheme(instance);
      addTerrain(instance, exaggeration);
      // Frame the bounds from above, then tilt the camera: fitting does not keep a tilt.
      // A tilted camera shows more sea at the top, so it can come a little closer.
      const camera = instance.cameraForBounds(bounds, { padding, bearing });
      if (camera) {
        const zoom = (camera.zoom ?? 0) + (closeIn ? pitch / 120 : 0);
        instance.jumpTo({ ...camera, zoom, pitch, bearing });
      }
      setMap(instance);
    });
    return () => {
      setMap(null);
      instance.remove();
    };
  }, [container]);

  return map;
}
