<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## PumpShield working guide

Read [README](README.md), [security boundaries](SECURITY.md) and [the workspace guide](docs/workspace-design-refresh.md). Check Git status before editing. Preserve local changes, existing audit evidence, pending drafts and the generated Next.js block above.

### Architecture

- Keep the modular monolith. App Router pages and HTTP handlers live in `src/app`. The server reads authenticated, role-scoped Supabase projections. SQL owns authorization, balances, posting and transaction invariants.
- `workspace.tsx` composes role navigation and station modules. Reuse `src/lib/workspace-navigation.ts` for allowlisted state. Keep tokens, signed URLs, evidence and financial payloads out of navigation and logs.
- Use existing form and dialog primitives. Write display-only calculations in tested helpers. Preserve standalone page and dialog theme scopes. Use `workspace-appearance.css` for semantic colors, `station-overview.css` for dashboard layout, `flows.css` and `records.css` for task-specific presentation.
- Keep the P-shaped shield, app icons and manifest aligned. Regenerate the [asset sheet](artifacts/pumpshield-evolution/assets.html) with `node artifacts/pumpshield-evolution/assets.cjs` when changing the drawings. Avoid restoring retired media.
- For offline shell changes, check the cache version and public allowlist in `public/sw.js`. Never cache signed-in HTML, API responses, evidence or bearer links. Never clear a device vault to fix a UI problem.

### Review and validation

Run the application checks in README. For schema, authorization, invitation, evidence or replay changes, exercise isolated SQL suites and test denied paths. Check both roles, light and dark modes, keyboard, narrow layouts and reconnect behavior. Store clearly labelled synthetic evidence separately from historical captures. Distinguish fixtures from live integrations and local changes from published changes. Do not change hosted records, send messages, push or deploy without authorization.
