---
id: construction.wardrobe-2-section
kind: construction
title: Two-section wardrobe — 4 shelves left, 1 top shelf right, 4 overlay doors
inputs: [width, height, depth, t, t_back, door_gap, left_inner, upper_zone]
panels:
  - { id: side-left, role: side, name: Side, w: depth - t_back, h: height, t: t, grain: vertical, edging: [front], place: { x: 0, y: 0, z: 0, plane: side } }
  - { id: side-right, role: side, name: Side, w: depth - t_back, h: height, t: t, grain: vertical, edging: [front], place: { x: width - t, y: 0, z: 0, plane: side } }
  - { id: top, role: top, name: Top, w: width - 2 * t, h: depth - t_back, t: t, grain: any, edging: [front], place: { x: t, y: height - t, z: 0, plane: flat } }
  - { id: bottom, role: bottom, name: Bottom, w: width - 2 * t, h: depth - t_back, t: t, grain: any, edging: [front], place: { x: t, y: 0, z: 0, plane: flat } }
  - { id: divider, role: divider, name: Divider, w: depth - t_back, h: height - 2 * t, t: t, grain: vertical, edging: [front], place: { x: t + left_inner, y: t, z: 0, plane: side } }
  - { id: shelf-l1, role: shelf, name: Shelf, w: left_inner - 2, h: depth - t_back - 10, t: t, grain: any, edging: [front], place: { x: t + 1, y: 1 * (t + (height - 6 * t) / 5), z: 10, plane: flat } }
  - { id: shelf-l2, role: shelf, name: Shelf, w: left_inner - 2, h: depth - t_back - 10, t: t, grain: any, edging: [front], place: { x: t + 1, y: 2 * (t + (height - 6 * t) / 5), z: 10, plane: flat } }
  - { id: shelf-l3, role: shelf, name: Shelf, w: left_inner - 2, h: depth - t_back - 10, t: t, grain: any, edging: [front], place: { x: t + 1, y: 3 * (t + (height - 6 * t) / 5), z: 10, plane: flat } }
  - { id: shelf-l4, role: shelf, name: Shelf, w: left_inner - 2, h: depth - t_back - 10, t: t, grain: any, edging: [front], place: { x: t + 1, y: 4 * (t + (height - 6 * t) / 5), z: 10, plane: flat } }
  - { id: shelf-r1, role: shelf, name: Shelf, w: width - 3 * t - left_inner - 2, h: depth - t_back - 10, t: t, grain: any, edging: [front], place: { x: 2 * t + left_inner + 1, y: height - upper_zone - t / 2, z: 10, plane: flat } }
  - { id: back, role: back, name: Back, w: width, h: height, t: t_back, grain: any, edging: [], place: { x: 0, y: 0, z: depth - t_back, plane: front } }
  - { id: door-bottom-left, role: door, name: Door, w: left_inner + 1.5 * t - 1.5 * door_gap, h: height - upper_zone - 1.5 * door_gap, t: t, grain: vertical, edging: [front, back, left, right], place: { x: door_gap, y: door_gap, z: 0 - t, plane: front } }
  - { id: door-bottom-right, role: door, name: Door, w: width - left_inner - 1.5 * t - 1.5 * door_gap, h: height - upper_zone - 1.5 * door_gap, t: t, grain: vertical, edging: [front, back, left, right], place: { x: left_inner + 1.5 * t + door_gap / 2, y: door_gap, z: 0 - t, plane: front } }
  - { id: door-top-left, role: door, name: Door, w: left_inner + 1.5 * t - 1.5 * door_gap, h: upper_zone - 1.5 * door_gap, t: t, grain: vertical, edging: [front, back, left, right], place: { x: door_gap, y: height - upper_zone + door_gap / 2, z: 0 - t, plane: front } }
  - { id: door-top-right, role: door, name: Door, w: width - left_inner - 1.5 * t - 1.5 * door_gap, h: upper_zone - 1.5 * door_gap, t: t, grain: vertical, edging: [front, back, left, right], place: { x: left_inner + 1.5 * t + door_gap / 2, y: height - upper_zone + door_gap / 2, z: 0 - t, plane: front } }
joints:
  # carcass
  - { a: side-left, b: bottom, length: depth - t_back, b_end: left, outer_face: left }
  - { a: side-right, b: bottom, length: depth - t_back, b_end: right, outer_face: right }
  - { a: side-left, b: top, length: depth - t_back, b_end: left, outer_face: left }
  - { a: side-right, b: top, length: depth - t_back, b_end: right, outer_face: right }
  - { a: bottom, b: divider, length: depth - t_back, at: left_inner, outer_face: bottom }
  - { a: top, b: divider, length: depth - t_back, at: left_inner, outer_face: top }
  # left section: 4 shelves, 5 equal openings; `at` = shelf lower face above the wall's lower end
  - { a: side-left, b: shelf-l1, length: depth - t_back, at: 1 * (t + (height - 6 * t) / 5) }
  - { a: divider, b: shelf-l1, length: depth - t_back, at: 1 * (t + (height - 6 * t) / 5) - t }
  - { a: side-left, b: shelf-l2, length: depth - t_back, at: 2 * (t + (height - 6 * t) / 5) }
  - { a: divider, b: shelf-l2, length: depth - t_back, at: 2 * (t + (height - 6 * t) / 5) - t }
  - { a: side-left, b: shelf-l3, length: depth - t_back, at: 3 * (t + (height - 6 * t) / 5) }
  - { a: divider, b: shelf-l3, length: depth - t_back, at: 3 * (t + (height - 6 * t) / 5) - t }
  - { a: side-left, b: shelf-l4, length: depth - t_back, at: 4 * (t + (height - 6 * t) / 5) }
  - { a: divider, b: shelf-l4, length: depth - t_back, at: 4 * (t + (height - 6 * t) / 5) - t }
  # right section: one shelf behind the seam between the top and bottom doors
  - { a: side-right, b: shelf-r1, length: depth - t_back, at: height - upper_zone - t / 2 }
  - { a: divider, b: shelf-r1, length: depth - t_back, at: height - upper_zone - t / 2 - t, a_face: outer }
  # doors: left pair hinged on the left side, right pair on the right side
  - { a: side-left, b: door-bottom-left, length: height - upper_zone - 1.5 * door_gap, b_end: left }
  - { a: side-right, b: door-bottom-right, length: height - upper_zone - 1.5 * door_gap, b_end: right }
  - { a: side-left, b: door-top-left, length: upper_zone - 1.5 * door_gap, b_end: left }
  - { a: side-right, b: door-top-right, length: upper_zone - 1.5 * door_gap, b_end: right }
examples:
  - name: 1200 × 2100 × 600 wardrobe, two equal sections, 450 upper doors
    in:
      construction: construction.wardrobe-2-section
      width: 1200
      height: 2100
      depth: 600
      t: 18
      t_back: 3
      door_gap: 3
      left_inner: 573
      upper_zone: 450
      faces:
        left: { outer_face_visible: true, outer_face_reachable: true }
        right: { outer_face_visible: true, outer_face_reachable: true }
        top: { outer_face_visible: false, outer_face_reachable: true }
        bottom: { outer_face_visible: false, outer_face_reachable: true }
      conditions: { reassembly: false, caps_ok: false }
    out:
      panels:
        - { id: side-left, cut: { w: 597, h: 2100, t: 18 } }
        - { id: side-right, cut: { w: 597, h: 2100, t: 18 } }
        - { id: top, cut: { w: 1164, h: 597, t: 18 } }
        - { id: bottom, cut: { w: 1164, h: 597, t: 18 } }
        - { id: divider, cut: { w: 597, h: 2064, t: 18 } }
        - { id: shelf-l1, cut: { w: 571, h: 587, t: 18 } }
        - { id: shelf-l2, cut: { w: 571, h: 587 } }
        - { id: shelf-l3, cut: { w: 571, h: 587 } }
        - { id: shelf-l4, cut: { w: 571, h: 587 } }
        - { id: shelf-r1, cut: { w: 571, h: 587, t: 18 }, drills: [] }
        - { id: back, cut: { w: 1200, h: 2100, t: 3 }, drills: [] }
        - { id: door-bottom-left, cut: { w: 595.5, h: 1645.5, t: 18 } }
        - { id: door-bottom-right, cut: { w: 595.5, h: 1645.5, t: 18 } }
        - { id: door-top-left, cut: { w: 595.5, h: 445.5, t: 18 } }
        - { id: door-top-right, cut: { w: 595.5, h: 445.5, t: 18 } }
      joints:
        - { joint: joint.side-bottom, connector: minifix }
        - { joint: joint.side-bottom, connector: minifix }
        - { joint: joint.side-top, connector: minifix }
        - { joint: joint.side-top, connector: minifix }
        - { joint: joint.bottom-divider, connector: confirmat }
        - { joint: joint.top-divider, connector: confirmat }
        - { joint: joint.side-shelf, connector: shelf-pin }
        - { joint: joint.divider-shelf, connector: shelf-pin }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-door, connector: hinge-cup, points: [100, 581.833, 1063.667, 1545.5] }
        - { joint: joint.side-door, points: [100, 581.833, 1063.667, 1545.5] }
        - { joint: joint.side-door, points: [100, 345.5] }
        - { joint: joint.side-door, points: [100, 345.5] }
  - name: a left shelf level with the right shelf would drill through the divider → error
    in:
      construction: construction.wardrobe-2-section
      width: 1200
      height: 2100
      depth: 600
      t: 18
      t_back: 3
      door_gap: 3
      left_inner: 573
      upper_zone: 425.4
      faces:
        left: { outer_face_visible: true, outer_face_reachable: true }
        right: { outer_face_visible: true, outer_face_reachable: true }
        top: { outer_face_visible: false, outer_face_reachable: true }
        bottom: { outer_face_visible: false, outer_face_reachable: true }
      conditions: { reassembly: false, caps_ok: false }
    error: holes-clash
  - name: top and bottom face conditions are required (they choose the divider connector)
    in:
      construction: construction.wardrobe-2-section
      width: 1200
      height: 2100
      depth: 600
      t: 18
      t_back: 3
      door_gap: 3
      left_inner: 573
      upper_zone: 450
      faces:
        left: { outer_face_visible: true, outer_face_reachable: true }
        right: { outer_face_visible: true, outer_face_reachable: true }
      conditions: { reassembly: false, caps_ok: false }
    error: missing-input
---

# Two-section wardrobe

Front view:

```
┌───────────┬───────────┐
│  top-left │ top-right │   upper_zone  (2 small doors)
├───────────┼───────────┤ ← door seam; right shelf behind it
│  ─────    │           │
│  ─────    │ hanging   │
│  ─────    │ section   │   2 tall doors
│  ─────    │           │
└───────────┴───────────┘
  left_inner   rest of width
```

Carcass (same as `construction.box-overlay`, plus a divider):

- **Sides run full height**, depth `depth − t_back`.
- **Top and bottom are captured between the sides**: `width − 2·t`.
- **One divider**, captured between top and bottom (`height − 2·t` tall). Its
  left face is `left_inner` from the left side's inner face, so the right
  section's inner width is `width − 3·t − left_inner`.
- **Back** overlays the whole rear, nailed — no drilling.

Shelves — all **adjustable, on Ø5 shelf pins** (`joint.side-shelf`,
`joint.divider-shelf`), 1 mm clear of each wall (`− 2` on the width) and set
back 10 mm from the front edge (`− 10` on the depth):

- **Left section: 4 shelves** making **5 equal openings** over the inner height:
  shelf *k*'s lower face is `k · (t + (height − 6·t) / 5)` above the carcass
  bottom.
- **Right section: 1 shelf**, centred on the seam between the upper and lower
  doors (`height − upper_zone − t/2` to its lower face), so the small doors
  close in front of their own compartment. Below it is open hanging space (a
  rail is not part of this rule yet).

Doors — **four full-overlay doors** on Ø35 cup hinges:

- `door_gap` is left at the carcass's outer edges **and** between neighbouring
  doors (split half to each door at a seam).
- Left and right doors meet at the **divider's centre line**.
- The **upper pair** is `upper_zone` tall (measured from the carcass top to the
  seam); the **lower pair** takes the rest.
- Left doors hinge on the left side, right doors on the right side; hinge count
  follows `placement.hinge-cups` (the 1645.5 mm lower doors get 4, the 445.5 mm
  upper doors 2).

Connector choice: the side ↔ top/bottom joints use `faces.left` / `faces.right`
as in the box; the divider joints use `faces.top` (top's upper face) and
`faces.bottom` (bottom's underside). For a 2.1 m wardrobe both are normally
*not visible*, so the divider gets confirmats through the top and bottom.

Checks across joints: shelves on both faces of the divider must not put pin
holes at the same spot (`holes-clash`). With the default even spacing this can
happen only if `upper_zone` lines the right shelf up with a left one.

Each panel also has a `place` (its position in the assembly, see
`PanelPlace` in `src/toolsV2/types.ts`) — used only for drawings (`cli.ts view`).

Not covered yet: plinth / legs, hanging rail, hinge mounting plates, handles.
