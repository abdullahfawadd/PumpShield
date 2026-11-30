"use client";

import { useSyncExternalStore } from "react";

type Appearance = "light" | "dark";
export type AppearancePreference = Appearance | "system";
const preference = "pumpshield:appearance";
const systemQuery = "(prefers-color-scheme: dark)";
let fallback: AppearancePreference = "system";

function subscribe(callback: () => void) {
  const media = window.matchMedia(systemQuery);
  media.addEventListener("change", callback);
  window.addEventListener("storage", callback);
  window.addEventListener(preference, callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("storage", callback);
    window.removeEventListener(preference, callback);
  };
}

function preferenceSnapshot(): AppearancePreference {
  try {
    const value = localStorage.getItem(preference);
    return value === "dark" || value === "light" ? value : "system";
  } catch {
    return fallback;
  }
}

export function useWorkspaceAppearance() {
  return useSyncExternalStore(
    subscribe,
    () => {
      const value = preferenceSnapshot();
      if (value !== "system") return value;
      return window.matchMedia(systemQuery).matches ? "dark" : "light";
    },
    () => "light" as Appearance,
  );
}

export function useAppearancePreference() {
  return useSyncExternalStore(
    subscribe,
    preferenceSnapshot,
    () => "system" as const,
  );
}

export function setWorkspaceAppearance(value: AppearancePreference) {
  fallback = value;
  try {
    localStorage.setItem(preference, value);
  } catch {
    // The preference still applies to this session.
  }
  window.dispatchEvent(new Event(preference));
}
