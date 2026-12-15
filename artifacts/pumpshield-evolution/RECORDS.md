# Records and field review · 14 December 2026

## Inspection

At 6b4805e the library searches delivery vehicles but omits the vehicle on fuel receipts. The preview pairs a location with an unlabeled day and month. The report endpoint substitutes the present time for missing source data. A statement includes its own timestamp, separate from the one produced by the PDF writer. A failed load of older work events retries from the beginning. “All statuses” excludes cancelled records. A handover can be acknowledged with no explanation of its scope.

The standalone queue counts review cases as pending even though Sync excludes them. Selecting the current draft tab resets it. Changing delivery can lose images and carry over uncontrolled inputs. The contractor can revoke a link in one click, and a previously fetched link can stay visible after expiry. The driver page shows no loading status.

## Draft

Make recent documents searchable and printable, add timelines and guard actions for field staff.

## Challenge

Never imply a complete archive. Account creation, approval, filling and report generation are different events. A client clock cannot establish a document’s origin. Printing a portal can leak unrelated workspace content. Prefer the existing private PDF endpoint. Acknowledging a briefing records no transfer. An offline draft is unsafe if an old image or measurement follows a different delivery. Review cases require explicit rechecks. A driver link is a bearer credential.

## Approved specification

1. Scope records to the station, join receipts to known vehicles by account and ID, display PKT dates including year, preserve unavailable times, support date filtering with clear recovery, and distinguish on-demand statements. Open the server PDF for printing. Retain no-store and existing access checks. Test date rollover, missing values, PDF pagination and private report responses.
2. Make cancellations discoverable and deliberate. Show work stages and the acting person in a wrapping timeline. Preserve older-event cursors on retry. Explain handover acknowledgement and cancellation before submission. Keep transition commands unchanged.
3. Distinguish pending and review counts, announce connectivity, and prevent accidental context switches from reusing drafts or clearing values. Retain encryption, lock and sync behavior. Confirm revocation, label the actual expiration, hide inactive links and describe the last GPS report accurately.
4. Check narrow controls, long IDs, semantic colors and status announcements with the shared visual review. Use deterministic synthetic tests for record formatting. Hardware GPS, physical printing and production data remain outside this review.

## Results and second pass

The document library filters approvals and fills by station day and explains when current statements are excluded. Document previews label the source and generation separately. PDF output aligns PKR amounts, labels record QR codes and uses a darker blue print palette. Unsupported PDF scripts retain the prior code-point disclosure. Printing opens a newly generated PDF in the browser. A changing ledger can therefore differ from its earlier preview.

Work history now has dated timeline markers and cursor-preserving retries. Status choices explain cancellation exclusion. The handover and cancellation forms describe their effects. The offline terminal separates review and pending counts. While photos encode, task and delivery switching are disabled. Unsaved form switches require explicit discard and reset the old form, seals and images. Saved encrypted drafts are untouched.

Second review found a polling race where a late tracking read could restore an older session. Only the latest read now updates the panel. Link display requires a matching active session and successful read. Owner revocation requires a named confirmation. Driver feedback covers checking the link and waiting for GPS, with no background-sharing promise.

Six tests passed across report-pdf.test.ts and report-time.test.ts including PDF pagination, Unicode fallback, missing dates and Karachi New Year rollover. Two more passed in document-preview.test.ts with mocked database reads, confirming no-store, missing or unapproved record responses and separate timestamps. These are handler tests, not RLS proof. Browser and full-project results belong to the shared verification log. Direct GPS, physical printing, camera use and screen reader behavior remain unverified here.
