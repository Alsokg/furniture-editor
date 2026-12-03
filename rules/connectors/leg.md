---
id: connector.leg
kind: connector
title: Adjustable furniture leg M6 Ø18 in a screw-in sleeve
holes:
  - name: sleeve
    at: b.end
    v: t_b / 2
    d: 8
    depth: 13
hardware:
  - { name: "Ніжка меблева регульована М6, Ø 18 мм", code: "11354", per_point: 1 }
  - { name: "Муфта М6 L=12,5 D=8, угвинчувана, для меблевих опор, цинк, нерозтискна, Smart", code: "11353", per_point: 1 }
examples:
  - name: 18 mm board edge
    in: { t_a: 18, t_b: 18 }
    out:
      holes:
        - { name: sleeve, at: b.end, v: 9, d: 8, depth: 13, through: false }
---

# Adjustable leg

Hardware per point (viyar.ua):
- **leg** `11354` — "Ніжка меблева регульована М6, Ø 18 мм": black plastic,
  22 mm high, 20 mm of adjustment, **30 kg** per leg;
- **sleeve** `11353` — screw-in M6 sleeve for an Ø8 seat ("D=8"), L = 12.5, zinc.

Used as a **fitting** (on one panel, not a joint): the sleeve screws into the
panel's **lower edge**, centred in its thickness, and the leg screws into the
sleeve. The Ø18 foot matches an 18 mm board edge.

Hole: **Ø8 × 13** end hole, centred in the board edge (5 mm of board each
side), 13 deep for the 12.5 mm sleeve. viyar.ua names sleeves by their hole —
"D=8" is the Ø8 seat (as the DU232 sleeve "D=8 L=11" sits in an Ø8 × 11 hole);
an M6 sleeve cannot be only 8 mm across the outside, and comparable M6 screw-in
sleeves for chipboard list an 8–9 mm pilot. Ø8 is an allowed ViyarPro end
diameter.

Load: count legs from the furniture's weight — 30 kg each. An empty
2.4 m two-section wardrobe in 18 mm board weighs about 110 kg; with contents it
wants 8 legs.
