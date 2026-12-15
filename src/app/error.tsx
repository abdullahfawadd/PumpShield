"use client";
import { Brand } from "@/components/brand";
import { useWorkspaceAppearance } from "@/lib/workspace-appearance";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const theme = useWorkspaceAppearance();
  return (
    <main id="main" className="station-message" data-workspace-theme={theme}>
      <Brand />
      <h1>We couldn’t load this page.</h1>
      <p>Check your connection and try loading this page again.</p>
      <button className="button button-primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
