---
id: constraint.hole-spacing
kind: constraint
title: ViyarPro minimum gap between holes on one face
check: min_spacing
min_spacing: 3
exempt_d: [35]
examples:
  - name: a single hole always passes — the gap is checked between holes, by build
    in: { hole: { at: a.inner_face, d: 5, depth: 8.5, through: false }, t: 18 }
    out: { ok: true }
---

# Minimum gap between holes

ViyarPro's limits page: holes on one face need **at least 3 mm of board
between their edges** (Ø35 hinge cups are exempt; they only must not overlap).

This is a pairwise check, so it is not run per joint: `build` applies it to
every pair of face holes on the same face of a panel, from all joints and
fittings together, and fails with `holes-clash` naming both holes. A typical
catch: a shelf pin on the 37 mm line next to a hinge-plate hole.
