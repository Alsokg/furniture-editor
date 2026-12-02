---
id: joint.bottom-divider
kind: joint
title: Bottom ↔ vertical divider butt joint
a: bottom
b: divider
connectors: [minifix, confirmat]
select: select.carcass-connector
placement: placement.carcass-32mm
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: bottom's underside hidden, built in the workshop → confirmat up through the bottom
    in:
      a: bottom
      b: divider
      length: 597
      t_a: 18
      t_b: 18
      conditions: { outer_face_visible: false, outer_face_reachable: true, reassembly: false, caps_ok: false }
      flat: { a_at: 573, b_height: 2064 }
    out:
      connector: confirmat
      points: [37, 211.333, 385.667, 560]
      flat:
        bottom:
          - { side: 1, x: 582, y: 37, d: 7, through: true }
          - { side: 1, x: 582, y: 211.333, d: 7, through: true }
          - { side: 1, x: 582, y: 385.667, d: 7, through: true }
          - { side: 1, x: 582, y: 560, d: 7, through: true }
        divider:
          - { side: 2, x: 9, y: 37, d: 4.5, depth: 30 }
          - { side: 2, x: 9, y: 211.333, d: 4.5, depth: 30 }
          - { side: 2, x: 9, y: 385.667, d: 4.5, depth: 30 }
          - { side: 2, x: 9, y: 560, d: 4.5, depth: 30 }
  - name: assembled in a niche → minifix, cam in the divider's left face near its lower end
    in:
      a: bottom
      b: divider
      length: 597
      t_a: 18
      t_b: 18
      conditions: { outer_face_visible: false, outer_face_reachable: false, reassembly: false, caps_ok: false }
      flat: { a_at: 573, b_height: 2064 }
    out:
      connector: minifix
      flat:
        divider:
          - { side: 2, x: 9, y: 37, d: 8 }
          - { side: 1, x: 34, y: 37, d: 15 }
          - { side: 2, x: 9, y: 211.333 }
          - { side: 1, x: 34, y: 211.333 }
          - { side: 2, x: 9, y: 385.667 }
          - { side: 1, x: 34, y: 385.667 }
          - { side: 2, x: 9, y: 560 }
          - { side: 1, x: 34, y: 560 }
  - name: the divider position is required for the bottom's holes
    in:
      a: bottom
      b: divider
      length: 597
      t_a: 18
      t_b: 18
      connector: confirmat
      flat: {}
    error: missing-input
---

# Bottom ↔ vertical divider

A divider splits a carcass into two sections. It is **captured between the
bottom and the top**: its lower end stands on the bottom's inner (upper) face.
The bottom is panel `a` (a confirmat would pass up through it), the divider is
panel `b` (its end receives the pilot or bolt).

- `length` is the carcass depth (front edge to the back panel).
- `flat.a_at` (`at` in a construction) is the x on the bottom of the
  **divider's left face** — i.e. the inner width of the section left of it,
  because the bottom's x starts at the left side's inner face.
- `v` across the divider is measured from its left face (side 1), so the
  bottom's holes land at `a_at + v`.

Connector choice is the same question as for a side: can the bottom's **outer
face** (its underside) carry a screw head, and can it be reached during
assembly (`select.carcass-connector`, conditions from `faces.bottom`). On a
wardrobe standing on the floor or a plinth the underside is not seen, so a
confirmat is usual. A minifix puts its cam into the divider's left face, 34 mm
above its lower end.
