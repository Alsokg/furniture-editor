---
id: joint.back-side
kind: joint
title: Back panel ↔ Side (screws)
a: back
b: side
connectors: [back-screw]
placement: placement.back-screws
constraints: [constraint.viyar-diameters]
examples:
  - name: 1084 mm edge → 8 screws, no holes
    in: { a: back, b: side, length: 1084, t_a: 3, t_b: 18 }
    out:
      connector: back-screw
      holes: []
      hardware: [{ code: "190257", qty: 8 }]
---

# Back panel ↔ Side

The overlay back is screwed to the side's back edge, full height with `connector.back-screw` (3.5 × 16,
no drilling), spaced by `placement.back-screws`. The back is panel `a` (the
screw passes through it); `length` is the length of that edge.
