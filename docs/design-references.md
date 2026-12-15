# Design references and decisions

The December interface centers on the station task, its current data and the next available action. See [product vision](../artifacts/pumpshield-evolution/PRODUCT_VISION.md) for the sources and [workspace guide](workspace-design-refresh.md) for implementation details.

| Surface | Decision | Primary reference |
| --- | --- | --- |
| Navigation | Compact rail, labelled phone controls and remembered collapse state | [Linear UI redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) |
| Forms and dialogs | Visible focus, explicit errors and keyboard operation | [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) |
| Records | Keep source, amount, unit, status and actions together | [Stripe design patterns](https://docs.stripe.com/stripe-apps/patterns) |
| Accessibility | Reuse semantic controls and provide text for status and measurements | [Meta engineering](https://engineering.fb.com/2020/07/30/web/facebook-com-accessibility/) |
| Motion | Limit transitions to interaction feedback and respect reduced motion | [Vercel guidelines](https://vercel.com/design/guidelines) |
| Density | Give visual space to decisions and record comparisons | [OpenAI UI guidance](https://developers.openai.com/plugins/concepts/ui-guidelines) |

PumpShield uses original artwork. The old sign-in wall and its third-party tiles have been retired. [Brand source notes](../public/brand/SOURCE.md) describe what ships. For comparison, the [original audit](../artifacts/pumpshield-audit/README.md) retains its original findings and concepts.
