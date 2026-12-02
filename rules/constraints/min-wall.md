---
id: constraint.min-wall
kind: constraint
title: Material left under a blind face hole
check: min_wall
min_wall: 3
examples:
  - name: Ø15 cam 13.5 deep in 18 mm board leaves 4.5
    in: { hole: { at: b.inner_face, d: 15, depth: 13.5, through: false }, t: 18 }
    out: { ok: true }
  - name: Ø15 cam 13.5 deep in 16 mm board leaves 2.5
    in: { hole: { at: b.inner_face, d: 15, depth: 13.5, through: false }, t: 16 }
    error: wall-too-thin
  - name: through holes are not limited
    in: { hole: { at: a.inner_face, d: 7, depth: 16, through: true }, t: 16 }
    out: { ok: true }
  - name: end holes run along the panel, not through its thickness
    in: { hole: { at: b.end, d: 8, depth: 34, through: false }, t: 16 }
    out: { ok: true }
---

# Material left under a blind face hole

A blind hole drilled into a face must leave at least **3 mm** of board under it.
Less than that and the drill can break through the far (often visible) face, or
the thin skin cracks when the hardware is tightened.

`depth ≤ thickness − min_wall`, checked for blind holes in a face only. Through
holes go all the way by design, and end holes run along the panel's length, so
their depth is not limited by the thickness.

A too-deep hole is never made shallower to fit: the rule fails, so the caller
learns that the hardware does not fit — e.g. a Minifix 15 cam on 16 mm board.
