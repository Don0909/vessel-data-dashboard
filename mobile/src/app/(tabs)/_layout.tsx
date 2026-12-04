import { Tabs } from "expo-router";
import { Text } from "react-native";
import { colors } from "../../theme";

const label = (text: string) =>
  function TabLabel({ focused }: { focused: boolean }) {
    return (
      <Text style={{ color: focused ? colors.ink : colors.muted, fontSize: 13, fontWeight: "600" }}>
        {text}
      </Text>
    );
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarIcon: () => null,
        tabBarIconStyle: { display: "none" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Fleet", tabBarLabel: label("Fleet") }} />
      <Tabs.Screen name="alerts" options={{ title: "Alerts", tabBarLabel: label("Alerts") }} />
    </Tabs>
  );
}
