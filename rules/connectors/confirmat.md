---
id: connector.confirmat
kind: connector
title: Confirmat 7×50 (one-piece screw)
holes:
  - name: through
    at: a.inner_face
    v: t_b / 2
    d: 7
    depth: t_a
    through: true
  - name: pilot
    at: b.end
    v: t_b / 2
    d: 5
    depth: 34
examples:
  - name: 18 mm board
    in: { t_a: 18, t_b: 18 }
    out:
      holes:
        - { name: through, at: a.inner_face, v: 9, d: 7, depth: 18, through: true }
        - { name: pilot, at: b.end, v: 9, d: 5, depth: 34, through: false }
---

# Confirmat — one-piece carcass screw

Hardware: confirmat (євровинт) 7×50. Two holes per connection point:

1. **Through-hole** — Ø7, all the way through panel `a`, centred on `b`'s
   thickness. The screw is driven from `a`'s **outer face**, so its head stays
   visible there (it can be covered with a plastic cap or sticker).
2. **Pilot** — Ø5 × 34 into `b`'s end, centred in its thickness. The screw
   thread cuts into this.

Strengths: cheapest and fastest (two holes, one screw), and the stiffest butt
joint in chipboard. Weaknesses: the head shows on `a`'s outer face; the outer
face must be reachable with a drill during assembly; the thread strips out of
chipboard after one or two re-assemblies.
