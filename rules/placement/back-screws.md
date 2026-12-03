---
id: placement.back-screws
kind: placement
title: Back panel screws — at most 150 mm apart, 30 mm from each end
inset: 30
max_step: 150
min_count: 2
min_spacing: 32
examples:
  - name: 2400 mm side → 17 screws
    in: { length: 2400 }
    out: { points: [30, 176.25, 322.5, 468.75, 615, 761.25, 907.5, 1053.75, 1200, 1346.25, 1492.5, 1638.75, 1785, 1931.25, 2077.5, 2223.75, 2370] }
  - name: 1084 mm top → 8 screws
    in: { length: 1084 }
    out: { points: [30, 176.286, 322.571, 468.857, 615.143, 761.429, 907.714, 1054] }
---

# Back panel screws

A 3 mm HDF back is what keeps a tall carcass square, so it is screwed to every
edge behind it — the sides, top, bottom, divider and the back plinth board:

- first and last screw **30 mm from each end** (clear of the corners);
- in between **at most 150 mm apart**, spread evenly;
- at least 2 per edge.

The joint `length` is the edge's length (a side: its height; the top: its width).
