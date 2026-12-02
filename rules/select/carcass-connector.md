---
id: select.carcass-connector
kind: select
title: Choose minifix or confirmat for a carcass joint
inputs: [outer_face_visible, outer_face_reachable, reassembly, caps_ok]
computed: [minifix_fits]
steps:
  - when: { outer_face_reachable: false, minifix_fits: false }
    error: no-connector-fits
    message: Outer face cannot be reached and minifix does not fit — needs other hardware or glued pre-assembly.
  - when: { minifix_fits: false }
    use: confirmat
  - when: { outer_face_reachable: false }
    use: minifix
  - when: { reassembly: true }
    use: minifix
    note: Add a dowel per point for re-assembled furniture (connector.dowel is not defined yet).
  - when: { outer_face_visible: true, caps_ok: false }
    use: minifix
  - use: confirmat
examples:
  - name: freestanding, visible side
    in: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, caps_ok: false, minifix_fits: true }
    out: { use: minifix, step: 5 }
  - name: visible side but caps are acceptable
    in: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, caps_ok: true, minifix_fits: true }
    out: { use: confirmat, step: 6 }
  - name: hidden side, built in the workshop
    in: { outer_face_visible: false, outer_face_reachable: true, reassembly: false, caps_ok: false, minifix_fits: true }
    out: { use: confirmat, step: 6 }
  - name: assembled in a niche
    in: { outer_face_visible: false, outer_face_reachable: false, reassembly: false, caps_ok: false, minifix_fits: true }
    out: { use: minifix, step: 3 }
  - name: flat-pack
    in: { outer_face_visible: false, outer_face_reachable: true, reassembly: true, caps_ok: false, minifix_fits: true }
    out: { use: minifix, step: 4 }
  - name: thin board, reachable
    in: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, caps_ok: false, minifix_fits: false }
    out: { use: confirmat, step: 2 }
  - name: thin board in a niche
    in: { outer_face_visible: false, outer_face_reachable: false, reassembly: false, caps_ok: false, minifix_fits: false }
    error: no-connector-fits
  - name: a missing condition is an error
    in: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, minifix_fits: true }
    error: missing-input
---

# Minifix or confirmat?

The question is about **panel `a`'s outer face** — the face a confirmat would be
driven through, leaving its head visible. For a side ↔ bottom joint that is the
outside of the side.

Inputs, all required (the tool never assumes one):

| Input | Meaning |
|---|---|
| `outer_face_visible` | Will that outer face be seen once installed? Freestanding side: yes. Side against a wall or another cabinet: no. Top of a 2 m wardrobe: no. |
| `outer_face_reachable` | Can a drill reach that face during assembly? Built in the workshop: yes. Assembled inside a niche: no. |
| `reassembly` | Will the furniture be taken apart and moved (flat-pack, moving house)? |
| `caps_ok` | Are plastic caps or stickers over confirmat heads acceptable? |

Computed, not asked: `minifix_fits` — the minifix holes pass every constraint of
the joint (e.g. the board is thick enough for the Ø15 cam).

Steps, first match wins:

1. Outer face unreachable **and** minifix does not fit → **error**: neither works.
2. Minifix does not fit → **confirmat**.
3. Outer face unreachable → **minifix** (a screw cannot be driven through a face against a wall).
4. Re-assembly → **minifix** (+ dowel): confirmats strip out of chipboard.
5. Outer face visible and caps not acceptable → **minifix**.
6. Otherwise → **confirmat**: cheaper, faster, stiffer.

The choice is **per joint**: a cabinet standing against a wall on its left gets
confirmats on the left joints and minifix on the right.
