# PumpShield production readiness

## December 2026 branch

The interface and workflow update targets the existing Vercel project. See [checks and gaps](../artifacts/pumpshield-evolution/ACCEPTANCE_SCORECARD.md). No additional migration was introduced.

Before a production rollout, check the target migration ledger, confirm role-scoped access with disposable Supabase users, exercise camera and location permissions on field devices, verify retained queues across an installed-app update and inspect privately served documents. Confirm real email delivery and backup restoration separately. Never clear pending drafts. A passing fixture run alone cannot authorize deployment.

## Historical hosted review

Reviewed 29 November 2026 PKT. This record covers the existing hosted Supabase project and the proposed dispatch release. Hosted checks read project metadata and aggregate catalog results.

## Hosted findings

| Control | Observed | Release work |
| --- | --- | --- |
| Project availability | Healthy in Mumbai, PostgreSQL 17.11 | Monitor database, Auth, Storage and application availability independently. |
| Tenant data | All 20 public tables had row-level security enabled | Keep the two-workspace SQL regression tests in CI. Re-run advisors after each hosted migration. |
| Private files | Two private buckets and zero public buckets | Back up the object bytes independently. Include the private dispatch bucket when the release creates it. |
| Database backups | The Management API listed zero available backups. PITR was disabled. | Establish a verified daily off-site backup or enable and verify managed recovery on an eligible plan. Keep a separate copy of evidence objects in either case. |
| Database connections | Direct Postgres TLS enforcement was disabled. One unencrypted and four encrypted client backends were observed in one snapshot. | Identify the connection owner without recording query text or credentials, verify supported clients with certificate validation, and coordinate enforcement. Supabase HTTPS APIs enforce TLS independently. |
| Supabase Auth | Security Advisor reported leaked-password protection disabled | Enable it on an eligible plan. Verify confirmation, password recovery, and a supervised owner MFA rollout from a test account. |
| Query performance | Performance Advisor reported 23 foreign keys without covering indexes. Statement metrics were available. | Prioritize measured hot paths and foreign keys exercised by retention cleanup. Check query plans before widening indexes. The new release indexes arrival evidence, void actors and tracking credential joins. |

References

- [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod)
- [Supabase database backups and PITR](https://supabase.com/docs/guides/platform/backups)
- [Supabase database TLS enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)
- [Supabase password security](https://supabase.com/docs/guides/auth/password-security)
- [Foreign-key index advisory](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys)

## Backups and isolated restore

1. Provision an encrypted backup destination outside the PumpShield project. Restrict writes to the job identity and restore access to named operators. Keep encryption keys in a separate managed vault. Use a versioned or retention-locked destination so compromised application credentials cannot delete backups.
2. Back up database roles, schema and data with the supported Supabase CLI or managed backups. Verify the documented treatment of Auth and Storage metadata for the selected method. Maintain the provider-side configuration separately, including redirects, email settings, network controls, required secrets and bucket MIME policies. Do not put customer rows or credentials in Git or CI artifacts. [Supabase CLI backup and restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
3. Copy private objects from `evidence`, `tank-calibrations` and, after deployment, `dispatch-proofs`. Confirm the actual bucket list before configuring the job. Record each batch time, object count, byte count and SHA-256 manifest in restricted storage. Publish a redacted execution summary and fail the job if an expected bucket, object or database section is missing. Database backups contain Storage metadata and do not contain the object bytes. [Supabase database backups](https://supabase.com/docs/guides/platform/backups)
4. Start with a proposed recovery point objective of 24 hours and recovery time objective of four hours. Treat these as targets until a restore demonstrates them. Alert when a verified backup is more than 26 hours old or either copy fails. Retain daily copies for at least 14 days subject to the customer's retention agreement and storage capacity.
5. Restore roles, schema, application data and private objects to an isolated Supabase project with outbound email suppressed. Recreate object ownership and policies where the supported restore tool requires it. Compare counts and object hashes with the backup manifest, check Owner and Munshi authorization, and download one object from each private bucket. Record effective recovery point and elapsed recovery time. Repeat after material schema or Storage policy changes.
6. Verify the restore in an isolated app deployment before planning any production cutover. Preserve the current environment until a recovery decision is made. Open an incident for missing documents, inconsistent stock, duplicate receipts, or cross-workspace access.

## Dispatch release controls

- The database locks the delivery during archive, void, audit and receipt operations. Archived and voided deliveries do not post inventory. Linked dispatched indents become approved and available for a replacement delivery.
- Owner-only commands enforce role and workspace server-side. Assigned Munshi users can read relevant dispatch proof but cannot replace it or use owner actions. Guest driver access is limited to a short-lived trip link. The owner can revoke a link or resend its current UUID before arrival. Link retrieval is authenticated, excluded from the dashboard payload, and backed by a private database table. Incoming guest calls compare hashes.
- The browser camera opens a video stream with a preference for the rear-facing camera. Date, time in PKT, station name and GPS accuracy are visible on the exported image. Resolve physical seal and sensor concerns with the station's inspection procedure. Browser evidence cannot provide hardware attestation.
- An OGRA result reflects the inputs entered by the owner and the recorded stock at the selected station. Review the official revision and supplier cutoff before placing an indent.
- Before release, confirm recoverable backups, exercise the combined app and SQL migration in a staging environment, and test including native mobile camera, WhatsApp hand-off, 45-second GPS cadence and no coverage. Coordinate app and database rollout because new dispatches require a challan and seal serials after the migration.

## Verification performed

| Surface | Evidence | Remaining coverage |
| --- | --- | --- |
| Unit and build | Type checking, lint, production compilation, and 70 unit tests passed. The production dependency audit reported zero advisories. | Repeat after dependency or release-candidate changes. |
| Database | Applied all migrations and passed seven suites in disposable PostgreSQL with simulated Auth and Storage schemas. Covered stock posting, tenant boundaries, role checks, both dispatch proof modes, driver-link invalidation, stop detection, evidence reuse and offline replay. | Run the same SQL in CI on PostgreSQL 17 and exercise the hosted Storage and Auth interfaces in staging. |
| Owner browser | Signed in to Design Lab through the local build. Checked tank selection, mobile containment, positive and negative price scenarios, the PDF multipart body, tracking actions, the arrival seal gate, archive confirmation and void reason. | Complete each write against the staging database with a synthetic station. |
| Munshi browser | Signed in to Design Lab and visited overview, deliveries, shifts, credit, operations, documents and settings. Confirmed Owner-only dispatch and order controls were hidden. | Perform supervised task completion with native camera and an intermittent mobile connection. |
| Driver browser | A mobile Chromium session with simulated GPS verified consent, the 45-second cadence, km/h conversion, stopping on the arrival response and anonymous denial for private proof and sharing endpoints. | Run a physical trip on iOS and Android and verify the WhatsApp hand-off with the assigned driver. |
| Visual review | Inspected signed-in desktop and mobile screenshots. The dark projection heading contrast was corrected after inspection. Final CSS palette pairs measured 8.03:1 or better for the checked text and decision states. | Visit device-specific layouts and permission dialogs on real iOS and Android devices. |
| Hosted recovery | Queried hosted backup inventory without writing data. | Configure the destination and verify a recovery drill with database data and private object bytes. |
