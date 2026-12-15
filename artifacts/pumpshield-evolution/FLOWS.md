# Field and owner workflows

## Reconnaissance
The historical workflow matrix documents a scanner launch and malformed input, leaving valid matches and offline posting untested. The current vehicle form has an additional problem. When disconnected without a lookup result, it passes a null grade to nozzlesForFuelGrade, which returns an empty list. This disables capture despite prepared-device support in workspace-offline. The dedicated offline terminal already allows drafts using station nozzles and delegates validation to replay. A later lookup can also overwrite a more recent scan. The pass code remains on screen after verification.

The delivery board and detail already enforce separate arrival, approval and stock actions. Detail omits submitted chamber readings and stage times. Missing allowance, shortage and claim become zero. Invoice litres are rounded to whole litres on the board. The shift register and review show different evidence across breakpoints, the baseline lock has no nozzle preview, and the close form rounds readings while using a more precise minimum. Account payment omits the account name. A disabled vehicle can still expose its QR in the card.

## Prompt A
Turn every form into a wizard and add clearance estimates for faster dispensing.

## Challenge
Wizards hide cross-checks on small screens. A balance snapshot cannot authorize credit, and Munshi has no financial ledger. Preserve the existing transaction boundaries, manual approval warning, prepared device rules, request IDs and server-side credit, shift, grade, and evidence checks. Never infer a missing reading or introduce a saved credential URL.

## Approved revision B
Use focused, task-specific sections in existing dialogs. Show known milestone times and chamber readings for owner review, use explicit unknowns and retain separate confirmation steps. Show opening nozzle relationships and key cash figures together. Mark over-tolerance values in text. Name the account for payment and authorization and show masked available credit using the current privacy formatter. Keep disabled pass credentials hidden. Collapse scan controls on positive identification and request a physical match before posting. Keep a manual fallback, reject stale lookup results and offer same-station nozzles only for unverified offline drafts. Check disconnected, unsupported grade, stale station, valid and mismatched grade paths using synthetic data. Inspect wrapped content, status text, keyboard and credential visibility in browser QA across 320px and desktop. Keep preexisting SQL and API ownership. The root review records browser and production gates.

## Implementation and review
- Dispatch now keeps both proof methods mounted. Only the selected fieldset participates in validation and form data, preserving a typed dip or selected file when an operator changes the method. The load, seal and driver sections have separate headings.
- Delivery actions identify their vehicle for screen readers. Stage history uses actual recorded dates. Owner review exposes submitted chamber dips and missing claim or shortage results no longer show a false zero. Approval explains that stock posts separately. Receipt names the vehicle and receiving tank. Revocation prompts receive the delivery reference.
- Shift opening previews recorded nozzle readings and tank relationships. Closeout identifies the shift, source tanks and photo progress. Owner review compares expected, actual and variance in the same layout used for credit, and names out-of-tolerance values in text. The register includes the cutoff on desktop.
- Payment identifies the account and requests verification. Credit summaries respect the existing privacy formatter. Disabled vehicle cards no longer expose a QR toggle. Credential canvases have text alternatives.
- Parchi hides unneeded fields until the credential stage is complete. A successful lookup shows the vehicle and grade, with a required physical match checkbox. The scanner clears a stale invalid-QR message on successful decoding. The offline draft path parses the pass, names the available fuel grades and clearly identifies the unverified state. A reconnect requires verification before an online submit. No client credit calculation was added.

## Review C and refinement D
Independent security review flagged that changing a matched pass could retain a prior quantity or capture completion and that offline typing could clear work. Revised the prompt to scope the unsaved form to a pass, reject stale completions and block changes while posting. Keep the same request ID for retries and preserve offline entries through reconnect until the operator checks the vehicle. The implementation now keys the fill, guards asynchronous completions and uses the shared ActionForm busy callback. Changing the pass explicitly warns about loss of this unsaved fill. Existing queued records are untouched.

## Checks
The first focused test run exposed that the Vitest configuration did not resolve the Next alias from the new helper. After switching to relative imports, all four tests across tests/parchi-nozzles.test.ts and tests/fuel-grades.test.ts passed. These cover grade matching, missing mappings, cross-station data and offline availability. Scoped ESLint completed without findings on the workflow files. Hardware camera, physical pass scans, recoverable errors while actual evidence is uploading and a real financial replay remain outside these unit tests. Consult the central visual QA and gate reports for additional results.
