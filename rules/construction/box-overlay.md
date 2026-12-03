---
id: construction.box-overlay
kind: construction
title: One-section box with an overlay back and one overlay door
inputs: [width, height, depth, t, t_back, door_gap]
panels:
  - { id: side-left, role: side, name: Side, w: depth - t_back, h: height, t: t, grain: vertical, edging: [front], face1: '+x', place: { x: 0, y: 0, z: 0, plane: side } }
  - { id: side-right, role: side, name: Side, w: depth - t_back, h: height, t: t, grain: vertical, edging: [front], face1: '-x', place: { x: width - t, y: 0, z: 0, plane: side } }
  - { id: top, role: top, name: Top, w: width - 2 * t, h: depth - t_back, t: t, grain: horizontal, edging: [front], face1: '-y', place: { x: t, y: height - t, z: 0, plane: flat } }
  - { id: bottom, role: bottom, name: Bottom, w: width - 2 * t, h: depth - t_back, t: t, grain: horizontal, edging: [front], face1: '+y', place: { x: t, y: 0, z: 0, plane: flat } }
  - { id: back, role: back, name: Back, w: width, h: height, t: t_back, grain: vertical, edging: [], face1: '-z', place: { x: 0, y: 0, z: depth - t_back, plane: front } }
  - { id: door, role: door, name: Door, w: width - 2 * door_gap, h: height - 2 * door_gap, t: t, grain: vertical, edging: [front, back, left, right], face1: '-z', place: { x: door_gap, y: door_gap, z: 0 - t, plane: front } }
joints:
  - { a: side-left, b: bottom, length: depth - t_back, b_end: left, outer_face: left }
  - { a: side-right, b: bottom, length: depth - t_back, b_end: right, outer_face: right }
  - { a: side-left, b: top, length: depth - t_back, b_end: left, outer_face: left }
  - { a: side-right, b: top, length: depth - t_back, b_end: right, outer_face: right }
  - { a: side-left, b: door, length: height - 2 * door_gap, at: door_gap, b_end: left }
examples:
  - name: 600 × 720 × 500 freestanding box
    in:
      construction: construction.box-overlay
      width: 600
      height: 720
      depth: 500
      t: 18
      t_back: 3
      door_gap: 3
      faces:
        left: { outer_face_visible: true, outer_face_reachable: true }
        right: { outer_face_visible: true, outer_face_reachable: true }
      conditions: { reassembly: false, caps_ok: false }
    out:
      panels:
        - { id: side-left, cut: { w: 497, h: 720, t: 18 } }
        - { id: side-right, cut: { w: 497, h: 720, t: 18 } }
        - { id: top, cut: { w: 564, h: 497, t: 18 } }
        - { id: bottom, cut: { w: 564, h: 497, t: 18 } }
        - { id: back, cut: { w: 600, h: 720, t: 3 }, drills: [] }
        - { id: door, cut: { w: 594, h: 714, t: 18 } }
      joints:
        - { joint: joint.side-bottom, connector: minifix }
        - { joint: joint.side-bottom, connector: minifix }
        - { joint: joint.side-top, connector: minifix }
        - { joint: joint.side-top, connector: minifix }
        - { joint: joint.side-door, connector: hinge-cup }
  - name: left side against a wall → confirmat on the left joints only
    in:
      construction: construction.box-overlay
      width: 600
      height: 720
      depth: 500
      t: 18
      t_back: 3
      door_gap: 3
      faces:
        left: { outer_face_visible: false, outer_face_reachable: true }
        right: { outer_face_visible: true, outer_face_reachable: true }
      conditions: { reassembly: false, caps_ok: false }
    out:
      joints:
        - { connector: confirmat }
        - { connector: minifix }
        - { connector: confirmat }
        - { connector: minifix }
        - { connector: hinge-cup }
  - name: a face's conditions are required
    in:
      construction: construction.box-overlay
      width: 600
      height: 720
      depth: 500
      t: 18
      t_back: 3
      door_gap: 3
      faces:
        left: { outer_face_visible: true, outer_face_reachable: true }
      conditions: { reassembly: false, caps_ok: false }
    error: missing-input
---

# One-section box with an overlay back and one overlay door

The simplest carcass:

- **Sides run full height**; their depth stops at the back: `depth − t_back`.
- **Top and bottom are captured between the sides**: `width − 2·t` wide.
- **The back overlays the whole rear** (`width × height`) and is nailed or
  stapled — no drilling, so it has no joint here.
- **One full-overlay door** covers the front, smaller by `door_gap` on every
  edge, hinged on the **left** side.

Edge banding: carcass parts get the front edge; the door gets all four edges;
the back none. (Banding will become its own rule later.)

Joint inputs:
- `outer_face` names which face's conditions decide the connector: the input's
  `faces.left` / `faces.right` (`outer_face_visible`, `outer_face_reachable`)
  are merged with the shared `conditions` (`reassembly`, `caps_ok`). This is how
  one box gets different connectors on its two sides.
- `b_end` says which end of the captured panel the joint is at (for the door:
  its hinge edge).
