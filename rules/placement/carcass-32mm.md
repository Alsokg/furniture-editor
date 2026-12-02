---
id: placement.carcass-32mm
kind: placement
title: Carcass joint spacing (32 mm system)
inset: 37
max_step: 256
min_count: 2
min_spacing: 32
examples:
  - name: 500 deep cabinet (497 carcass) → 3 points
    in: { length: 497 }
    out: { points: [37, 248.5, 460] }
  - name: 560 deep wardrobe (557 carcass) → 3 points
    in: { length: 557 }
    out: { points: [37, 278.5, 520] }
  - name: 300 deep wall cabinet → 2 points
    in: { length: 297 }
    out: { points: [37, 260] }
  - name: shortest joint that still fits two points
    in: { length: 106 }
    out: { points: [37, 69] }
  - name: too short for two points
    in: { length: 105 }
    error: joint-too-short
---

# Carcass joint spacing

Connection points along a carcass butt joint:

- The **first and last point sit 37 mm from each end** (`inset`) — the standard
  32 mm system line, far enough from the edge that the connector does not split
  the board, and on the same line as hinge plates and shelf pins.
- Points between them are spread evenly, **at most 256 mm apart** (`max_step`).
- Every joint gets **at least 2 points** (`min_count`), so it cannot pivot.

Count: `n = max(min_count, ceil((length − 2·inset) / max_step) + 1)`, then the
points are spaced evenly between the two inset points.

A joint shorter than `2·inset + min_spacing` (106 mm) cannot hold two points at
least one 32 mm step apart, so it is an error instead of stacking connectors.
