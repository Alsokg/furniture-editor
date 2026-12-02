---
id: connector.shelf-pin
kind: connector
title: Shelf pin (Ø5, adjustable shelf)
holes:
  - name: pin
    at: a.inner_face
    v: 2.5
    d: 5
    depth: 8.5
hardware:
  - { name: "Полицетримач D=5 L=16 цинк", code: "190093", per_point: 1 }
examples:
  - name: 18 mm wall
    in: { t_a: 18, t_b: 18 }
    out:
      holes:
        - { name: pin, at: a.inner_face, v: 2.5, d: 5, depth: 8.5, through: false }
---

# Shelf pin

Hardware: plain Ø5 shelf support pin (полкотримач). One hole per support, in
the wall (panel `a`) the shelf rests against; the shelf itself (panel `b`) gets
no holes — it just lies on the pins, so it can be lifted out and moved.

- **Pin** — Ø5 × 8.5, blind, in `a`'s face (ViyarPro's shelf-pin hole, «5х8,5мм»).
- `v` is the distance of the pin's axis **below the shelf's lower face**: a Ø5
  pin carries the shelf on its top, 2.5 mm above its axis.

Depth: 8.5 mm. A 16 mm pin then stands 7.5 mm out of the wall to carry the
shelf (in a 12 mm hole it stood only 4 mm out). A divider with shelves on
**both** faces at the same height would get two 8.5 mm holes with 1 mm between
them — less than `constraint.min-wall` (3 mm) — so `build` reports that as
`holes-clash` instead of drilling it.

Hardware: one pin per hole — **D=5 L=16, zinc** (`190093`).
