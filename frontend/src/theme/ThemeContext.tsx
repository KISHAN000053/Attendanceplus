import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, useColorScheme } from "react-native";

import { storage } from "@/src/utils/storage";

import { palette, ThemeMode, ColorTokens } from "./tokens";

type ThemePref = "light" | "dark" | "system";

interface ThemeContextValue {
  mode: ThemeMode;
  pref: ThemePref;
  setPref: (p: ThemePref) => Promise<void>;
  colors: ColorTokens;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_PREF_KEY = "attendance_plus_theme_pref";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [pref, setPrefState] = useState<ThemePref>("system");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const stored = await storage.getItem<string>(THEME_PREF_KEY, "system");
      if (stored === "light" || stored === "dark" || stored === "system") {
        setPrefState(stored);
      }
      setLoaded(true);
    })();
  }, []);

  const setPref = useCallback(async (p: ThemePref) => {
    setPrefState(p);
    await storage.setItem(THEME_PREF_KEY, p);
  }, []);

  const mode: ThemeMode = useMemo(() => {
    if (pref === "system") {
      return (systemScheme ?? Appearance.getColorScheme() ?? "light") === "dark" ? "dark" : "light";
    }
    return pref;
  }, [pref, systemScheme]);

  const value = useMemo<ThemeContextValue>(() => {
    return {
      mode,
      pref,
      setPref,
      colors: palette[mode],
    };
  }, [mode, pref, setPref]);

  if (!loaded) return null;

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
