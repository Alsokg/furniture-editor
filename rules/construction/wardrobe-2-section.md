---
id: construction.wardrobe-2-section
kind: construction
title: Two-section wardrobe — 4 shelves left, 1 top shelf right, 4 overlay doors, optional plinth
inputs: [width, height, depth, t, t_back, door_gap, left_inner, upper_zone, plinth, l4_shift]
panels:
  - { id: side-left, role: side, name: Side, w: depth - t_back, h: height, t: t, grain: vertical, edging: [front], face1: '+x', place: { x: 0, y: 0, z: 0, plane: side } }
  - { id: side-right, role: side, name: Side, w: depth - t_back, h: height, t: t, grain: vertical, edging: [front], face1: '-x', place: { x: width - t, y: 0, z: 0, plane: side } }
  - { id: top, role: top, name: Top, w: width - 2 * t, h: depth - t_back, t: t, grain: horizontal, edging: [front], face1: '-y', place: { x: t, y: height - t, z: 0, plane: flat } }
  - { id: bottom, role: bottom, name: Bottom, w: width - 2 * t, h: depth - t_back, t: t, grain: horizontal, edging: [front], face1: '+y', place: { x: t, y: plinth, z: 0, plane: flat } }
  - { id: plinth, role: plinth, name: Plinth, w: width - 2 * t, h: plinth, t: t, grain: horizontal, edging: [], when: plinth, face1: '+z', place: { x: t, y: 0, z: 0, plane: front } }
  - { id: plinth-back, role: plinth-back, name: Plinth back, w: width - 2 * t, h: plinth, t: t, grain: horizontal, edging: [], when: plinth, face1: '-z', place: { x: t, y: 0, z: depth - t_back - t, plane: front } }
  - { id: divider, role: divider, name: Divider, w: depth - t_back, h: height - plinth - 2 * t, t: t, grain: vertical, edging: [front], face1: '-x', place: { x: t + left_inner, y: plinth + t, z: 0, plane: side } }
  - { id: shelf-l1, role: shelf, name: Shelf, w: left_inner - 2, h: depth - t_back - 10, t: t, grain: horizontal, edging: [front], face1: '+y', place: { x: t + 1, y: plinth + 1 * (t + (height - plinth - 6 * t) / 5), z: 10, plane: flat } }
  - { id: shelf-l2, role: shelf, name: Shelf, w: left_inner - 2, h: depth - t_back - 10, t: t, grain: horizontal, edging: [front], face1: '+y', place: { x: t + 1, y: plinth + 2 * (t + (height - plinth - 6 * t) / 5), z: 10, plane: flat } }
  - { id: shelf-l3, role: shelf, name: Shelf, w: left_inner - 2, h: depth - t_back - 10, t: t, grain: horizontal, edging: [front], face1: '+y', place: { x: t + 1, y: plinth + 3 * (t + (height - plinth - 6 * t) / 5), z: 10, plane: flat } }
  - { id: shelf-l4, role: shelf, name: Shelf, w: left_inner - 2, h: depth - t_back - 10, t: t, grain: horizontal, edging: [front], face1: '+y', place: { x: t + 1, y: plinth + 4 * (t + (height - plinth - 6 * t) / 5) + l4_shift, z: 10, plane: flat } }
  - { id: shelf-r1, role: shelf, name: Shelf, w: width - 3 * t - left_inner - 2, h: depth - t_back - 10, t: t, grain: horizontal, edging: [front], face1: '+y', place: { x: 2 * t + left_inner + 1, y: height - upper_zone - t / 2, z: 10, plane: flat } }
  - { id: back, role: back, name: Back, w: width, h: height, t: t_back, grain: vertical, edging: [], face1: '-z', place: { x: 0, y: 0, z: depth - t_back, plane: front } }
  - { id: door-bottom-left, role: door, name: Door, w: floor(left_inner + 1.5 * t - 1.5 * door_gap), h: floor(height - plinth - upper_zone - 1.5 * door_gap), t: t, grain: vertical, edging: [front, back, left, right], face1: '-z', place: { x: door_gap, y: plinth + door_gap, z: 0 - t, plane: front } }
  - { id: door-bottom-right, role: door, name: Door, w: floor(width - left_inner - 1.5 * t - 1.5 * door_gap), h: floor(height - plinth - upper_zone - 1.5 * door_gap), t: t, grain: vertical, edging: [front, back, left, right], face1: '-z', place: { x: width - door_gap - floor(width - left_inner - 1.5 * t - 1.5 * door_gap), y: plinth + door_gap, z: 0 - t, plane: front } }
  - { id: door-top-left, role: door, name: Door, w: floor(left_inner + 1.5 * t - 1.5 * door_gap), h: floor(upper_zone - 1.5 * door_gap), t: t, grain: vertical, edging: [front, back, left, right], face1: '-z', place: { x: door_gap, y: height - door_gap - floor(upper_zone - 1.5 * door_gap), z: 0 - t, plane: front } }
  - { id: door-top-right, role: door, name: Door, w: floor(width - left_inner - 1.5 * t - 1.5 * door_gap), h: floor(upper_zone - 1.5 * door_gap), t: t, grain: vertical, edging: [front, back, left, right], face1: '-z', place: { x: width - door_gap - floor(width - left_inner - 1.5 * t - 1.5 * door_gap), y: height - door_gap - floor(upper_zone - 1.5 * door_gap), z: 0 - t, plane: front } }
joints:
  # carcass (`at` on the bottom joints = how far the bottom sits above the floor)
  - { a: side-left, b: bottom, length: depth - t_back, at: plinth, b_end: left, outer_face: left }
  - { a: side-right, b: bottom, length: depth - t_back, at: plinth, b_end: right, outer_face: right }
  - { a: side-left, b: top, length: depth - t_back, b_end: left, outer_face: left }
  - { a: side-right, b: top, length: depth - t_back, b_end: right, outer_face: right }
  - { a: bottom, b: divider, length: depth - t_back, at: left_inner, outer_face: bottom }
  - { a: top, b: divider, length: depth - t_back, at: left_inner, outer_face: top }
  # plinth board, flush with the carcass front: `at` = y of its back face on the side (only when plinth > 0)
  - { a: side-left, b: plinth, length: plinth, at: t, b_end: left, outer_face: left }
  - { a: side-right, b: plinth, length: plinth, at: t, b_end: right, outer_face: right }
  # back plinth board, just in front of the back panel: `at` = y of its front face on the side
  - { a: side-left, b: plinth-back, length: plinth, at: depth - t_back - t, b_end: left, outer_face: left }
  - { a: side-right, b: plinth-back, length: plinth, at: depth - t_back - t, b_end: right, outer_face: right }
  # left section: 4 shelves, 5 equal openings; `at` = shelf lower face above the wall's lower end
  - { a: side-left, b: shelf-l1, length: depth - t_back, at: plinth + 1 * (t + (height - plinth - 6 * t) / 5) }
  - { a: divider, b: shelf-l1, length: depth - t_back, at: plinth + 1 * (t + (height - plinth - 6 * t) / 5) - plinth - t }
  - { a: side-left, b: shelf-l2, length: depth - t_back, at: plinth + 2 * (t + (height - plinth - 6 * t) / 5) }
  - { a: divider, b: shelf-l2, length: depth - t_back, at: plinth + 2 * (t + (height - plinth - 6 * t) / 5) - plinth - t }
  - { a: side-left, b: shelf-l3, length: depth - t_back, at: plinth + 3 * (t + (height - plinth - 6 * t) / 5) }
  - { a: divider, b: shelf-l3, length: depth - t_back, at: plinth + 3 * (t + (height - plinth - 6 * t) / 5) - plinth - t }
  - { a: side-left, b: shelf-l4, length: depth - t_back, at: plinth + 4 * (t + (height - plinth - 6 * t) / 5) + l4_shift }
  - { a: divider, b: shelf-l4, length: depth - t_back, at: plinth + 4 * (t + (height - plinth - 6 * t) / 5) + l4_shift - plinth - t }
  # right section: one shelf behind the seam between the top and bottom doors
  - { a: side-right, b: shelf-r1, length: depth - t_back, at: height - upper_zone - t / 2 }
  - { a: divider, b: shelf-r1, length: depth - t_back, at: height - upper_zone - t / 2 - plinth - t, a_face: outer }
  # doors: left pair hinged on the left side, right pair on the right side
  - { a: side-left, b: door-bottom-left, length: floor(height - plinth - upper_zone - 1.5 * door_gap), at: plinth + door_gap, b_end: left }
  - { a: side-right, b: door-bottom-right, length: floor(height - plinth - upper_zone - 1.5 * door_gap), at: plinth + door_gap, b_end: right }
  - { a: side-left, b: door-top-left, length: floor(upper_zone - 1.5 * door_gap), at: height - door_gap - floor(upper_zone - 1.5 * door_gap), b_end: left }
  - { a: side-right, b: door-top-right, length: floor(upper_zone - 1.5 * door_gap), at: height - door_gap - floor(upper_zone - 1.5 * door_gap), b_end: right }
  # back panel screwed to every edge behind it (no holes; spacing from placement.back-screws)
  - { a: back, b: side-left, length: height }
  - { a: back, b: side-right, length: height }
  - { a: back, b: top, length: width - 2 * t }
  - { a: back, b: bottom, length: width - 2 * t }
  - { a: back, b: divider, length: height - plinth - 2 * t }
  - { a: back, b: plinth-back, length: width - 2 * t }
fittings:
  # adjustable legs on the plinth (8 × 30 kg): 4 corners in the sides' lower ends (flat edge 2),
  # 2 along each plinth board's lower edge (flat edge 5), at thirds of its length
  - { panel: side-left, connector: leg, side: 2, at: [37, depth - t_back - 37], when: plinth }
  - { panel: side-right, connector: leg, side: 2, at: [37, depth - t_back - 37], when: plinth }
  - { panel: plinth, connector: leg, side: 5, at: [(width - 2 * t) / 3, 2 * (width - 2 * t) / 3] }
  - { panel: plinth-back, connector: leg, side: 5, at: [(width - 2 * t) / 3, 2 * (width - 2 * t) / 3] }
  # 2 anti-tip wall brackets on the top panel's back edge (flat edge 3), 100 mm in from each end
  - { panel: top, connector: wall-bracket, side: 3, at: [100, width - 2 * t - 100] }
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
      plinth: 0
      l4_shift: 0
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
        - { id: door-bottom-left, cut: { w: 595, h: 1645, t: 18 }, place: { x: 3, y: 3 } }
        - { id: door-bottom-right, cut: { w: 595, h: 1645, t: 18 }, place: { x: 602, y: 3 } }
        - { id: door-top-left, cut: { w: 595, h: 445, t: 18 }, place: { x: 3, y: 1652 } }
        - { id: door-top-right, cut: { w: 595, h: 445, t: 18 }, place: { x: 602, y: 1652 } }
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
        - { joint: joint.side-door, connector: hinge-cup, points: [100, 581.667, 1063.333, 1545] }
        - { joint: joint.side-door, points: [100, 581.667, 1063.333, 1545] }
        - { joint: joint.side-door, points: [100, 345] }
        - { joint: joint.side-door, points: [100, 345] }
        - { joint: joint.back-side, connector: back-screw }
        - { joint: joint.back-side, connector: back-screw }
        - { joint: joint.back-top, connector: back-screw }
        - { joint: joint.back-bottom, connector: back-screw }
        - { joint: joint.back-divider, connector: back-screw }
  - name: same wardrobe on a 100 mm plinth with a 600 mm top section — bottom, divider, shelves and lower doors move up
    in:
      construction: construction.wardrobe-2-section
      width: 1200
      height: 2100
      depth: 600
      t: 18
      t_back: 3
      door_gap: 3
      left_inner: 573
      upper_zone: 600
      plinth: 100
      l4_shift: 0
      faces:
        left: { outer_face_visible: true, outer_face_reachable: true }
        right: { outer_face_visible: true, outer_face_reachable: true }
        top: { outer_face_visible: false, outer_face_reachable: true }
        bottom: { outer_face_visible: false, outer_face_reachable: true }
      conditions: { reassembly: false, caps_ok: false }
    out:
      panels:
        - { id: side-left, cut: { w: 597, h: 2100 }, place: { y: 0 } }
        - { id: side-right, cut: { w: 597, h: 2100 }, place: { y: 0 } }
        - { id: top, cut: { w: 1164, h: 597 }, place: { y: 2082 } }
        - { id: bottom, cut: { w: 1164, h: 597 }, place: { y: 100 } }
        - { id: plinth, cut: { w: 1164, h: 100, t: 18 }, grain: horizontal, place: { y: 0, z: 0 } }
        - { id: plinth-back, cut: { w: 1164, h: 100, t: 18 }, place: { y: 0, z: 579 } }
        - { id: divider, cut: { w: 597, h: 1964 }, place: { y: 118 } }
        - { id: shelf-l1, place: { y: 496.4 } }
        - { id: shelf-l2, place: { y: 892.8 } }
        - { id: shelf-l3, place: { y: 1289.2 } }
        - { id: shelf-l4, place: { y: 1685.6 } }
        - { id: shelf-r1, place: { y: 1491 } }
        - { id: back, cut: { w: 1200, h: 2100 } }
        - { id: door-bottom-left, cut: { w: 595, h: 1395 }, place: { y: 103 } }
        - { id: door-bottom-right, cut: { w: 595, h: 1395 }, place: { y: 103 } }
        - { id: door-top-left, cut: { w: 595, h: 595 }, place: { y: 1502 } }
        - { id: door-top-right, cut: { w: 595, h: 595 }, place: { y: 1502 } }
      joints:
        - { joint: joint.side-bottom, connector: minifix }
        - { joint: joint.side-bottom, connector: minifix }
        - { joint: joint.side-top, connector: minifix }
        - { joint: joint.side-top, connector: minifix }
        - { joint: joint.bottom-divider, connector: confirmat }
        - { joint: joint.top-divider, connector: confirmat }
        - { joint: joint.side-plinth, connector: minifix, points: [25, 75] }
        - { joint: joint.side-plinth, connector: minifix, points: [25, 75] }
        - { joint: joint.side-plinth-back, connector: minifix, points: [25, 75] }
        - { joint: joint.side-plinth-back, connector: minifix, points: [25, 75] }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-shelf }
        - { joint: joint.divider-shelf }
        - { joint: joint.side-door, points: [100, 697.5, 1295] }
        - { joint: joint.side-door, points: [100, 697.5, 1295] }
        - { joint: joint.side-door, points: [100, 495] }
        - { joint: joint.side-door, points: [100, 495] }
        - { joint: joint.back-side, connector: back-screw }
        - { joint: joint.back-side, connector: back-screw }
        - { joint: joint.back-top, connector: back-screw }
        - { joint: joint.back-bottom, connector: back-screw }
        - { joint: joint.back-divider, connector: back-screw }
        - { joint: joint.back-plinth-back, connector: back-screw }
      fittings:
        - { panel: side-left, connector: leg, side: 2, points: [37, 560] }
        - { panel: side-right, connector: leg, side: 2, points: [37, 560] }
        - { panel: plinth, connector: leg, side: 5, points: [388, 776] }
        - { panel: plinth-back, connector: leg, side: 5, points: [388, 776] }
        - { panel: top, connector: wall-bracket, side: 3, points: [100, 1064] }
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
      plinth: 0
      l4_shift: 0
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
      plinth: 0
      l4_shift: 0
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
  shelf *k*'s lower face is `plinth + k · (t + (height − plinth − 6·t) / 5)`
  above the floor. `l4_shift` (mm, usually 0) moves the **top** left shelf up
  or down from that, e.g. to keep its pins clear of a hinge plate (the plate
  holes are on the same 37 mm line as the front pins).
- **Right section: 1 shelf**, centred on the seam between the upper and lower
  doors (`height − upper_zone − t/2` to its lower face), so the small doors
  close in front of their own compartment. Below it is open hanging space (a
  rail is not part of this rule yet).

Plinth (`plinth`, mm; `0` = none) — a base that lifts the carcass off the floor:

- the **sides still run to the floor**; the **bottom sits `plinth` higher** (its
  side joints get `at: plinth`), and the divider, shelves and lower doors move
  up with it;
- a **plinth board** (`width − 2·t` × `plinth`) closes the front below the
  bottom, between the sides and flush with the carcass front — 18 mm behind the
  door faces, its texture running along its length (`grain: horizontal`). It joins the sides with `joint.side-plinth` (two connectors each,
  `placement.short-joint`), so a plinth must be at least 82 mm;
- a **back plinth board** (same size, just in front of the back panel,
  `joint.side-plinth-back`) closes the rectangle — sides + front + back boards;
- **8 adjustable legs** (`connector.leg`, a *fitting*): 4 in the sides' lower
  ends, 37 mm from front and back, and 2 in each board's lower edge at thirds of
  its length. Each takes 30 kg; the legs add their 22 mm (+ up to 20 mm of
  levelling) to the overall height;
- the **back still covers the full height**, plinth included;
- the overall size does not change: the plinth takes its height from the doors.

With `plinth: 0` the boards, their joints and the legs are left out (`when: plinth`).

Doors — **four full-overlay doors** on Ø35 cup hinges:

- `door_gap` is left at the carcass's outer edges **and** between neighbouring
  doors (split half to each door at a seam).
- **Door sizes are whole millimetres**, rounded down (`floor`): the outer gaps
  stay exactly `door_gap` and the spare fraction goes into the seams — e.g. with
  a 3 mm gap a 555.5 mm door becomes 555 and its seam 4 mm.
- Left and right doors meet at the **divider's centre line**.
- The **upper pair** is `upper_zone` tall (measured from the carcass top to the
  seam); the **lower pair** takes the rest.
- Left doors hinge on the left side, right doors on the right side; hinge count
  follows `placement.hinge-cups` (the 1645 mm lower doors get 4, the 445 mm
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

Back and wall: the back is **screwed** to the sides, top, bottom, divider and
back plinth board (`joint.back-*`, 3.5 × 16 screws ≤ 150 mm apart, no holes), and
**2 anti-tip wall brackets** sit on the top panel's back edge
(`connector.wall-bracket`, fixed on site).

Not covered: hanging rail, handles (fitted on site).
