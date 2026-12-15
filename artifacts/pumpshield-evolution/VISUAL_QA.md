# Browser review · 15 December 2026

Open the [searchable gallery](gallery.html) and select a capture for native resolution. The [asset board](assets.html) separates the source artwork from screenshots. Review sheets cover [desktop](desktop.jpg), [narrow phones](mobile.jpg), [overview widths](widths.jpg) and [interaction states](extra.jpg).

## Results

| Evidence | Scope | Result |
| --- | --- | --- |
| [Browser matrix](browser-results.json) | 8 Owner views and 5 Munshi views × 8 widths × 2 themes, plus 6 authentication states | 214 unique captures, zero page errors, horizontal page overflows or visible inner width warnings |
| [Public routes](public-results.json) | Offline, recovery, password, invalid link, driver consent and login at 390 dark, 1366 light and 320 light | 18 checks, zero reported overflow or axe findings |
| [Interaction checks](interactions.json) | Both roles, including privacy, keyboard navigation, search, document review, connectivity changes and changed nozzle eligibility | 22 passed |
| [Initial diagnostic](first-audit.json) | Earlier sample retained for comparison | Contrast failures prompted changes to setup, routes and secondary screens |

Chromium viewports were 320×640, 360×800, 390×844, 430×932, 768×1024, 1366×768, 1440×900 and 1920×1080. The matrix includes axe scans of 54 states at 320 and 1440 with WCAG A and AA tags through 2.2. All returned zero violations in the final sample. Unscanned states have no issues field. This coverage cannot establish WCAG conformance.

Review included the entry page, shift close, account details, claim preview, navigation, recovery and driver screens plus contact sheets across sizes. The first review found duplicate close controls, weak privacy hierarchy and cramped dates. Later checks caught internal action widths at 768 and 1366. Removing unused rules exposed low contrast on dark tank labels at 320 and 1440. Owner overview and credit were rerun at all widths after that correction. After the illustration review, Owner overview, stock and credit were recaptured at every width. An interrupted run was resumed by role after a local navigation timeout. That retry exposed a separate late-response defect during offline fill entry. The final test suite holds back a successful context response, takes the browser offline, then releases it and checks the offline indicator. Both device preparation and queued posting now recheck the browser's connection on completion. See the [critique](DESIGN_CRITIQUE.md).

## Local reproduction

Install project dependencies following the [README](../../README.md). Use three PowerShell terminals at the repository root. Start the loopback fixture in one.

```powershell
node artifacts/pumpshield-evolution/fixture.cjs
```

In another shell, use only synthetic credentials for the development server. Close that shell when finished.

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:4881'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'synthetic-test'
npm run dev -- --hostname localhost --port 3881
```

Run the following in the third shell. The scripts overwrite local results. Set PS_BROWSER to the executable path if Chromium lives outside the Playwright cache.

```powershell
$d = 'artifacts/pumpshield-evolution'
npm install --prefix "$env:TEMP/psqa" playwright axe-core
$env:NODE_PATH = "$env:TEMP/psqa/node_modules"
& "$env:TEMP/psqa/node_modules/.bin/playwright.cmd" install chromium
node "$d/browser.cjs" full
node "$d/interactions.cjs"
node "$d/public.cjs"
node "$d/assets.cjs"
python -m pip install Pillow
python "$d/gallery.py"
```

Stop both local servers after testing. Check the JSON for violations as well as process exit codes. Keep synthetic results separate from real station data.

## Limits

The authenticated harness bypasses CSP in its isolated browser context to allow the fixture and injected audit tools. The application policy is unchanged. Browser checks hid the Next development indicator for screenshots, requested reduced motion and blocked off-site traffic. WebGL was disabled for the matrix. Live map rendering, delivery of email, real camera and location permission prompts, WhatsApp handoff, iOS Safari and production persistence remain unverified. Public driver data was intercepted. The development browser reported cumulative script transfer of 1,187,888 bytes on desktop login and 2,528,102 on first Owner overview. These include development tooling. Measure production loading and responsiveness separately.
