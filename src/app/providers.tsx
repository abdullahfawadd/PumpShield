"use client";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import type { ReactNode } from "react";
import { useAppearancePreference } from "@/lib/workspace-appearance";
export function Providers({ children }: { children: ReactNode }) {
  const mode = useAppearancePreference();
  return (
    <Theme theme={neutralTheme} mode={mode}>
      {children}
    </Theme>
  );
}
