import type { Map as MapLibreMap } from "maplibre-gl";

/** Free vector tiles from OpenStreetMap data, no account or key. */
export const BASE_STYLE = "https://tiles.openfreemap.org/styles/dark";

/** Open elevation tiles (Terrarium encoding) on AWS Open Data. */
const TERRAIN_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const TERRAIN_ATTRIBUTION = "Terrain: Mapzen, AWS Open Data";

/** The map reads its colours from the same tokens as the rest of the page. */
export function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
}

/** Repaint the dark base style with the Logn tokens: indigo sea, slightly lighter land. */
export function applyTheme(map: MapLibreMap) {
  const sea = token("canvas");
  const land = token("surface-2");
  const line = token("line");
  const label = token("muted");
  for (const layer of map.getStyle().layers ?? []) {
    const id = layer.id;
    if (id.startsWith("boundary")) {
      // Country and maritime borders only add stray lines across the bay.
      map.setLayoutProperty(id, "visibility", "none");
    } else if (layer.type === "background") {
      map.setPaintProperty(id, "background-color", land);
    } else if (layer.type === "fill") {
      const isWater = id.startsWith("water");
      map.setPaintProperty(id, "fill-color", isWater ? sea : land);
      map.setPaintProperty(id, "fill-opacity", 1);
    } else if (layer.type === "line") {
      map.setPaintProperty(id, "line-color", id.startsWith("waterway") ? sea : line);
    } else if (layer.type === "symbol") {
      map.setPaintProperty(id, "text-color", label);
      map.setPaintProperty(id, "text-halo-color", sea);
    } else if (layer.type === "raster") {
      // The style's shaded-relief raster would tint the sea grey; our own hillshade replaces it.
      map.setLayoutProperty(id, "visibility", "none");
    }
  }
}

/**
 * Relief from elevation tiles, shaded in the theme's colours. With an exaggeration above 0 the
 * land is also raised in 3D; with 0 it is only shaded, and lines on the sea are never hidden
 * behind an island seen from the tilted camera.
 */
export function addTerrain(map: MapLibreMap, exaggeration: number) {
  map.addSource("terrain", {
    type: "raster-dem",
    tiles: [TERRAIN_TILES],
    encoding: "terrarium",
    tileSize: 256,
    maxzoom: 13,
    attribution: TERRAIN_ATTRIBUTION,
  });
  map.addLayer(
    {
      id: "hillshade",
      type: "hillshade",
      source: "terrain",
      paint: {
        "hillshade-shadow-color": token("canvas"),
        "hillshade-highlight-color": token("line"),
        "hillshade-accent-color": token("surface"),
        "hillshade-exaggeration": 0.6,
      },
    },
    // Under the water: the elevation tiles include the sea floor, and shading it
    // would grey out the sea in patches. Only land is shaded.
    "water",
  );
  if (exaggeration > 0) map.setTerrain({ source: "terrain", exaggeration });
}

export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
