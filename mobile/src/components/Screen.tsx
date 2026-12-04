import type { ReactNode } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, space } from "../theme";

/** A scrolling page with the safe-area padding every screen needs. */
export function Screen({
  children,
  edges = ["top"],
}: {
  children: ReactNode;
  edges?: ("top" | "bottom")[];
}) {
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingBottom: space.xl * 2,
          // On a tablet or in the web demo, keep the phone's single column readable.
          width: "100%",
          maxWidth: 560,
          alignSelf: "center",
        }}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
