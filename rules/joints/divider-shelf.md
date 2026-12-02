---
id: joint.divider-shelf
kind: joint
title: Divider ↔ adjustable shelf (shelf pins)
a: divider
b: shelf
connectors: [shelf-pin]
placement: placement.shelf-pins
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: shelf in the left section → pins in the divider's left face (side 1)
    in:
      a: divider
      b: shelf
      length: 597
      t_a: 18
      t_b: 18
      flat: { a_at: 398.4 }
    out:
      connector: shelf-pin
      flat:
        divider:
          - { side: 1, x: 395.9, y: 37 }
          - { side: 1, x: 395.9, y: 560 }
  - name: shelf in the right section → pins in the divider's right face (side 6)
    in:
      a: divider
      b: shelf
      length: 597
      t_a: 18
      t_b: 18
      flat: { a_at: 1623, a_face: outer }
    out:
      flat:
        divider:
          - { side: 6, x: 1620.5, y: 37 }
          - { side: 6, x: 1620.5, y: 560 }
---

# Divider ↔ adjustable shelf

The same pins as `joint.side-shelf`, in a divider. The difference is that a
divider has shelves on **both** faces:

- a shelf in the section **left** of the divider uses its left face — side 1,
  the default (`a_face: inner`);
- a shelf in the section **right** of the divider uses its right face — side 6
  (`a_face: outer` in the construction, `flat.a_face` here).

`flat.a_at` is the height of the shelf's lower face above the **divider's**
lower end (the divider stands on the bottom, so that is `t` less than the same
shelf measured on a side).

Two shelves at the same height on both faces would put 8.5 mm holes into both
faces of an 18 mm divider at the same spot, 1 mm apart — less than the 3 mm
`constraint.min-wall`. `build` rejects that (`holes-clash`); move one shelf.
