"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { THEME_COOKIE_NAME, type ThemeId } from "@/features/settings/theme";

interface PreferencesContextValue {
  theme: ThemeId;
  hideBalances: boolean;
  savingPreference: boolean;
  preferenceError: string | null;
  setTheme: (nextTheme: ThemeId) => Promise<void>;
  toggleHideBalances: () => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

interface PreferencesProviderProps {
  initialTheme: ThemeId;
  initialHideBalances: boolean;
  children: ReactNode;
}

function writeThemeCookie(theme: ThemeId) {
  document.cookie = `${THEME_COOKIE_NAME}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function PreferencesProvider({
  initialTheme,
  initialHideBalances,
  children,
}: PreferencesProviderProps) {
  const [theme, setThemeState] = useState<ThemeId>(initialTheme);
  const [hideBalances, setHideBalancesState] = useState<boolean>(initialHideBalances);
  const [savingPreference, setSavingPreference] = useState(false);
  const [preferenceError, setPreferenceError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writeThemeCookie(theme);
  }, [theme]);

  const setTheme = useCallback(
    async (nextTheme: ThemeId) => {
      const previous = theme;
      setThemeState(nextTheme);
      document.documentElement.dataset.theme = nextTheme;
      writeThemeCookie(nextTheme);
      setPreferenceError(null);
      setSavingPreference(true);

      try {
        const res = await fetch("/api/settings/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ theme: nextTheme }),
        });

        if (!res.ok) {
          throw new Error("Could not persist theme preference.");
        }
      } catch {
        setThemeState(previous);
        document.documentElement.dataset.theme = previous;
        writeThemeCookie(previous);
        setPreferenceError("Failed to save theme preference to Neon.");
      } finally {
        setSavingPreference(false);
      }
    },
    [theme],
  );

  const toggleHideBalances = useCallback(async () => {
    const previous = hideBalances;
    const nextValue = !previous;
    setHideBalancesState(nextValue);
    setPreferenceError(null);
    setSavingPreference(true);

    try {
      const res = await fetch("/api/settings/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hideBalances: nextValue }),
      });

      if (!res.ok) {
        throw new Error("Could not persist privacy preference.");
      }
    } catch {
      setHideBalancesState(previous);
      setPreferenceError("Failed to save balance privacy preference.");
    } finally {
      setSavingPreference(false);
    }
  }, [hideBalances]);

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        hideBalances,
        savingPreference,
        preferenceError,
        setTheme,
        toggleHideBalances,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used inside PreferencesProvider.");
  }
  return ctx;
}
