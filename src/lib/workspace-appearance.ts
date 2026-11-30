"use client";

import { useSyncExternalStore } from "react";

type Appearance = "light" | "dark";
const preference = "pumpshield:appearance";
let fallback: Appearance = "light";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(preference, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(preference, callback);
  };
}

function snapshot(): Appearance {
  try {
    return localStorage.getItem(preference) === "dark" ? "dark" : "light";
  } catch {
    return fallback;
  }
}

export function useWorkspaceAppearance() {
  return useSyncExternalStore(subscribe, snapshot, () => "light" as const);
}

export function setWorkspaceAppearance(value: Appearance) {
  fallback = value;
  try {
    localStorage.setItem(preference, value);
  } catch {
    // The preference still applies to this session.
  }
  window.dispatchEvent(new Event(preference));
}
