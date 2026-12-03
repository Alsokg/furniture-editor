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
  - name: plate-lower
    at: a.inner_face
    v: 37
    d: 5
    depth: 12
    u_offset: -16
  - name: plate-upper
    at: a.inner_face
    v: 37
    d: 5
    depth: 12
    u_offset: 16
hardware:
  - { name: "Завіса Clip-On 105 накладна з дотягувачем, з монтажною планкою під єврогвинт H-2 Muller", code: "176223", per_point: 1 }
examples:
  - name: 18 mm door
    in: { t_a: 18, t_b: 18 }
    out:
      holes:
        - { name: cup, at: b.inner_face, v: 22.5, d: 35, depth: 12.5, through: false }
        - { name: plate-lower, at: a.inner_face, v: 37, d: 5, depth: 12, u_offset: -16 }
        - { name: plate-upper, at: a.inner_face, v: 37, d: 5, depth: 12, u_offset: 16 }
---

# Concealed hinge cup

A standard 35 mm cup hinge (Blum Clip, Hettich Sensys and similar). One hole per
hinge, in the door's back face:

- **Cup** — Ø35 × 12.5, blind, its centre **22.5 mm** from the door's hinge
  edge. With a 0 mm mounting plate this gives the usual full-overlay position.

The cup is 12.5 deep, so the door must be at least 15.5 mm thick to keep 3 mm
under it (`constraint.min-wall`) — fine for 16 and 18 mm fronts.

The hinge arm clips onto a **mounting plate** screwed to the side with euro
screws, which need pre-drilled holes:

- **Plate holes** — 2 × Ø5 × 12, blind, in the side's inner face (panel `a`),
  on the **37 mm line** from the side's front edge (`v`), **16 mm above and
  below** the cup's height (`u_offset`) — a cross plate on the 32 mm system.

Check the chosen plate's drawing: a plate with a different hole pattern needs
its own rule. The plate's body also covers about ±25 mm around the cup height
on the 37 mm line, so a shelf pin there cannot be used even when its hole
clears the plate holes by the 3 mm `constraint.hole-spacing` asks for — keep
shelf pins out of that zone.

Hardware: one hinge per cup — **Muller Clip-On 105°, full overlay, soft-close,
with a euro-screw mounting plate H‑2** (`176223`); the plate comes with it.
The 22.5 mm cup position assumes a 0 mm plate; the H‑2 plate makes the door
cover about 2 mm less of the side (≈13 mm instead of 15 with a 3 mm gap).
