import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { severityLabel } from "@web/lib/alerts";
import type { Severity } from "@web/types/data";
import { formatAge } from "../lib/fleet";
import { colors, radius, space } from "../theme";

export function Title({ children, subtitle }: { children: string; subtitle?: string }) {
  return (
    <View style={styles.titleBlock}>
      <Text accessibilityRole="header" style={styles.title}>
        {children}
      </Text>
      {subtitle !== undefined && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: string }) {
  return (
    <View style={styles.sectionRow}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {children}
      </Text>
      {right !== undefined && <Text style={styles.small}>{right}</Text>}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <Card style={styles.stat}>
      <Text style={styles.small}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {detail !== undefined && <Text style={styles.small}>{detail}</Text>}
    </Card>
  );
}

const severityColors: Record<Severity, { fg: string; bg: string; line: string }> = {
  critical: { fg: colors.dangerFg, bg: colors.dangerBg, line: colors.dangerLine },
  warning: { fg: colors.warnFg, bg: colors.warnBg, line: colors.warnLine },
};

/** Severity always shows an icon and a word, never colour alone (same rule as the web). */
export function SeverityBadge({ severity, label }: { severity: Severity; label?: string }) {
  const c = severityColors[severity];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg, borderColor: c.line }]}>
      <Svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
        {severity === "critical" ? (
          <>
            <Path d="M6 0.8 11.4 10.6H0.6Z" fill={c.fg} />
            <Rect x={5.3} y={4} width={1.4} height={3.6} fill={colors.canvas} />
            <Rect x={5.3} y={8.3} width={1.4} height={1.3} fill={colors.canvas} />
          </>
        ) : (
          <>
            <Circle cx={6} cy={6} r={5.4} fill={c.fg} />
            <Rect x={5.3} y={2.8} width={1.4} height={4.2} fill={colors.canvas} />
            <Rect x={5.3} y={7.9} width={1.4} height={1.3} fill={colors.canvas} />
          </>
        )}
      </Svg>
      <Text style={[styles.badgeText, { color: c.fg }]}>{label ?? severityLabel[severity]}</Text>
    </View>
  );
}

export function OkBadge() {
  return (
    <View style={[styles.badge, { backgroundColor: colors.okBg, borderColor: colors.okLine }]}>
      <Text style={[styles.badgeText, { color: colors.okFg }]}>OK</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

/** Shown on every screen when the data came from the phone's copy instead of the network. */
export function OfflineBanner({ savedAt }: { savedAt: number | null }) {
  // The age is worked out once per screen visit; it does not need to tick.
  const [now] = useState(() => Date.now());
  if (savedAt === null) return null;
  return (
    <View accessibilityRole="alert" style={styles.offline}>
      <Text style={styles.offlineText}>Offline · showing data from {formatAge(savedAt, now)}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.link} accessibilityLabel="Loading" />
    </View>
  );
}

export function ErrorMessage({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <Text accessibilityRole="alert" style={[styles.body, { color: colors.dangerFg }]}>
        {message}
      </Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
        <Text style={styles.retryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

export const styles = StyleSheet.create({
  titleBlock: { marginBottom: space.lg },
  title: { color: colors.ink, fontSize: 28, fontWeight: "700" },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: space.xl,
    marginBottom: space.sm,
  },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: "600" },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
  },
  stat: { flexBasis: "47%", flexGrow: 1 },
  statValue: { color: colors.ink, fontSize: 22, fontWeight: "700", marginVertical: 2 },
  small: { color: colors.muted, fontSize: 12 },
  body: { color: colors.fg, fontSize: 14, lineHeight: 20 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  badgeText: { fontSize: 12, fontWeight: "600" },
  chip: {
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    minHeight: 32,
    justifyContent: "center",
  },
  chipSelected: { backgroundColor: colors.link, borderColor: colors.link },
  chipText: { color: colors.fg, fontSize: 13 },
  chipTextSelected: { color: colors.accentFg, fontWeight: "600" },
  offline: {
    backgroundColor: colors.warnBg,
    borderColor: colors.warnLine,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    marginBottom: space.md,
  },
  offlineText: { color: colors.warnFg, fontSize: 13 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl, gap: 12 },
  retry: {
    borderColor: colors.link,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  retryText: { color: colors.link, fontWeight: "600" },
});
