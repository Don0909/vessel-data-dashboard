import { useState } from "react";
import { applyTheme, readStoredTheme, storeTheme, systemTheme, type Theme } from "../lib/theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => readStoredTheme() ?? systemTheme());
  const next: Theme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={() => {
        applyTheme(next);
        storeTheme(next);
        setTheme(next);
      }}
      aria-label={`Switch to ${next} mode`}
      className="rounded-lg border border-field-line px-3 py-1.5 text-sm text-ink hover:bg-surface-2"
    >
      {theme === "dark" ? "Light mode" : "Dark mode"}
    </button>
  );
}
