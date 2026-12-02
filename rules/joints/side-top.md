---
id: joint.side-top
kind: joint
title: Side ↔ top butt joint
a: side
b: top
connectors: [minifix, confirmat]
select: select.carcass-connector
placement: placement.carcass-32mm
constraints: [constraint.viyar-diameters, constraint.min-wall]
examples:
  - name: freestanding cabinet, side is visible → minifix
    in:
      a: side
      b: top
      length: 497
      t_a: 18
      t_b: 18
      conditions: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, caps_ok: false }
    out:
      connector: minifix
      points: [37, 248.5, 460]
  - name: flat holes on the side are measured down from its top end
    in:
      a: side
      b: top
      length: 497
      t_a: 18
      t_b: 18
      connector: confirmat
      flat: { b_end: left, b_width: 564, a_height: 720 }
    out:
      flat:
        side:
          - { side: 1, x: 711, y: 37, d: 7 }
          - { side: 1, x: 711, y: 248.5, d: 7 }
          - { side: 1, x: 711, y: 460, d: 7 }
  - name: side height is required for the side's flat holes
    in:
      a: side
      b: top
      length: 497
      t_a: 18
      t_b: 18
      connector: confirmat
      flat: { b_end: left, b_width: 564 }
    error: missing-input
---

# Side ↔ top butt joint

The mirror of `joint.side-bottom`: the **side runs full height** and the **top
is captured between the two sides**, flush with the side's upper end. The side
is panel `a` (a confirmat would pass through it), the top is panel `b`.

Everything else — connector choice, spacing, constraints — is the same as for
the bottom, because the mechanics are the same. Only the position on the side
differs: the holes sit `t_b / 2` below the side's **top** end, so the side's
flat-frame position needs the side height (`flat.a_height`).

The top's **inner face** is its lower face. For a minifix the cam goes there, so
it is hidden from above — this matters on a low cabinet whose top is seen.
