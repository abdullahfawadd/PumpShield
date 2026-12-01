# PumpShield workspace design refresh

The Owner overview groups shift actions, sales, tank stock, receiving and recent work. Tank readings and sales link to the saved shift that explains them. Munshi’s home screen leads with station tasks and has a dedicated delivery register one tap away. The desktop sidebar can collapse to an icon rail and remembers the device’s preference. The phone drawer and bottom navigation retain labelled actions.

The station selector and device sync live in the top bar. Queued records, sync failures, offline readiness and manual refresh are available from the sync control. Synthetic records still carry the Design Lab label. Document lists, delivery filters and shift registers keep their primary controls near the records.

## Design references

| Reference | Decision in PumpShield |
| --- | --- |
| [Samsara platform design](https://www.samsara.com/blog/meet-the-new-samsara-platform-experience) | Keep the active destination visible when the sidebar is collapsed. Give the recovered space to operational records. |
| [MyGeotab asset management](https://support.geotab.com/help/mygeotab/managing-users-and-vehicles/asset-setup-and-management/assets) | Give exceptions a visible place when they need attention. Link the summary back to the source record. |
| [Fleetio work order overview](https://help.fleetio.com/en_US/maintenance/work-order-overview) | Use record status and next action to organize lists and filters. |
| [Electronic Cargo on Dribbble](https://dribbble.com/shots/26678832-Electronic-Cargo-App-Logistics-Mobile-Dashboard) | Use restrained color and give each delivery one focal action and a compact progress summary. |
| [Fleet Management System on Behance](https://www.behance.net/gallery/189812717/Fleet-Management-System/modules/1073410189) | Reorder information for the phone, with a vertical ledger and readable stock or sales figures. |
| [Astryx accessibility checklist](https://github.com/meta/astryx/wiki/Accessibility-Checklist) and [axe-core](https://github.com/dequelabs/axe-core) | Check contrast pairs, selected states, keyboard focus and accessibility names in the rendered app. |
| [Emil Kowalski’s design skills](https://github.com/emilkowalski/skills) and [Julio’s design skills](https://github.com/juliobsz/skills) | Review the interface in a browser and keep motion limited to changes in state. |

## Daylight contrast

| Text | Surface | WCAG contrast |
| --- | --- | --- |
| `#13221e` | `#fff` | 16.47:1 |
| `#465d54` | `#eef1ef` | 6.25:1 |
| `#fff` | `#13483c` | 10.40:1 |
| `#13221e` | `#d9eea6` | 13.12:1 |

The app draws stock and performance graphics from recorded data and reuses the original tanker illustration in the delivery view. The product’s sign-in artwork and measured-stock, receiving and reconciliation rules are preserved.

## Station workflow iteration

The overview pairs review and receiving counts with the current shift. Receiving opens its filtered register. Tank tiles expose capacity and the related reconciliation, and sales retain daily figures and explicitly show gaps in loaded dates. The interface now uses individually imported Tabler icons, including a delivery truck, reconciliation clipboard, receipt, document certificate, and half-full fuel mark. [Tabler Icons](https://github.com/tabler/tabler-icons)

The mobile price, access, and fuel-fill ledgers retain each field and action in a stacked row. The location form accepts typed coordinates if a map tap or geolocation is inconvenient. Fuel price and work due-time inputs use PKT. Cancelling an invitation has its own review step. Station Work exposes assigned, overdue and closed filters and starts with the available next action.

| Additional reference | Application |
| --- | --- |
| [Veeder-Root THE PLUS VIEW](https://www.veeder.com/us/automatic-tank-gauging-products/tls-450plus-automatic-tank-gauge/remote-connectivity-options-tls4xx-series-atg) | Show recorded tank volumes and reconciliation freshness together. |
| [RonDesignLab StreamLogic](https://dribbble.com/shots/27200805-StreamLogic-Industrial-Dashboard-Smart-Pump-Monitoring-UI) | Use a compact workload row above stock and reporting. |
| [RonDesignLab Luma sales dashboard](https://dribbble.com/shots/27902475-Luma-Sales-Performance-Analytics-Mobile-App-UI) | Keep date and fuel filters beside the sales display. |
| [Q Industrial on Awwwards](https://www.awwwards.com/sites/q-industrial/) | Use dark industrial surfaces around the operational visual and lighter surfaces around records. |
| [GitHub Primer data visualization](https://primer-docs-preview.github.com/product/ui-patterns/data-visualization/) | Keep readings and dates explicit and preserve the daily data ledger. |
| [Chrome responsive-table guidance](https://github.com/GoogleChrome/modern-web-guidance/blob/main/skills/modern-web-guidance/guides/ui-atoms/responsive-table.md) | Preserve column associations and visible field labels as records reflow. |

The updated ink `#112820` measures 15.58:1 on white. Secondary text `#435950` measures 6.75:1 on the warm station surface `#f1f3ed`. White text on action green `#154838` measures 10.42:1.

## Tank and sales visualization

The earlier workspace used a warm off-white canvas, evergreen navigation and green actions. The tank cards share a proportional scale and display recorded volume, capacity and fill percentage. Selecting a tank shows available capacity and opens the relevant stock or shift record. Stations display their configured tanks, including multiple tanks of the same grade.

The fuel mix uses recorded litres in the selected date range. Selecting a grade filters the shift chart. The mix distinguishes missing observations from a recorded zero and flags a mismatch with the total. The receiving strip reflects counts in the accompanying stage buttons.

| Reference | Application |
| --- | --- |
| [SpeedTank](https://www.speedsol.com/estacion-speed-tank) and [Industrial Storage Tank Monitoring](https://dribbble.com/shots/27076653-Industrial-Storage-Tank-Monitoring-Dashboard) | Make the liquid surface visible, align vessels for comparison and keep exact readings beside the graphic. |
| [TankClarity](https://www.behance.net/gallery/67611097/TankClarity-Web-Mobile) | The public project description treats tank level as a task for both web and mobile. Keep tank selection and its source record available on both. |
| [Pinterest illustration guidance](https://guide.pinterest.com/design/how-to-use-fire-extinguisher-drawing/) | Use each gauge for a single measurement and show its label. |

Evergreen text `#182a22` measures 15.07:1 on white. Secondary text `#4d6055` measures 6.07:1 on `#f2f4ee`. White text on green `#176344` measures 7.23:1. Evergreen rail text `#172f26` measures 10.09:1 on the apricot selection `#f3d4ae`.

## Maps and document return

Street maps start flat and use OpenFreeMap Liberty. Terrain requests real elevation on demand and tilts the view to show relief. If elevation fails, the map returns to Street and shows an explanation. The selected station and delivery trail retain their own pins and the street fallback. [MapLibre terrain example](https://maplibre.org/maplibre-gl-js/docs/examples/3d-terrain/)

The document library, delivery checks, shift evidence and account ledgers open records in the workspace. Back and Close dismiss the preview. PDF downloads use the existing report generator and the same authorized record. Evidence previews are fetched on demand with private, no-store responses.

## Paper and charcoal workspace

`src/app/workspace-appearance.css` defines signed-in colors for the shell and workflow dialogs. Light mode uses the original paper palette and dark mode uses the original neutral charcoal palette. Navigation is monochrome in both themes. Operational statuses retain their own colors. Petrol blue, Diesel slate and High Octane violet carry across tank fills, stock levels and sales. Primary actions use dark surfaces in light mode and light surfaces in dark mode.

The default overview puts stock and the latest reconciliation on the left, with sales and receiving stacked on the right. Phones and customized layouts follow the panel reading order. Desktop receiving adapts to the available panel width. Route details keep the compact tanker photo and label unavailable ETA data.

The PumpShield mark pairs a dispenser silhouette with a shield-shaped base. It uses the same geometry on the sign-in screen, the sidebar, the browser tab and the installed app. Clear space and a single foreground color keep the small mark readable. [OpenAI design guidelines](https://openai.com/brand/)

The shift action and receiving queue share a row on wide screens. On phones the queue sits below the shift action, with the whole row available to tap. The sales chart names the quantity it plots, opens on the latest recorded period and exposes the underlying shifts. Operators can tap a bar, use Left or Right to move by period, or use Home and End to reach the first and last readings. The chart uses the existing Astryx menu for selecting a day within a week. [Apple chart guidance](https://developer.apple.com/design/human-interface-guidelines/charting-data) · [Meta Astryx](https://github.com/meta/astryx) · [Vercel Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines)

Deliveries display the time of the recorded stage, with a labelled creation-time fallback. Stock and shift detail compare expected and measured values with signed variance. Closing still requires the existing evidence and confirmation. Credit uses a comparison list and sums unused credit per account. Hiding amounts also hides utilization. The document register groups reference, source and date. Settings places the audit history after the controls people use to manage the station.
