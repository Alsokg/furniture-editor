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
      flat: { b_end: left, b_width: 594 }
    out:
      flat:
        side: []
        door:
          - { side: 6, x: 100, y: 22.5, d: 35, depth: 12.5 }
          - { side: 6, x: 614, y: 22.5, d: 35, depth: 12.5 }
  - name: right-hinged door, flat frame
    in:
      a: side
      b: door
      length: 714
      t_a: 18
      t_b: 18
      flat: { b_end: right, b_width: 594 }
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

Not covered yet: the hinge **mounting-plate** holes in the side. The side gets
no holes from this rule — they are marked and screwed by hand until a plate rule
exists.
