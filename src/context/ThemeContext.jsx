"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext({
  theme: "day",
  isNight: false,
  toggleTheme: () => {},
  setTheme: () => {},
});

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState("day");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("livora_theme");
      if (saved === "night" || saved === "day") {
        setThemeState(saved);
        document.documentElement.setAttribute("data-theme", saved);
      } else {
        document.documentElement.setAttribute("data-theme", "day");
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setTheme = (nextTheme) => {
    const valid = nextTheme === "night" ? "night" : "day";
    setThemeState(valid);
    try {
      window.localStorage.setItem("livora_theme", valid);
      document.documentElement.setAttribute("data-theme", valid);
    } catch {
      // Ignore storage errors
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "day" ? "night" : "day");
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isNight: theme === "night",
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
