---
id: joint.side-bottom
kind: joint
title: Side ↔ bottom butt joint
a: side
b: bottom
connectors: [minifix, confirmat]
select: select.carcass-connector
placement: placement.carcass-32mm
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: freestanding cabinet, side is visible → minifix
    in:
      a: side
      b: bottom
      length: 497
      t_a: 18
      t_b: 18
      conditions: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, caps_ok: false }
    out:
      connector: minifix
      points: [37, 248.5, 460]
      selection: { step: 5 }
  - name: side against a wall, built in the workshop → confirmat
    in:
      a: side
      b: bottom
      length: 497
      t_a: 18
      t_b: 18
      conditions: { outer_face_visible: false, outer_face_reachable: true, reassembly: false, caps_ok: false }
    out:
      connector: confirmat
      selection: { step: 6 }
  - name: panel order does not matter
    in:
      a: bottom
      b: side
      length: 497
      t_a: 18
      t_b: 18
      connector: confirmat
    out:
      joint: joint.side-bottom
      connector: confirmat
  - name: assembled in a niche on 16 mm board → no connector fits
    in:
      a: side
      b: bottom
      length: 497
      t_a: 16
      t_b: 16
      conditions: { outer_face_visible: false, outer_face_reachable: false, reassembly: false, caps_ok: false }
    error: no-connector-fits
  - name: conditions are required when no connector is forced
    in:
      a: side
      b: bottom
      length: 497
      t_a: 18
      t_b: 18
    error: missing-input
---

# Side ↔ bottom butt joint

The **side runs full height**; the **bottom is captured between the two sides**,
so the bottom's end sits against the side's inner face, flush with the side's
lower end. In this rule the side is panel `a` (the one a confirmat would pass
through) and the bottom is panel `b` (its end receives the pilot or bolt).

The joint runs the full carcass depth (front edge to the back panel), so the
`length` input is the carcass depth — e.g. 500 outer depth − 3 mm overlaid back
= 497.

Both minifix and confirmat are mechanically fine here. Which one is used is a
question of whether the side's **outer face** can carry a screw head and whether
it can be reached during assembly — decided by `select.carcass-connector`.

Points are spaced by `placement.carcass-32mm`. Every hole is checked against
ViyarPro's allowed diameters and the minimum material left under blind holes.
