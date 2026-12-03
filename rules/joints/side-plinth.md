---
id: joint.side-plinth
kind: joint
title: Side ↔ plinth board (front base board between the sides)
a: side
b: plinth
connectors: [minifix, confirmat]
select: select.carcass-connector
placement: placement.short-joint
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: visible side → minifix, 2 points up the 100 mm plinth
    in:
      a: side
      b: plinth
      length: 100
      t_a: 18
      t_b: 18
      conditions: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, caps_ok: false }
      flat: { a_at: 18, b_end: left, b_width: 1084 }
    out:
      connector: minifix
      points: [25, 75]
      flat:
        side:
          - { side: 1, x: 25, y: 9, d: 8, depth: 11 }
          - { side: 1, x: 75, y: 9, d: 8, depth: 11 }
        plinth:
          - { side: 2, x: 9, y: 25, d: 8, depth: 34 }
          - { side: 1, x: 34, y: 25, d: 15, depth: 13.5 }
          - { side: 2, x: 9, y: 75, d: 8, depth: 34 }
          - { side: 1, x: 34, y: 75, d: 15, depth: 13.5 }
  - name: right side → plinth holes at its right end
    in:
      a: side
      b: plinth
      length: 100
      t_a: 18
      t_b: 18
      connector: minifix
      flat: { a_at: 18, b_end: right, b_width: 1084 }
    out:
      flat:
        plinth:
          - { side: 4, x: 9, y: 25 }
          - { side: 1, x: 1050, y: 25 }
          - { side: 4 }
          - { side: 1 }
  - name: a plinth lower than 82 mm cannot take two connectors
    in: { a: side, b: plinth, length: 80, t_a: 18, t_b: 18, connector: minifix }
    error: joint-too-short
---

# Side ↔ plinth board

A **plinth** (цоколь) lifts the carcass off the floor: the sides run down to the
floor, the bottom panel sits `plinth` higher, and a front **plinth board**
closes the gap below it. The board is captured between the two sides, like a
top or bottom standing on edge:

- the side is panel `a`, the plinth board panel `b` (its end butts the side);
- the joint runs **up the board's height** from the floor, so `length` is the
  plinth height and `u` is measured from the floor (`placement.short-joint`:
  two points, 25 mm from each end);
- `v` is across the board's thickness from its **back (inner) face**; on the
  side, `flat.a_at` is the y of that back face measured from the side's front
  edge (`setback + t` — with the board flush with the carcass front, `t`).

Connector choice is the same as for the bottom (`select.carcass-connector`,
from the side's outer face): on a visible side a minifix, whose cam goes into
the board's back face, 34 mm in from its end.
