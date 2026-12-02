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
    d: 4.5
    depth: 30
hardware:
  - { name: "Конфірмат (стяжка) оцинков. 7,0х50 мм під шестигранник", code: "190106", per_point: 1 }
examples:
  - name: 18 mm board
    in: { t_a: 18, t_b: 18 }
    out:
      holes:
        - { name: through, at: a.inner_face, v: 9, d: 7, depth: 18, through: true }
        - { name: pilot, at: b.end, v: 9, d: 4.5, depth: 30, through: false }
---

# Confirmat — one-piece carcass screw

Hardware: confirmat (євровинт) 7×50. Two holes per connection point:

1. **Through-hole** — Ø7, all the way through panel `a`, centred on `b`'s
   thickness. The screw is driven from `a`'s **outer face**, so its head stays
   visible there (it can be covered with a plastic cap or sticker).
2. **Pilot** — Ø4.5 × 30 into `b`'s end, centred in its thickness. The screw
   thread cuts into this. These are ViyarPro's confirmat holes (its
   "hardware for holes" table: face "7мм (сквозное)", end "4,5х30мм"); a Ø5
   end hole is not on ViyarPro's list of end-hole diameters.

Hardware: one **7×50** confirmat per point — viyar.ua code `190106` (plain;
the Muller one is `190250`). 7×50 is the size for 18 mm board: 18 through the
face, 32 into the end. Not 7×70 — that is for thicker joints and runs ~52 mm
into the end, past the 30 mm pilot. On 16 mm board use 6.4×50 (`190258`).

Strengths: cheapest and fastest (two holes, one screw), and the stiffest butt
joint in chipboard. Weaknesses: the head shows on `a`'s outer face; the outer
face must be reachable with a drill during assembly; the thread strips out of
chipboard after one or two re-assemblies.
