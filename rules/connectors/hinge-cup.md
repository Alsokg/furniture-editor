---
id: connector.hinge-cup
kind: connector
title: Concealed hinge cup (Ø35)
holes:
  - name: cup
    at: b.inner_face
    v: 22.5
    d: 35
    depth: 12.5
hardware:
  - { name: "Завіса Clip-On 105 накладна з дотягувачем, з монтажною планкою під єврогвинт H-2 Muller", code: "176223", per_point: 1 }
examples:
  - name: 18 mm door
    in: { t_a: 18, t_b: 18 }
    out:
      holes:
        - { name: cup, at: b.inner_face, v: 22.5, d: 35, depth: 12.5, through: false }
---

# Concealed hinge cup

A standard 35 mm cup hinge (Blum Clip, Hettich Sensys and similar). One hole per
hinge, in the door's back face:

- **Cup** — Ø35 × 12.5, blind, its centre **22.5 mm** from the door's hinge
  edge. With a 0 mm mounting plate this gives the usual full-overlay position.

The cup is 12.5 deep, so the door must be at least 15.5 mm thick to keep 3 mm
under it (`constraint.min-wall`) — fine for 16 and 18 mm fronts.

The hinge arm screws to a mounting plate on the side; the plate's holes are not
part of this rule yet.

Hardware: one hinge per cup — **Muller Clip-On 105°, full overlay, soft-close,
with a euro-screw mounting plate H‑2** (`176223`); the plate comes with it.
The 22.5 mm cup position assumes a 0 mm plate; the H‑2 plate makes the door
cover about 2 mm less of the side (≈13 mm instead of 15 with a 3 mm gap).
