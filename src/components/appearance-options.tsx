"use client";

import {
  setWorkspaceAppearance,
  useAppearancePreference,
} from "@/lib/workspace-appearance";

const choices = [
  ["system", "System"],
  ["light", "Light"],
  ["dark", "Dark"],
] as const;

export function AppearanceOptions() {
  const value = useAppearancePreference();
  return (
    <div className="appearance-options">
      <p>Use your device setting or choose a theme for this browser.</p>
      <div
        className="station-segments"
        role="group"
        aria-label="Appearance preference"
      >
        {choices.map(([preference, label]) => (
          <button
            key={preference}
            type="button"
            aria-pressed={value === preference}
            onClick={() => setWorkspaceAppearance(preference)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
