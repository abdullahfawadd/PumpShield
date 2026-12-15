# PumpShield workspace guide

Current branch design · 15 December 2026

[Role walkthrough](../artifacts/pumpshield-evolution/UX_WORKFLOW_AUDIT.md) · [Visual review](../artifacts/pumpshield-evolution/VISUAL_QA.md) · [Gallery](../artifacts/pumpshield-evolution/gallery.html) · [Asset sheet](../artifacts/pumpshield-evolution/assets.html)

## Navigation and access

The station switcher, sync control and Owner privacy switch share the header. The side rail collapses on desktop. Phones have labelled bottom navigation and a drawer for less frequent actions. Workspace, station and allowed record identifiers follow browser history. Owner modules stay out of the Munshi navigation and server role checks protect data independently.

The Owner overview starts with the shift, reviews and deliveries ready for physical receipt. Select a fuel grade to see tank readings and open the source shift. Use the sales chart's keyboard controls or underlying shift records. Customization stores panel order and visibility on the device. Blank dates never imply zero sales.

Munshi Home shows shift status, arrival counts, a parchi shortcut and individual incoming trucks. Opening an arrival keeps evidence, seal checks, approval and physical decant separate. On the shift register, a filter that hides the open row retains a close action. Verified and awaiting-review records are clearly distinguished.

## Inputs and feedback

Use the shared button, labelled field and dialog components. Preserve native required fields, units and error text. Return focus after closing dialogs. Search states should explain an empty result and offer a reset. For irrevocable actions, identify the affected record and explain the effect before confirmation. Closing a shift requires checking its evidence. Changing the pass resets unsaved fields and invalidates earlier capture completions.

## Data and drawing conventions

The [theme definitions](../src/app/workspace-appearance.css) cover System, Light and Dark. Signal Blue indicates an action or selected item. Teal and slate differentiate grades. Warnings and errors include text. Graphics use the station's saved records. The horizontal comparison scales expected and actual quantities from a common zero. The tank fill shows volume percentage, so operators must use a certified dip chart for conversion. Invalid quantities remain unavailable. Over-capacity amounts are reported explicitly.

Document search covers recent approved claims and fills alongside current statements. The day filter follows approval or fill time in Karachi. A fresh PDF may differ from an earlier preview when a ledger changes.

## Offline and tracking

Offline access depends on preparation in the same browser. A device can queue evidence during loss of connectivity. On reconnect, preserve eligible nozzle values and block mismatches. Server checks remain authoritative. The older passphrase path is for recovery. Never remove device storage as part of a visual refresh.

The map uses provider attribution, a reported GPS trail and a locally bundled worker. Driver location sharing requires consent. The link can expire or be revoked. The map and photo capture still need testing on field hardware.

## Maintenance

Keep module layout near the responsible component, including the [task styles](../src/app/flows.css), [record styles](../src/app/records.css) and [overview](../src/app/station-overview.css). Update screenshot evidence after changing layout. The older design reviews and files under review/ are historical evidence.
