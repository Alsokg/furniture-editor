---
id: joint.back-bottom
kind: joint
title: Back panel ↔ Bottom (screws)
a: back
b: bottom
connectors: [back-screw]
placement: placement.back-screws
constraints: [constraint.viyar-diameters]
examples:
  - name: 1084 mm edge → 8 screws, no holes
    in: { a: back, b: bottom, length: 1084, t_a: 3, t_b: 18 }
    out:
      connector: back-screw
      holes: []
      hardware: [{ code: "190257", qty: 8 }]
---

# Back panel ↔ Bottom

The overlay back is screwed to the bottom's back edge with `connector.back-screw` (3.5 × 16,
no drilling), spaced by `placement.back-screws`. The back is panel `a` (the
screw passes through it); `length` is the length of that edge.
