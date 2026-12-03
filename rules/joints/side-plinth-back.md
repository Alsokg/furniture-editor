---
id: joint.side-plinth-back
kind: joint
title: Side ↔ back plinth board (rear base board between the sides)
a: side
b: plinth-back
connectors: [minifix, confirmat]
select: select.carcass-connector
placement: placement.short-joint
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: visible side → minifix; holes behind the board's front face
    in:
      a: side
      b: plinth-back
      length: 100
      t_a: 18
      t_b: 18
      conditions: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, caps_ok: false }
      flat: { a_at: 461, b_end: left, b_width: 1084 }
    out:
      connector: minifix
      points: [25, 75]
      flat:
        side:
          - { side: 1, x: 25, y: 470, d: 8, depth: 11 }
          - { side: 1, x: 75, y: 470, d: 8, depth: 11 }
        plinth-back:
          - { side: 2, x: 9, y: 25, d: 8, depth: 34 }
          - { side: 1, x: 34, y: 25, d: 15, depth: 13.5 }
          - { side: 2, x: 9, y: 75 }
          - { side: 1, x: 34, y: 75 }
  - name: the board's position on the side is required
    in: { a: side, b: plinth-back, length: 100, t_a: 18, t_b: 18, connector: minifix, flat: { b_end: left, b_width: 1084 } }
    error: missing-input
---

# Side ↔ back plinth board

The rear board of the plinth rectangle: with the sides running to the floor, a
front plinth board (`joint.side-plinth`) and this back board close the space
under the bottom into a rectangle, and the legs go into the boards' and sides'
lower edges.

Same joint as the front board — captured between the sides, `length` = plinth
height, two points from `placement.short-joint`, connector from
`select.carcass-connector` — except that it sits at the **back**, just in front
of the back panel, so its **inner face is its front face**:

- `flat.a_at` is the y on the side of that front face, from the side's front
  edge (`depth − t_back − t`);
- the side's holes sit `v` **behind** it (towards the back panel);
- a minifix cam goes into the board's front face (side 1).
