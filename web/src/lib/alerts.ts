import type { AlertType, Severity } from "../types/data";

export const alertLabel: Record<AlertType, string> = {
  overspeed: "Overspeed",
  heavy_roll: "Heavy roll",
  fuel_spike: "Fuel spike",
  high_fuel_use: "High fuel use",
  impact: "Impact",
};

export const severityLabel: Record<Severity, string> = {
  critical: "Critical",
  warning: "Warning",
};

/** Which chart an alert belongs to on the trip page. */
export type AlertSeries = "speed" | "fuel" | "roll" | "impact";

export const alertSeries: Record<AlertType, AlertSeries> = {
  overspeed: "speed",
  heavy_roll: "roll",
  fuel_spike: "fuel",
  high_fuel_use: "fuel",
  impact: "impact",
};
