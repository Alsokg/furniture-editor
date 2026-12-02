---
id: connector.minifix
kind: connector
title: Minifix 15 (Ø15 cam + Ø8 bolt)
holes:
  - name: bolt
    at: a.inner_face
    v: t_b / 2
    d: 8
    depth: 11
  - name: cross
    at: b.end
    v: t_b / 2
    d: 8
    depth: 34
  - name: cam
    at: b.inner_face
    v: 34
    d: 15
    depth: 13.5
hardware:
  - { name: "Ексцентрикова стяжка Rastex 15/18, цинк (9056599) Hettich", code: "61281", per_point: 1 }
  - { name: "Дюбель Twister під Rastex DU232 (9047644) Hettich", code: "57722", per_point: 1 }
  - { name: "Муфта під єврогвинт L=11 D=8, забивна, для Rastex DU232, пластик, нерозтискна, №49 (9015676) Hettich", code: "116765", per_point: 1 }
examples:
  - name: 18 mm board
    in: { t_a: 18, t_b: 18 }
    out:
      holes:
        - { name: bolt, at: a.inner_face, v: 9, d: 8, depth: 11, through: false }
        - { name: cross, at: b.end, v: 9, d: 8, depth: 34, through: false }
        - { name: cam, at: b.inner_face, v: 34, d: 15, depth: 13.5, through: false }
---

# Minifix 15 — hidden cam-and-bolt connector

Hardware: Häfele Minifix 15 (or equivalent "eccentric" / Rastex 15). Three holes
per connection point:

1. **Bolt** — Ø8 × 11, blind, in panel `a`'s inner face, centred on `b`'s
   thickness. The connecting bolt screws in here.
2. **Cross-hole** — Ø8 × 34, into `b`'s end, centred in its thickness. The bolt
   shank passes through it to reach the cam.
3. **Cam** — Ø15 × 13.5, blind, in `b`'s inner face, its axis **34 mm** from the
   end. The cam grabs the bolt head; turning it pulls the joint tight.

Every hole is blind, so no face of the cabinet shows hardware, and the cam is
turned from inside — the box can be assembled where the outer faces cannot be
reached (a niche, against walls). It can also be taken apart and re-assembled.

Limits:
- The cam needs 13.5 mm plus at least 3 mm left under it (`constraint.min-wall`),
  so the captured panel must be about **16.5 mm or thicker**. On 16 mm board
  this rule fails rather than silently using a shallower hole.
- On its own a minifix lets the box rack slightly; the nailed back panel gives
  most of the stiffness. For re-assembled furniture or heavy loads add a dowel
  per point (a `connector.dowel` rule is not defined yet).
- The cam must still be reachable with a screwdriver after assembly — not
  checked yet.

Hardware, per point (Hettich Rastex — the pair ViyarPro's own docs cite):
- cam **Rastex 15/18** (`61281`) — the 15/18 size is for 18 mm board;
- dowel **Twister DU232** (`57722`);
- press-in **sleeve D=8 L=11** for DU232 (`116765`) — it fills the Ø8 × 11 bolt
  hole and the dowel screws into it, so the holes above need no change.

Check: Rastex comes in 24 and 34 mm cam spacings; this rule puts the cam axis
34 mm from the end with an Ø8 × 34 end hole (ViyarPro's preset is 8 × 28, which
it says suits both). Confirm DU232 is the 34 mm version, or move the cam to 24.
