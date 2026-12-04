import { useEffect } from "react";
import { Platform } from "react-native";

/** Names the browser tab in the web version; on a phone there is no tab to name. */
export function useWebTitle(title: string) {
  useEffect(() => {
    if (Platform.OS === "web") document.title = title;
  }, [title]);
}
