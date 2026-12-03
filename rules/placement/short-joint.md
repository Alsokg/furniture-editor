---
id: placement.short-joint
kind: placement
title: Short joints (plinth boards) — two points, 25 mm from each end
inset: 25
counts:
  - { count: 2 }
min_spacing: 32
examples:
  - name: 100 mm plinth → points 25 and 75
    in: { length: 100 }
    out: { points: [25, 75] }
  - name: 150 mm plinth
    in: { length: 150 }
    out: { points: [25, 125] }
  - name: shortest joint that still takes two points
    in: { length: 82 }
    out: { points: [25, 57] }
  - name: too short
    in: { length: 81 }
    error: joint-too-short
---

# Short joints

For joints too short for `placement.carcass-32mm` (which needs at least
106 mm: 37 mm from each end plus one 32 mm step) — mainly a **plinth board**
between the sides, whose joint runs only its height (≈ 60–150 mm).

- **Two points**, so the board cannot pivot.
- **25 mm from each end** instead of 37: on a 100 mm board that leaves 50 mm
  between the points, and a Ø15 minifix cam centred 25 mm from the edge still
  has 17.5 mm of board below it (ViyarPro wants ≥ 4 mm to the edge).
- At least **32 mm** between the points, so the shortest joint is 82 mm; a
  lower plinth is an error rather than one connector or overlapping holes.
