---
id: joint.side-door
kind: joint
title: Side ↔ overlay door (concealed hinges)
a: side
b: door
connectors: [hinge-cup]
placement: placement.hinge-cups
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: 714 mm door → 2 hinges
    in: { a: side, b: door, length: 714, t_a: 18, t_b: 18 }
    out:
      connector: hinge-cup
      selection: { single: true }
      points: [100, 614]
  - name: left-hinged door, flat frame
    in:
      a: side
      b: door
      length: 714
      t_a: 18
      t_b: 18
      flat: { b_end: left, b_width: 594, a_at: 3 }
    out:
      flat:
        side:
          - { side: 1, x: 87, y: 37, d: 5, depth: 12 }
          - { side: 1, x: 119, y: 37, d: 5, depth: 12 }
          - { side: 1, x: 601, y: 37, d: 5, depth: 12 }
          - { side: 1, x: 633, y: 37, d: 5, depth: 12 }
        door:
          - { side: 6, x: 100, y: 22.5, d: 35, depth: 12.5 }
          - { side: 6, x: 614, y: 22.5, d: 35, depth: 12.5 }
  - name: the door's height on the side is required for the plate holes
    in: { a: side, b: door, length: 714, t_a: 18, t_b: 18, flat: { b_end: left, b_width: 594 } }
    error: missing-input
  - name: right-hinged door, flat frame
    in:
      a: side
      b: door
      length: 714
      t_a: 18
      t_b: 18
      flat: { b_end: right, b_width: 594, a_at: 3 }
    out:
      flat:
        door:
          - { side: 6, x: 100, y: 571.5 }
          - { side: 6, x: 614, y: 571.5 }
---

# Side ↔ overlay door

A full-overlay door hangs on concealed (cup) hinges fixed to the side. In
joint-local terms the side is panel `a` and the door is panel `b`:

- `length` is the **door height** — hinges are spread along the hinge edge;
- `u` is measured from the door's lower edge;
- for the door's holes, `v` is the distance from the door's **hinge edge**
  (the edge at the joint), and the door's inner face is its back face.

There is only one connector (`connector.hinge-cup`), so no select rule.

The side gets the **mounting-plate** holes (see `connector.hinge-cup`): for
them `flat.a_at` (`at` in a construction) is the height of the **door's lower
edge** above the side's lower end, so a plate hole sits at `a_at + u ± 16`.
