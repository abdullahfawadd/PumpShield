# PumpShield

PumpShield helps a fuel-station **Owner** review deliveries, stock, cash, credit and staff access. A **Munshi** records field evidence, shift readings and digital parchis for the assigned station.

[Workspace guide](docs/workspace-design-refresh.md) · [Screenshot gallery](artifacts/pumpshield-evolution/gallery.html) · [Assets](artifacts/pumpshield-evolution/assets.html) · [Verification](artifacts/pumpshield-evolution/ACCEPTANCE_SCORECARD.md) · [Change log](CHANGELOG.md)

[Open PumpShield](https://pumpshield-seven.vercel.app) or [browse all 214 synthetic screen captures on GitHub](artifacts/pumpshield-evolution/README.md). The hosted application follows the production deployment of main.

## Local development

Use Node.js 24, npm and a dedicated development Supabase project. For a new checkout, copy the example environment file and supply the project's URL and publishable key. Preserve any existing local settings.

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` before starting Next.js. Keep privileged credentials outside the client. Apply the ordered migrations under [supabase/migrations](supabase/migrations) to the development project and configure Auth redirect URLs. The app uses Next.js 16, React 19, TypeScript, Tailwind 4, Radix, Tabler and Supabase Auth, PostgreSQL and Storage. The dev and build hooks copy the installed MapLibre workers and license to the ignored public directory.

Open [the local app](http://localhost:3000). Sign in with a confirmed account and explicitly create a workspace or accept an invitation. An Owner adds a station, calibrated tanks, nozzle baselines and effective fuel prices before inviting staff. Verify price and thermal coefficient independently for Petrol, Diesel and High Octane.

## Daily operations

| Task | What to do |
| --- | --- |
| Start a shift | Review current counters and tank mappings. Open the shift to lock its baseline. |
| Receive a delivery | Match vehicle, challan and seals, capture readings and submit evidence. Owner approval and physical decant are separate actions. Only decant posts stock. |
| Record a parchi | Verify a vehicle pass, confirm plate and grade, then select the nozzle and capture litres and evidence. Server checks determine whether the fill posts. |
| Close and review | Submit actual readings, cash and POS evidence. Investigate flagged differences against the saved shift. |
| Check stock | Select a tank to see its last reconciliation and nozzles. Follow the tank record to inspect capacity, update time and calibration. These are recorded values. |
| Manage station work | Use assigned case, indent, maintenance and handover records. Acknowledging a briefing leaves cash and inventory unchanged. |
| Review documents | Search recent claims and fills or open a current statement. Source and generation dates are separate. Use the PDF for printing. |

The installed shortcut opens `/app`. On a trusted, screen-locked device, open the assigned station online and check sync readiness. Offline access lasts up to 24 hours. Parchi, arrival and shift-close drafts are encrypted in that browser. Reconnect with the app open, check the queue and resolve flagged items. Signing out blocks offline restoration. Preserve unsent work and use the same account and browser for recovery.

Driver links expire and can be revoked. Location reports require consent, coverage and an open page. Maps retain their provider attribution. WhatsApp and SMS open a composer. There is no automatic delivery, OCR or continuous hardware telemetry.

## Verification

```powershell
npm run lint
npm run typecheck
npm test
npm audit
npm run build
```

Use a disposable PostgreSQL container for the seven SQL suites. The harness creates a test database with fixture Auth and Storage schemas and applies all migrations. It writes logs under `output/`.

```powershell
docker run --name pumpshield-redesign-validation --network none -e POSTGRES_HOST_AUTH_METHOD=trust -d postgres:17-alpine
python scripts/test-database.py
docker stop pumpshield-redesign-validation
docker rm pumpshield-redesign-validation
```

Use that name only for a new disposable container. The [browser review guide](artifacts/pumpshield-evolution/VISUAL_QA.md) describes isolated synthetic testing. Do not use customer records for acceptance tests.

## Project map

- [Agent instructions](AGENTS.md) and [security boundaries](SECURITY.md)
- [Design decisions](docs/design-references.md) and [brand sources](public/brand/SOURCE.md)
- [Release checks](docs/production-readiness.md), [roadmap](docs/product-roadmap.md) and [email configuration history](docs/email-delivery-2026-11-10.md)
- [Workflow review](artifacts/pumpshield-evolution/UX_WORKFLOW_AUDIT.md), [iteration history](artifacts/pumpshield-evolution/PROMPT_HISTORY.md) and [original audit](artifacts/pumpshield-audit/README.md)

GitHub Actions runs application, dependency, access-boundary and database checks. Review the target Supabase project's migration state before release. A push can trigger Vercel builds. Deployment requires separate authorization.
