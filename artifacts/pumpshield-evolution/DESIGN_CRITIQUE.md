# Design critique

## What to keep

The earlier station workspace already restricted navigation by role, allowed keyboard reordering and kept the URL free of record contents. The redesign keeps those controls. Replacing the navigation state or introducing a second chart library would have made the regression surface larger without shortening a field task.

## What failed in review

- The rail marker occupied layout space. A station label and a long privacy control competed for the same pixels. The active marker now sits inside the selected item and the compact header preserves station identity.
- The first Munshi home gave an arrival count without enough clues to identify the truck. The revised view puts actionable arrivals and identifiers beside the receiving action. A list of all historical trips would slow that choice.
- Independent screenshot review found the close action twice. Showing it only inside the open shift then risked making it unreachable from a filtered list. The separate action now appears when the open row is hidden.
- The account summary read poorly at 320 px. The revised structure gives dates and balances their own space. A hidden balance is a display choice and cannot enforce authorization.
- Green decorations and oversized illustrations competed with real operational status. The [asset board](assets.html) limits the rendered forecourt to identity, diagrams to task cues, and measured volume to the labelled tank section. A partial fill is a relative quantity. Over-capacity readings must remain visible in text.
- Automated contrast checks found dark route labels and setup numbers that appeared acceptable in isolation. A late stylesheet cleanup exposed an old tank label colour again. Semantic label colours now survive both themes.

## Scope of judgment

The [gallery](gallery.html) is evidence of rendering with synthetic station data. The [interaction results](interactions.json) cover specific decisions and recovery paths. No timed study with station employees was conducted. Daylight legibility, gloves, noisy forecourts and camera startup on low-cost handsets still need field evaluation. The next useful comparison is the time and error rate for identifying an arrival, recording a fill after interruption and finding a shift variance on those devices.

## Equipment revision

The thin nozzle initially resembled a ruler and the tanker used overlapping outlines. At actual size, extra fine strokes made their working parts harder to recognize. The replacement uses a bent spout, contrasting guard, hose coupling and blue grip. The tanker uses a separate glazed cab, metallic bands and hubs. The approved two-tone set extends to the dispenser, pass and device. The stock scale retains its original geometric bounds and changing grade colours.
