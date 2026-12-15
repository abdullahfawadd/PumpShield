# Independent domain and security review

Reviewed on 14 December 2026 against `6b4805eac78a83661cbeffd5839b2deae3a340f4` and the local workflow changes. The older assessment described `fa0c032`. Its three findings already have source fixes. No new migration or role change was needed.

## Database evidence

Ran `scripts/test-database.py` twice in separate disposable PostgreSQL 17.12 containers with networking disabled and no ports, host mounts or hosted credentials. Each run used a temporary copy of the harness and SQL files to preserve previous evidence. Fixture Auth and Storage tables, 16 migrations and all seven regression suites passed in both runs. Confirmed `plpgsql.check_asserts` was on after loading PL/pgSQL. Both containers were removed after the runs.

The first review found a misleading success in the empty join test. Its malformed JSON could fail before reaching the command. Replaced the input at `tests/security-boundaries.sql:35` with a valid empty JSON object. The second run exercised that correction. The tested file matched the working tree by SHA-256 (`16d571d153e05434c0aee672cf3b7d9775e7813ed05ea5a5c8cdf4a79dae405b`).

| Suite under tests/ | Examples exercised |
| --- | --- |
| database.sql | Tenant and role restrictions, driver-link rotation, approval before decant, single posting, credit ceiling, cash and stock reconciliation |
| operations.sql | Case progression, handover restrictions, stale transitions, cross-workspace access, history protection |
| field.sql | Offline financial projection, evidence identity, request replay, closed shifts, revocation |
| security-boundaries.sql | Non-finite numbers, failed close atomicity, recipient choice, decline, expiry and idempotent acceptance |
| high-octane.sql | Three-grade lifecycle |
| tank-setup.sql | New tank and calibration behavior |
| dispatch-manifest.sql | Proof scope, separate seal and measurement evidence, retry, archival, tracking termination and voiding |

## Historical findings

1. Migration `20261109115526_secure_domain_boundaries.sql` casts and checks the parsed numeric value, checks numeric JSON contexts and adds storage constraints. The suite also checks the old nozzle baseline, tank stock and shift status after rejected commands.
2. `src/app/app/page.tsx` reads dashboard and onboarding. The recipient chooses a specific invitation in `workspace-onboarding.tsx`. The SQL command verifies identity and station, and workspace creation requires explicit intent.
3. `use-offline-terminal.ts` invalidates the active generation on lock, clears in-memory state and checks leases after awaited reads before adopting a session. `src/lib/offline-lifetime.ts` checks both session identity and generation. The workspace queue and the older device vault are separate code paths.

## Device and parchi checks

Vitest 4.1.12 passed 22 tests in six files in 11.76 seconds. Ran the installed `node_modules/vitest/vitest.mjs` directly with `--maxWorkers=2` and the `offline-lifetime`, `offline-sync`, `trusted-device`, `workspace-device`, `command-contract` and `parchi-nozzles` tests. This includes cancellation across pending cryptography and IndexedDB activity. It does not simulate a physical device shutdown.

Independent UI code review identified that an intentional pass switch could leave the previous unsaved litre value mounted or accept a late camera completion. The revised parchi form keys the fill against pass changes, checks the capture generation, and holds pass controls during submission. Recheck pass switching, rejected requests and offline reconnection in a browser. The nozzle tests cover station and grade filtering, not camera lifecycle.

## Review boundaries

The database harness does not exercise hosted Auth, object upload HTTP behavior, deployment policies, physical camera/GPS, third-party messaging, or browser storage eviction. Private document routes read through a user-scoped server client. Keep the service worker restricted to public assets and offline shells. A UI match only identifies a vehicle. The server still decides shift, grade, credit, evidence and posting validity.
