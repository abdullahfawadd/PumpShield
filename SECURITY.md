# Security

Report vulnerabilities privately to abdullahfawad.dev@gmail.com. Do not include production evidence or credentials in public issues.

Authenticated HTTP mutations verify Supabase Auth and the database command verifies current membership, role, tenant, station and transition authority. Authenticated clients can also invoke exposed RPCs directly, so SQL is the authoritative boundary. Recipient onboarding verifies the signed-in, confirmed email and explicit invitation choice before creating membership. Driver reporting uses a separate expiring bearer capability. Public API keys confer no owner privileges. There is no service-role key in the application runtime.

Business tables have RLS and no authenticated direct-write grants. Private security-definer functions use fixed search paths and operation-specific authority. The kiosk projection excludes prices, balances, stock volumes, calibration charts, and reconciliation results. Evidence objects are private, append-only and limited to image MIME types and 5 MB; storage policies permit authorized staff upload into their own actor/tenant path, and owner evidence review uses short-lived signed URLs. Browser-supplied MIME, GPS and capture metadata are not independent attestations.

The versioned `20261109115526_secure_domain_boundaries.sql` migration validates parsed numeric values and JSON numeric snapshots inside SQL and adds finite-value persistence constraints. It stops on existing invalid values rather than repairing financial or inventory data silently. It adds expiring, recipient-selected invitation acceptance/decline, preserving existing membership and revocation. Check the migration ledger before release. Apply missing migrations in order only once. Local tests do not prove it has been applied to a hosted project.

Security limitations: browser camera/location values are evidence, not trusted hardware attestations. Web clients can be modified. Human review, certified calibration and operational controls remain required. The amount privacy toggle masks presentation only; it is not an authorization boundary. Configure production SMTP, MFA policy, backup retention, incident monitoring and recovery drills before a business-critical rollout.

Prefer small reviewed pull requests. Dependabot proposes upgrades; CI validates changes before release. Never expose privileged tokens to pull request code.

The signed-in workspace stores the minimum station projection and queued field submissions in IndexedDB. AES-GCM uses a distinct nonextractable key per account and workspace, a random IV per record, and authenticated data that binds the record to its identity and storage location. The device key stays in browser storage so pending drafts can be recovered after a later sign-in. The application restores the latest authorized station offline for up to 24 hours. Sign-out and identity changes stop pending work and revoke the restoration lease. The account password is never persisted. A same-origin script or access to an unlocked browser can still use the device key. Use a managed device with a screen lock. Browser storage eviction can destroy unsynced records.

Previously saved passphrase vaults retain their PBKDF2-SHA256 key derivation and can be unlocked from the recovery page on the original browser. Their records are kept separate from the automatic queue.

New-account enrollment and password recovery require 15–128 Unicode code points; existing sign-in credentials are not normalized or silently changed. The local Auth configuration is staged at the same minimum. Hosted SMTP, leaked-password protection and MFA policy must be verified separately. Dashboard layout storage contains only versioned panel identifiers and ordering, scoped to actor/workspace/station; the amount privacy switch masks presentation and is not authorization.

The shared field submission path checks active membership, tenant and station, the original open shift, a 24-hour capture window, photo ownership and current financial limits. Stable request IDs and payload hashes reject conflicting replays. Owners can see the device capture time on recorded submissions. An offline draft does not approve credit. The service worker caches public shells and allowlisted static assets. Signed-in pages and private API responses stay out of this cache.

Driver links are bearer capabilities: share only with the intended driver, expire after 48 hours and can be revoked. The server stores token hashes and accepts reports only while a delivery is dispatched. Location, capture times and browser hashes remain client assertions, not hardware attestation.

## December 2026 review

[Isolated validation](artifacts/pumpshield-evolution/SECURITY.md) covers the parsed numeric boundaries, explicit invitation choice and generation-scoped device locking. The SQL harness exercises a new local database. It cannot certify hosted policy or identity configuration.

On reconnect, an unverified pass requires a vehicle check. A nozzle that becomes ineligible blocks submission. Changing an entered nozzle requires confirmation before the form discards its unsaved litres or photo. Existing encrypted drafts remain in the queue. Authorization remains in the server transaction.

Protect screenshots and diagnostics like the source records. Use synthetic records for browser QA. Never log a real vehicle pass, password, private evidence URL or driver capability.
