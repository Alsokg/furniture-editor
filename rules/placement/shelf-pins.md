---
id: placement.shelf-pins
kind: placement
title: Shelf pins — two per wall, on the 37 mm lines
inset: 37
counts:
  - { count: 2 }
min_spacing: 32
examples:
  - name: 597 deep wardrobe carcass → pins 37 from front and back
    in: { length: 597 }
    out: { points: [37, 560] }
  - name: 297 deep wall cabinet
    in: { length: 297 }
    out: { points: [37, 260] }
  - name: too shallow for two pins
    in: { length: 105 }
    error: joint-too-short
---

# Shelf pins

Each wall carrying a shelf gets **two pins**, on the 32 mm system's front and
back lines: **37 mm from the carcass front edge and 37 mm from its back edge**.

The joint `length` is the **carcass depth** (the wall's depth), not the shelf's
depth — the pins sit on the same 37 mm lines as every other system hole, and the
shelf only has to be deep enough to cover both pins.

Two pins per wall (four per shelf) is enough for an ordinary chipboard shelf up
to ~900 mm wide. Long or heavily loaded shelves need a different rule.
