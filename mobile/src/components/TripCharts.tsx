import { formatClock, formatNumber } from "@web/lib/format";
import type { TripAlert, TripDetail } from "@web/types/data";
import { Platform, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { alertRange, chartFor, projectTrack, scaleSeries, toPath } from "../lib/chart";
import { colors, space } from "../theme";
import { Card, styles } from "./ui";

// SVG text does not inherit the app font; use the platform sans-serif.
const svgFont = Platform.select({ ios: "Helvetica", default: "sans-serif" });

const seriesColor = {
  speed: colors.seriesSpeed,
  fuel: colors.seriesFuel,
  roll: colors.seriesRoll,
  impact: colors.seriesImpact,
} as const;

/** The trip as a line, north up, with the alert's stretch drawn over it. No map tiles needed. */
export function TrackDrawing({ detail, alert }: { detail: TripDetail; alert: TripAlert }) {
  const box = { width: 320, height: 200, pad: 16 };
  const { lat, lon, t } = detail.samples;
  const points = projectTrack(lat, lon, box);
  const [first, last] = alertRange(t, alert);
  const stretch = points.slice(first, last + 1);
  const start = points[0];

  return (
    <Card style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={styles.small}>
          Trip track · {detail.trip.fromPort} to {detail.trip.toPort}
        </Text>
        <Text style={[styles.small, { color: colors.dangerFg }]}>— Alert stretch</Text>
      </View>
      <Svg
        width="100%"
        height={undefined}
        viewBox={`0 0 ${box.width} ${box.height}`}
        style={{ aspectRatio: box.width / box.height }}
        accessibilityLabel={`Track of the trip from ${detail.trip.fromPort} to ${detail.trip.toPort}, with the alert stretch highlighted`}
      >
        <Path
          d={toPath(points)}
          stroke={colors.link}
          strokeWidth={2}
          fill="none"
          strokeLinejoin="round"
        />
        {stretch.length > 1 ? (
          <Path
            d={toPath(stretch)}
            stroke={colors.critical}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
          />
        ) : (
          stretch[0] && <Circle cx={stretch[0].x} cy={stretch[0].y} r={5} fill={colors.critical} />
        )}
        {start && <Circle cx={start.x} cy={start.y} r={4} fill={colors.ink} />}
        <SvgText
          fontFamily={svgFont}
          x={box.width - 8}
          y={18}
          fill={colors.muted}
          fontSize={11}
          textAnchor="end"
        >
          N ↑
        </SvgText>
      </Svg>
    </Card>
  );
}

/** The reading behind the alert over the whole trip, with the limit and the alert window. */
export function AlertChart({ detail, alert }: { detail: TripDetail; alert: TripAlert }) {
  const box = { width: 320, height: 170, pad: 22 };
  const chart = chartFor(alert, detail.samples);
  const { t } = detail.samples;
  const { points, yMax, y } = scaleSeries(chart.values, chart.limit, box);
  const [first, last] = alertRange(t, alert);
  const x0 = points[first]?.x ?? box.pad;
  const x1 = points[last]?.x ?? box.pad;
  const ticks = [0, yMax / 2, yMax];

  return (
    <Card style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={styles.small}>
          {chart.title} ({chart.unit}) over the trip
        </Text>
        {chart.limit !== null && (
          <Text style={[styles.small, { color: colors.dangerFg }]}>
            - - Limit {formatNumber(chart.limit, chart.limit < 10 ? 1 : 0)} {chart.unit}
          </Text>
        )}
      </View>
      <Svg
        width="100%"
        height={undefined}
        viewBox={`0 0 ${box.width} ${box.height}`}
        style={{ aspectRatio: box.width / box.height }}
        accessibilityLabel={`${chart.title} during the trip, peaking at ${alert.peak} ${alert.unit}`}
      >
        <Rect
          x={x0 - 2}
          y={box.pad}
          width={Math.max(4, x1 - x0 + 4)}
          height={box.height - 2 * box.pad}
          fill={colors.surface2}
        />
        {ticks.map((v) => (
          <Line
            key={v}
            x1={box.pad}
            x2={box.width - box.pad}
            y1={y(v)}
            y2={y(v)}
            stroke={colors.grid}
          />
        ))}
        {ticks.map((v) => (
          <SvgText
            fontFamily={svgFont}
            key={`l${v}`}
            x={2}
            y={y(v) + 4}
            fill={colors.muted}
            fontSize={10}
          >
            {formatNumber(v, yMax < 10 ? 1 : 0)}
          </SvgText>
        ))}
        {chart.limit !== null && (
          <Line
            x1={box.pad}
            x2={box.width - box.pad}
            y1={y(chart.limit)}
            y2={y(chart.limit)}
            stroke={colors.critical}
            strokeDasharray="5 4"
          />
        )}
        <Path
          d={toPath(points)}
          stroke={seriesColor[chart.series]}
          strokeWidth={2}
          fill="none"
          strokeLinejoin="round"
        />
        <SvgText
          fontFamily={svgFont}
          x={box.pad}
          y={box.height - 4}
          fill={colors.muted}
          fontSize={10}
        >
          {formatClock(detail.trip.departure, t[0] ?? 0)}
        </SvgText>
        <SvgText
          fontFamily={svgFont}
          x={box.width - box.pad}
          y={box.height - 4}
          fill={colors.muted}
          fontSize={10}
          textAnchor="end"
        >
          {formatClock(detail.trip.departure, t[t.length - 1] ?? 0)}
        </SvgText>
      </Svg>
    </Card>
  );
}
