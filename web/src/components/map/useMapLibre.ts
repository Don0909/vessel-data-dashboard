import { Map as MapLibreMap, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre decodes tiles in a web worker that lives in its own file. Vite bundles
// that file (with what it imports) and gives back its URL.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Bounds } from "./geometry";
import { addTerrain, applyTheme, BASE_STYLE, isTouch } from "./mapTheme";

setWorkerUrl(workerUrl);

export interface MapOptions {
  bounds: Bounds;
  pitch?: number;
  bearing?: number;
  /** How much taller the mountains look; 1 is real height. */
  exaggeration?: number;
  padding?: number;
}

/**
 * Creates a MapLibre map in `container` with the Logn colours and 3D relief, and
 * removes it when the component goes away. `map` is null until the style has loaded.
 */
export function useMapLibre(container: RefObject<HTMLDivElement | null>, options: MapOptions) {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const initial = useRef(options);

  useEffect(() => {
    if (!container.current) return;
    const { bounds, pitch = 55, bearing = -15, exaggeration = 1.5, padding = 40 } = initial.current;
    const instance = new MapLibreMap({
      container: container.current,
      style: BASE_STYLE,
      bounds,
      fitBoundsOptions: { padding },
      pitch,
      bearing,
      maxPitch: 70,
      attributionControl: { compact: true },
      // On phones one finger scrolls the page; two fingers move the map.
      cooperativeGestures: isTouch(),
    });
    instance.on("load", () => {
      // Credits stay one click away instead of covering the bottom of a small map.
      container.current
        ?.querySelector(".maplibregl-ctrl-attrib")
        ?.classList.remove("maplibregl-compact-show");
      applyTheme(instance);
      addTerrain(instance, exaggeration);
      // Frame the bounds from above, then tilt the camera: fitting does not keep a tilt.
      const camera = instance.cameraForBounds(bounds, { padding, bearing });
      if (camera) instance.jumpTo({ ...camera, pitch, bearing });
      setMap(instance);
    });
    return () => {
      setMap(null);
      instance.remove();
    };
  }, [container]);

  return map;
}
