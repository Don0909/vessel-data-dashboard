import { alertLabel } from "@web/lib/alerts";
import { formatDateTime, formatNumber, formatTime } from "@web/lib/format";
import { Stack, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { Screen } from "../components/Screen";
import { AlertChart, TrackDrawing } from "../components/TripCharts";
import {
  ErrorMessage,
  Loading,
  OfflineBanner,
  SeverityBadge,
  Stat,
  styles,
} from "../components/ui";
import { useAlerts, useTrip, useVessels } from "../data/queries";
import { alertDuration } from "../lib/chart";
import { offlineSince } from "../lib/offline";
import { useWebTitle } from "../lib/useWebTitle";
import { colors, space } from "../theme";

export default function AlertScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const alerts = useAlerts();
  const vessels = useVessels();
  const fleetAlert = alerts.data?.data.find((a) => a.id === id);
  const trip = useTrip(fleetAlert?.tripId);
  const queries = [alerts, vessels, trip];
  const vesselName = vessels.data?.data.find((v) => v.id === fleetAlert?.vesselId)?.name;
  useWebTitle(
    fleetAlert
      ? `${alertLabel[fleetAlert.type]} on ${vesselName ?? fleetAlert.vesselId} | Logn Mobile`
      : "Alert | Logn Mobile",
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
  if (!alerts.data || !vessels.data) return <Loading />;
  if (!fleetAlert) {
    return (
      <ErrorMessage message="This alert does not exist." onRetry={() => void alerts.refetch()} />
    );
  }
  if (!trip.data) return <Loading />;

  const detail = trip.data.data;
  const alert = detail.alerts.find((a) => a.id === fleetAlert.id) ?? fleetAlert;
  const vessel = vessels.data.data.find((v) => v.id === fleetAlert.vesselId);
  const decimals = alert.unit === "kn" || alert.unit === "°" ? 1 : 2;
  const wholeTrip = alert.type === "high_fuel_use";

  return (
    <Screen edges={["bottom"]}>
      <Stack.Screen options={{ title: alertLabel[alert.type] }} />
      <OfflineBanner savedAt={offlineSince(queries.map((q) => q.data))} />

      <View style={{ gap: space.sm, marginBottom: space.lg }}>
        <SeverityBadge severity={alert.severity} />
        <Text
          accessibilityRole="header"
          style={{ color: colors.ink, fontSize: 20, fontWeight: "700" }}
        >
          {alert.message}
        </Text>
        <Text style={styles.small}>
          {vessel?.name ?? fleetAlert.vesselId} · {detail.trip.routeName} ·{" "}
          {wholeTrip
            ? formatDateTime(detail.trip.departure)
            : `${formatDateTime(alert.start)}–${formatTime(alert.end)}`}
        </Text>
      </View>

      <View style={{ gap: space.md }}>
        <TrackDrawing detail={detail} alert={alert} />
        <AlertChart detail={detail} alert={alert} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Stat label="Peak" value={`${formatNumber(alert.peak, decimals)} ${alert.unit}`} />
          <Stat label="Limit" value={`${formatNumber(alert.threshold, decimals)} ${alert.unit}`} />
          <Stat
            label="Duration"
            value={wholeTrip ? "Whole trip" : alertDuration(detail.samples.t, alert)}
          />
          <Stat
            label="Sea"
            value={detail.trip.seaState}
            detail={`Safe speed ${detail.trip.safeSpeedKn} kn`}
          />
        </View>
      </View>
    </Screen>
  );
}
