import { applyAlertFilters, defaultAlertFilters } from "@web/lib/alertFilters";
import { alertLabel } from "@web/lib/alerts";
import { formatDateTime } from "@web/lib/format";
import type { Severity } from "@web/types/data";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Screen } from "../../components/Screen";
import {
  Card,
  Chip,
  ErrorMessage,
  Loading,
  OfflineBanner,
  SeverityBadge,
  Title,
  styles,
} from "../../components/ui";
import { useAlerts, useVessels } from "../../data/queries";
import { offlineSince } from "../../lib/offline";
import { useWebTitle } from "../../lib/useWebTitle";
import { colors, space } from "../../theme";

const severities: (Severity | null)[] = [null, "critical", "warning"];

export default function AlertsScreen() {
  useWebTitle("Alerts | Logn Mobile");
  // Filters live in the route, like the web console's URL, so a vessel row can open its alerts.
  const params = useLocalSearchParams<{ vessel?: string; severity?: string }>();
  const alerts = useAlerts();
  const vessels = useVessels();
  const queries = [alerts, vessels];

  const vesselIds = vessels.data?.data.map((v) => v.id) ?? [];
  const vessel = params.vessel && vesselIds.includes(params.vessel) ? params.vessel : null;
  const severity =
    params.severity === "critical" || params.severity === "warning" ? params.severity : null;
  const setFilter = (next: { vessel?: string | null; severity?: Severity | null }) =>
    router.setParams({
      vessel: (next.vessel === undefined ? vessel : next.vessel) ?? undefined,
      severity: (next.severity === undefined ? severity : next.severity) ?? undefined,
    });

  const list = useMemo(
    () =>
      alerts.data
        ? applyAlertFilters(alerts.data.data, { ...defaultAlertFilters, vessel, severity })
        : [],
    [alerts.data, vessel, severity],
  );
  const nameOf = (id: string) => vessels.data?.data.find((v) => v.id === id)?.name ?? id;

  const failed = queries.find((q) => q.isError);
  if (failed) {
    return (
      <ErrorMessage
        message={failed.error?.message ?? "The data could not be loaded."}
        onRetry={() => queries.forEach((q) => void q.refetch())}
      />
    );
  }
  if (!alerts.data || !vessels.data) return <Loading />;

  return (
    <Screen>
      <OfflineBanner savedAt={offlineSince(queries.map((q) => q.data))} />
      <Title subtitle={`${list.length} of ${alerts.data.data.length} alerts · newest first`}>
        Alerts
      </Title>

      <View style={{ flexDirection: "row", gap: space.sm, marginBottom: space.sm }}>
        {severities.map((s) => (
          <Chip
            key={s ?? "all"}
            label={s === null ? "All" : s === "critical" ? "Critical" : "Warning"}
            selected={severity === s}
            onPress={() => setFilter({ severity: s })}
          />
        ))}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: space.md }}
      >
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Chip
            label="All vessels"
            selected={vessel === null}
            onPress={() => setFilter({ vessel: null })}
          />
          {vessels.data.data.map((v) => (
            <Chip
              key={v.id}
              label={v.name}
              selected={vessel === v.id}
              onPress={() => setFilter({ vessel: v.id })}
            />
          ))}
        </View>
      </ScrollView>

      {list.length === 0 ? (
        <Text style={styles.body}>No alerts match these filters.</Text>
      ) : (
        list.map((a) => (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={`${a.severity} ${alertLabel[a.type]}, ${nameOf(a.vesselId)}, ${formatDateTime(a.start)}. ${a.message}`}
            onPress={() => router.push({ pathname: "/alert", params: { id: a.id } })}
            style={{ marginBottom: space.sm }}
          >
            <Card style={{ gap: space.xs }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <SeverityBadge severity={a.severity} />
                <Text style={{ color: colors.ink, fontWeight: "600", flex: 1 }}>
                  {nameOf(a.vesselId)}
                </Text>
                <Text style={styles.small}>{formatDateTime(a.start)}</Text>
              </View>
              <Text style={styles.small}>{alertLabel[a.type]}</Text>
              <Text style={styles.body}>{a.message}</Text>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
