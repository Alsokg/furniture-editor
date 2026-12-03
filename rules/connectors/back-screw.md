---
id: connector.back-screw
kind: connector
title: Screw through the back panel into a carcass edge
holes: []
hardware:
  - { name: "Саморізи 3,5х16 цинк", code: "190257", per_point: 1 }
examples:
  - name: no holes — the screw is driven straight through the 3 mm back
    in: { t_a: 3, t_b: 18 }
    out: { holes: [] }
---

# Back panel screw

The overlay back (3 mm HDF) is screwed to the carcass edges behind it: one
**3.5 × 16** zinc screw (`190257`) per point. 16 mm = 3 mm of back + 13 mm into
the 18 mm edge, centred in the edge's thickness.

No holes are drilled — the screws go straight through the HDF into the
chipboard edge — so this connector only adds hardware. Spacing comes from
`placement.back-screws`.
