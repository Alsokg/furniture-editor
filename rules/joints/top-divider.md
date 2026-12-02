---
id: joint.top-divider
kind: joint
title: Top ↔ vertical divider butt joint
a: top
b: divider
connectors: [minifix, confirmat]
select: select.carcass-connector
placement: placement.carcass-32mm
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: tall wardrobe, top not seen → confirmat down through the top into the divider's upper end
    in:
      a: top
      b: divider
      length: 597
      t_a: 18
      t_b: 18
      conditions: { outer_face_visible: false, outer_face_reachable: true, reassembly: false, caps_ok: false }
      flat: { a_at: 573, b_height: 2064 }
    out:
      connector: confirmat
      flat:
        top:
          - { side: 1, x: 582, y: 37, d: 7, through: true }
          - { side: 1, x: 582, y: 211.333 }
          - { side: 1, x: 582, y: 385.667 }
          - { side: 1, x: 582, y: 560 }
        divider:
          - { side: 4, x: 9, y: 37, d: 4.5, depth: 30 }
          - { side: 4, x: 9, y: 211.333 }
          - { side: 4, x: 9, y: 385.667 }
          - { side: 4, x: 9, y: 560 }
  - name: minifix → cam 34 mm below the divider's upper end
    in:
      a: top
      b: divider
      length: 597
      t_a: 18
      t_b: 18
      connector: minifix
      flat: { a_at: 573, b_height: 2064 }
    out:
      flat:
        divider:
          - { side: 4, x: 9, y: 37, d: 8 }
          - { side: 1, x: 2030, y: 37, d: 15 }
          - { side: 4 }
          - { side: 1 }
          - { side: 4 }
          - { side: 1 }
          - { side: 4 }
          - { side: 1, x: 2030, y: 560 }
  - name: the divider height is required for a cam near its upper end
    in:
      a: top
      b: divider
      length: 597
      t_a: 18
      t_b: 18
      connector: minifix
      flat: { a_at: 573 }
    error: missing-input
---

# Top ↔ vertical divider

The mirror of `joint.bottom-divider`: the divider's **upper end** meets the
top's inner (lower) face. The top is panel `a`, the divider panel `b`.

- `flat.a_at` is the x on the top of the divider's left face (same as on the
  bottom — both start at the left side's inner face).
- A minifix cam goes into the divider's left face 34 mm below its upper end, so
  the divider height (`flat.b_height`) is needed.

Connector choice uses the top's **outer face** (`faces.top` in a construction).
The top of a tall wardrobe is above eye level, so it is normally *not visible*
and a confirmat driven down through the top is fine; on a low cabinet whose top
is seen, the select rule gives a minifix.
