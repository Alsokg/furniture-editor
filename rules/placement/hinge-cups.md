---
id: placement.hinge-cups
kind: placement
title: Hinge count and positions along a door
inset: 100
counts:
  - { up_to: 900, count: 2 }
  - { up_to: 1600, count: 3 }
  - { up_to: 2000, count: 4 }
  - { count: 5 }
min_spacing: 35
examples:
  - name: 714 door → 2
    in: { length: 714 }
    out: { points: [100, 614] }
  - name: 900 door is still 2
    in: { length: 900 }
    out: { points: [100, 800] }
  - name: 1500 door → 3
    in: { length: 1500 }
    out: { points: [100, 750, 1400] }
  - name: 1994 door → 4
    in: { length: 1994 }
    out: { points: [100, 698, 1296, 1894] }
  - name: 2400 door → 5
    in: { length: 2400 }
    out: { points: [100, 650, 1200, 1750, 2300] }
  - name: door too short for two cups
    in: { length: 230 }
    error: joint-too-short
---

# Hinge count and positions

- The **first and last hinge sit 100 mm** from the door's top and bottom edges.
- The number of hinges grows with door height (door weight and how much it can
  twist):

  | Door height | Hinges |
  |---|---|
  | up to 900 mm | 2 |
  | up to 1600 mm | 3 |
  | up to 2000 mm | 4 |
  | taller | 5 |

- Hinges between the end ones are spread evenly.
- Two Ø35 cups must not overlap, so the points must be at least **35 mm apart**.
  A door too short for that (under 235 mm with two hinges) is an error.

Heavy or glass doors need more hinges than this table; that is a different rule.
