/**
 * Logn colours for the phone: the same Wada Sanzo family as the web console (Deep Indigo,
 * Salvia Blue, Neutral Gray, Jasper Red, Benzol Green, Pinkish Cinnamon). This file is the
 * only place colours live; screens read them from here.
 */
export const colors = {
  canvas: "#051230", // Deep Indigo
  surface: "#0a1a3d",
  surface2: "#112650",
  line: "#1f3561",
  grid: "#15295a",
  ink: "#e6eaeb", // tint of Neutral Gray
  fg: "#b6bfc1", // Neutral Gray
  muted: "#8a9bb5", // shade of Salvia Blue
  link: "#97acc8", // Salvia Blue
  accentFg: "#051230",
  critical: "#eb5324", // Jasper Red, for marks
  dangerFg: "#f06a42", // tint of Jasper Red, for text
  dangerBg: "#2a1028",
  dangerLine: "#6e2a2f",
  warnFg: "#eeb480", // Pinkish Cinnamon
  warnBg: "#2a2134",
  warnLine: "#6b5040",
  okFg: "#2bb3a6", // tint of Benzol Green
  okBg: "#06283a",
  okLine: "#0d5a5a",
  seriesSpeed: "#97acc8", // Salvia Blue
  seriesFuel: "#00978d", // Benzol Green
  seriesRoll: "#b6bfc1", // Neutral Gray
  seriesImpact: "#f68c50", // Apricot Orange
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const radius = { sm: 8, md: 12, lg: 16 } as const;
