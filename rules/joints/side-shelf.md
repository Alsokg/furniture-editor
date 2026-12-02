---
id: joint.side-shelf
kind: joint
title: Side ↔ adjustable shelf (shelf pins)
a: side
b: shelf
connectors: [shelf-pin]
placement: placement.shelf-pins
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: shelf in a 597 deep carcass → 2 pins
    in: { a: side, b: shelf, length: 597, t_a: 18, t_b: 18 }
    out:
      connector: shelf-pin
      selection: { single: true }
      points: [37, 560]
  - name: shelf lower face 416.4 above the side's lower end → pins 2.5 below it
    in:
      a: side
      b: shelf
      length: 597
      t_a: 18
      t_b: 18
      flat: { a_at: 416.4 }
    out:
      flat:
        side:
          - { side: 1, x: 413.9, y: 37, d: 5, depth: 8.5 }
          - { side: 1, x: 413.9, y: 560, d: 5, depth: 8.5 }
        shelf: []
  - name: the shelf height is required for the flat holes
    in: { a: side, b: shelf, length: 597, t_a: 18, t_b: 18, flat: {} }
    error: missing-input
---

# Side ↔ adjustable shelf

An adjustable shelf lies on four Ø5 pins, two in each wall. In joint-local
terms the side is panel `a` (it gets the holes) and the shelf is panel `b` (no
holes).

- `length` is the **carcass depth** — the pins go on the 37 mm front/back lines
  (`placement.shelf-pins`);
- `flat.a_at` (`at` in a construction) is the **height of the shelf's lower
  face above the side's lower end**; the pin holes sit `v` = 2.5 mm below it,
  on the side's inner face (side 1).

Only one row of pins per shelf is drilled — at the shelf's designed height. A
full 32 mm row of adjustment holes would be a different rule.
