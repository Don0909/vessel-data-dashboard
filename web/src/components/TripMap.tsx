import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Severity, TripAlert, TripSamples } from "../types/data";

interface TripMapProps {
  samples: TripSamples;
  /** Alerts with a time window; whole-trip alerts are not drawn on the map. */
  alerts: TripAlert[];
  intervalS: number;
  selectedAlertId: string | null;
  hoverIndex: number | null;
}

// The map tiles are light in both themes, so the map keeps one fixed palette.
const TRACK = "#12354e";
const SEVERITY_COLOUR: Record<Severity, string> = { critical: "#b42318", warning: "#b54708" };

function pointsBetween(samples: TripSamples, first: number, last: number): L.LatLngTuple[] {
  const points: L.LatLngTuple[] = [];
  for (let i = first; i <= last && i < samples.lat.length; i++) {
    points.push([samples.lat[i], samples.lon[i]]);
  }
  return points;
}

export function TripMap({ samples, alerts, intervalS, selectedAlertId, hoverIndex }: TripMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const alertLines = useRef(new Map<string, L.Polyline>());
  const boat = useRef<L.CircleMarker | null>(null);

  // Build the map once per trip.
  useEffect(() => {
    if (!container.current) return;
    const touch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    const instance = L.map(container.current, {
      scrollWheelZoom: false,
      // On phones one finger scrolls the page; the +/- buttons still zoom.
      dragging: !touch,
      attributionControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(instance);

    const track = L.polyline(pointsBetween(samples, 0, samples.lat.length - 1), {
      color: TRACK,
      weight: 3,
      opacity: 0.9,
    }).addTo(instance);

    const lines = new Map<string, L.Polyline>();
    for (const alert of alerts) {
      const first = Math.round(alert.startS / intervalS);
      const last = Math.round(alert.endS / intervalS);
      const segment = pointsBetween(samples, first, Math.max(last, first + 1));
      lines.set(
        alert.id,
        L.polyline(segment, { color: SEVERITY_COLOUR[alert.severity], weight: 6, opacity: 0.9 })
          .bindTooltip(alert.message)
          .addTo(instance),
      );
    }
    alertLines.current = lines;

    const end = samples.lat.length - 1;
    L.circleMarker([samples.lat[0], samples.lon[0]], {
      radius: 7,
      color: "#ffffff",
      weight: 2,
      fillColor: TRACK,
      fillOpacity: 1,
    })
      .bindTooltip("Departure")
      .addTo(instance);
    L.circleMarker([samples.lat[end], samples.lon[end]], {
      radius: 7,
      color: TRACK,
      weight: 3,
      fillColor: "#ffffff",
      fillOpacity: 1,
    })
      .bindTooltip("Arrival")
      .addTo(instance);

    instance.fitBounds(track.getBounds(), { padding: [24, 24] });
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
      boat.current = null;
    };
  }, [samples, alerts, intervalS]);

  // Emphasise the selected alert and zoom to it.
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    for (const [id, polyline] of alertLines.current) {
      const selected = id === selectedAlertId;
      polyline.setStyle({
        weight: selected ? 9 : 6,
        opacity: selectedAlertId && !selected ? 0.5 : 0.9,
      });
      if (selected) {
        polyline.bringToFront();
        instance.fitBounds(polyline.getBounds(), { padding: [60, 60], maxZoom: 13 });
      }
    }
  }, [selectedAlertId]);

  // Show where the boat was at the reading the charts point to.
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    if (hoverIndex === null || hoverIndex >= samples.lat.length) {
      boat.current?.remove();
      boat.current = null;
      return;
    }
    const position: L.LatLngTuple = [samples.lat[hoverIndex], samples.lon[hoverIndex]];
    if (boat.current) {
      boat.current.setLatLng(position);
    } else {
      boat.current = L.circleMarker(position, {
        radius: 6,
        color: "#ffffff",
        weight: 2,
        fillColor: "#f99d1b",
        fillOpacity: 1,
      }).addTo(instance);
    }
  }, [hoverIndex, samples]);

  return (
    <div
      ref={container}
      role="region"
      aria-label="Map of the trip track. Alert sections are drawn in red or orange."
      className="h-72 w-full overflow-hidden rounded-2xl border border-line md:h-96"
    />
  );
}
