"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Theme = "light" | "dark";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  setTheme: () => {},
  toggleTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

/** The app's default look. The inline script in app/layout.tsx applies the
 *  same default before hydration — keep the two in sync. */
export const DEFAULT_THEME: Theme = "dark";

export default function ThemeProvider({ children }: { children: ReactNode }) {
  // Server and client must start from the SAME state (otherwise consumers such
  // as ThemeToggle hydrate with a mismatched icon). The page colours are
  // already correct from first paint thanks to the boot script in app/layout;
  // here we only adopt what it applied, after mount.
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  const [adopted, setAdopted] = useState(false);

  useEffect(() => {
    const applied = document.documentElement.dataset.theme;
    setTheme(applied === "light" || applied === "dark" ? applied : DEFAULT_THEME);
    setAdopted(true);
  }, []);

  useEffect(() => {
    // Don't write before the first read above — writing DEFAULT_THEME first
    // would briefly override a stored "light" and flash.
    if (!adopted) return;
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem("theme", theme);
  }, [theme, adopted]);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme: () => setTheme((current) => (current === "dark" ? "light" : "dark")),
    }),
    [theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
