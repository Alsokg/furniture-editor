---
id: constraint.viyar-diameters
kind: constraint
title: ViyarPro allowed hole diameters
check: allowed_diameters
allowed:
  face_blind: [2, 5, 6, 8, 10, 12, 15, 18, 20, 35]
  face_through: [4, 5, 7, 8, 10]
  end: [4.5, 6, 8, 10, 11, 12, 13, 14]
examples:
  - name: Ø15 cam in a face
    in: { hole: { at: b.inner_face, d: 15, depth: 13.5, through: false }, t: 18 }
    out: { ok: true }
  - name: Ø7 confirmat through a face
    in: { hole: { at: a.inner_face, d: 7, depth: 18, through: true }, t: 18 }
    out: { ok: true }
  - name: Ø7 blind in a face is not importable
    in: { hole: { at: a.inner_face, d: 7, depth: 10, through: false }, t: 18 }
    error: diameter-not-allowed
  - name: Ø5 in an end is not on ViyarPro's list
    in: { hole: { at: b.end, d: 5, depth: 30, through: false }, t: 18 }
    error: diameter-not-allowed
  - name: Ø15 in an end is not importable
    in: { hole: { at: b.end, d: 15, depth: 20, through: false }, t: 18 }
    error: diameter-not-allowed
---

# ViyarPro allowed hole diameters

ViyarPro drops any hole whose diameter is not in its list for that hole class,
so a hole outside these sets would silently disappear on import. The engine
rejects it instead.

| Hole class | Where | Allowed Ø, mm |
|---|---|---|
| `face_blind` | blind, in a face (ViyarPro side 1 / 6) | 2, 5, 6, 8, 10, 12, 15, 18, 20, 35 |
| `face_through` | through a face | 4, 5, 7, 8, 10 |
| `end` | in an edge (ViyarPro side 2–5) | 4.5, 6, 8, 10, 11, 12, 13, 14 |

Source: ViyarPro's limitations page
(https://vp.viyar.ua/service/doc/?cid=dsp&s=limitations, read 2026-12-02). It
has no Ø5 end hole, so the old Ø5 confirmat pilot is now Ø4.5.
