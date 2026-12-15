# PumpShield • product direction

An Owner should be able to move from a variance to the source shift or arrival without losing station context. A Munshi should identify the right vehicle, nozzle or incoming truck before entering a measurement. Reconciliation, authorization and physical receipt are different events. The UI describes the last saved record and never certifies physical stock.

## Design decisions

The historical [audit](../pumpshield-audit/README.md) covers an earlier application. Its [role matrix](../pumpshield-audit/02-route-and-workflow-matrix.md), [visual evidence](../pumpshield-audit/03-visual-audit.md), [comparison research](../pumpshield-audit/04-competitive-research.md), [three concepts](../pumpshield-audit/05-design-directions-and-colors.md) and [inventory](../pumpshield-audit/06-component-inventory.md) remain references. The [mega prompt](../pumpshield-audit/IMPLEMENTATION_MEGA_PROMPT.md) predates the current allowlisted workspace URL model and the security migration. The old green palette and separate prototype controls were discarded. Preserve the working Radix dialog foundation and the application's button variants.

- [Linear's redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) informed compact navigation and consistent alignment. [Stripe's patterns](https://docs.stripe.com/stripe-apps/patterns) informed record context and clear transaction actions.
- [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [Meta's accessible components](https://engineering.fb.com/2020/07/30/web/facebook-com-accessibility/) and [Vercel guidelines](https://github.com/vercel-labs/web-interface-guidelines) informed native controls, status text, visible focus and keyboard tests. Vercel's web-design-guidelines skill and its pinned rules were downloaded to a temporary review directory. The rules matched the published SHA-256. No UI kit was installed.
- [OpenAI UI guidance](https://developers.openai.com/plugins/concepts/ui-guidelines) informed limiting visuals to useful interactions. The navigation simplicity of [Cognition](https://cognition.com/) was a reference for limiting field shortcuts. Meta's corporate site required login, so its engineering article was used.

## Visual contract

Geist for hierarchy and labels, tabular numerals for changing quantities. Graphite #171A20, secondary #566172, cloud #F6F7F9, surface #FFFFFF, primary #2057D6 and selected #EAF1FF. Dark canvas #101216, surface #171B22, raised #202631, text #F6F7F9 and signal #8AB4FF. Semantic success, warning, info and error pairs live beside these tokens in workspace-appearance.css. Use small radii on controls, a 10 px workspace surface radius, visible focus and restrained transitions. Chart series use blue, slate and teal, with written grade names. The diagram is a volume indicator, not a calibration curve. Electronic pass illustrations are intentionally unscannable.

## Asset inventory

The former green forecourt, tanker cutout, glass artwork, mark bitmap and Flowing gallery media were removed from the delivery tree after tracing references. Their provenance remains in the Git history at 6b4805e. The authentication page uses the new 68,898 byte WebP studio model. The P-shaped shield is shared across the inline brand, SVG mark, favicon and 192/512 px PWA icons. The app draws dispensers, a tanker, pass and device with blue enamel, layered metal highlights and filled silhouettes. TankSection renders each selected record. MapLibre distribution files, truck marker, Leaflet fallback, attribution and QR generation stay independent. Offline shell cache v12 refreshes public assets without modifying IndexedDB.

## Boundaries

Stay within the modular monolith. Read role-scoped projections, retain authorization and commands on the server, never put sensitive payloads in URLs and preserve local drafts across recoverable failures. The test server in this directory is synthetic and loopback-only. No live workspace, tracking session or customer account is needed to view the gallery.
