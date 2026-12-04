import { formatNumber } from "@web/lib/format";
import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { Screen } from "../../components/Screen";
import {
  Card,
  ErrorMessage,
  Loading,
  OfflineBanner,
  OkBadge,
  SectionTitle,
  SeverityBadge,
  Stat,
  Title,
  styles,
} from "../../components/ui";
import { useMaintenance, useTrips, useVessels } from "../../data/queries";
import { fleetSummary } from "../../lib/fleet";
import { offlineSince } from "../../lib/offline";
import { useWebTitle } from "../../lib/useWebTitle";
import { colors, space } from "../../theme";

const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export default function FleetScreen() {
  useWebTitle("Fleet | Logn Mobile");
  const vessels = useVessels();
  const trips = useTrips();
  const maintenance = useMaintenance();
  const queries = [vessels, trips, maintenance];

  const summary = useMemo(
    () =>
      vessels.data && trips.data && maintenance.data
        ? fleetSummary(vessels.data.data, trips.data.data, maintenance.data.data)
        : null,
    [vessels.data, trips.data, maintenance.data],
  );

  const failed = queries.find((q) => q.isError);
  if (failed) {
    return (
      <ErrorMessage
        message={failed.error?.message ?? "The data could not be loaded."}
        onRetry={() => queries.forEach((q) => void q.refetch())}
      />
    );
  }
  if (summary === null || !trips.data) return <Loading />;

  const t = summary.totals;
  const firstTrip = trips.data.data[0];
  const period = firstTrip ? month.format(new Date(firstTrip.departure)) : "";

  return (
    <Screen>
      <OfflineBanner savedAt={offlineSince(queries.map((q) => q.data))} />
      <Title subtitle={`${period} · simulated data`}>Fleet</Title>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Stat
          label="Trips"
          value={formatNumber(t.trips)}
          detail={`${formatNumber(t.hours)} h at sea`}
        />
        <Stat
          label="Hard hits"
          value={formatNumber(t.hardHits)}
          detail="Readings at the impact limit"
        />
        <Stat
          label="Alerts"
          value={formatNumber(t.critical + t.warning)}
          detail={`${t.critical} critical · ${t.warning} warning`}
        />
        <Stat
          label="Fuel"
          value={`${formatNumber(t.fuelL)} L`}
          detail={`${formatNumber(t.distanceNm)} nm sailed`}
        />
      </View>

      {summary.checks.length > 0 && (
        <>
          <SectionTitle>Needs a check</SectionTitle>
          {summary.checks.map((c) => (
            <Card key={c.vessel.id} style={{ marginBottom: space.sm, gap: space.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <SeverityBadge severity={c.severity} label="Check hull" />
                <Text style={{ color: colors.ink, fontWeight: "600" }}>{c.vessel.name}</Text>
              </View>
              <Text style={styles.body}>{c.message}</Text>
            </Card>
          ))}
        </>
      )}

      <SectionTitle right="Hard hits this month">Vessels</SectionTitle>
      <Card style={{ padding: 0 }}>
        {summary.rows.map((row, i) => (
          <Pressable
            key={row.vessel.id}
            accessibilityRole="button"
            accessibilityLabel={`${row.vessel.name}, ${row.vessel.type}, ${row.check ? "check hull" : "OK"}, ${row.hardHits} hard hits. Show its alerts`}
            onPress={() => router.push({ pathname: "/alerts", params: { vessel: row.vessel.id } })}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: space.md,
              padding: space.md,
              borderTopWidth: i === 0 ? 0 : 1,
              borderTopColor: colors.line,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 15 }}>
                {row.vessel.name}
              </Text>
              <Text style={styles.small}>{row.vessel.type}</Text>
            </View>
            {row.check ? (
              <SeverityBadge severity={row.check.severity} label="Check" />
            ) : (
              <OkBadge />
            )}
            <Text
              style={{
                width: 32,
                textAlign: "right",
                fontVariant: ["tabular-nums"],
                color: row.hardHits > 0 ? colors.dangerFg : colors.muted,
              }}
            >
              {row.hardHits}
            </Text>
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}
