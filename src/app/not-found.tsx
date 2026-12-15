"use client";
import { Brand } from "@/components/brand";
import { useWorkspaceAppearance } from "@/lib/workspace-appearance";
import Link from "next/link";
export default function NotFound() {
  const theme = useWorkspaceAppearance();
  return (
    <main id="main" className="station-message" data-workspace-theme={theme}>
      <Brand />

      <h1>Page not found</h1>
      <p>Return to your workspace to continue.</p>
      <Link className="button button-primary" href="/app">
        Open workspace
      </Link>
    </main>
  );
}
