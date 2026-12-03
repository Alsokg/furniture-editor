---
name: cabinet-connectors
description: >
  Background knowledge on furniture carcass connectors and hole placement, for
  writing joinery rule files in rules/ (the tools in src/toolsV2 compute the
  answers — call them first). Use when adding or changing connector, joint or
  placement rules, or when
  deciding which fastener a cabinet joint needs: which connector (confirmat,
  minifix/eccentric cam, dowel, shelf pin, hinge cup) fits a given joint type
  and detail orientation, how many connection points to place for a joint of a
  given length, and the exact ViyarPro-compatible hole specs (diameter, depth,
  side/face). Triggers on "connector", "confirmat", "minifix", "eccentric",
  "cam", "dowel", "drilling", "joinery", "how many screws", "hinge boring".
---

# Cabinet connectors — selection & placement

> **Note (2026-12-02):** the generator code this file describes (`src/model/`,
> `src/export/`) was deleted; the project now works only through `rules/` and
> `src/toolsV2/` (call `node src/toolsV2/cli.ts`). Use this file as background
> knowledge when writing new rule files; the old code is in git history at
> commit `0d9c47a`.

This is the domain playbook the drilling generator follows. Every hole it emits
must be both **mechanically correct** (right connector, right count, right
position) and **importable** (diameter in ViyarPro's allowed set). When in
doubt about the format side, see `docs/viyarpro-project-format.md`.

## 1. Hard constraint — ViyarPro allowed hole diameters

Any generated hole MUST use one of these Ø (mm), or the import drops it:

| Hole class | ViyarPro `side` | Allowed Ø (mm) |
|---|---|---|
| Blind, in a **face** | 1 (front) / 6 (back) | 2, 5, 6, 8, 10, 12, **15**, 18, 20, **35** |
| Through, in a **face** | 1 / 6 | 4, 5, **7**, 8, 10 |
| End-face, in an **edge** | 2 / 3 / 4 / 5 | 4.5, **5**, 6, **8**, 10, 11, 12, 13, 14 |
| Countersink | — | 7.1 (`subtype` countersink) |

`side`: 1=front face, 6=back face, 2=left, 3=top, 4=right, 5=bottom edge.
Face holes take `x,y` = position on the face; edge holes take one coord along
the edge and the other = depth-into-thickness (see `drilling.ts` header).

## 2. Connector catalog (with ViyarPro hole sets)

| Connector | Use | Holes (per point) |
|---|---|---|
| **Confirmat** (євровинт) | Default carcass butt joint. Cheap, strong, fast. Head is visible → cap it on show faces. Needs no glue. | Ø7 **through** the passing panel face (side 1/6) + Ø4.5 **end-face** pilot in the mating panel edge, depth 30 (ViyarPro's confirmat holes; Ø5 is not an allowed ViyarPro end diameter). Optional Ø7.1 countersink on the outer face. |
| **Minifix / eccentric cam** (ексцентрик, Rastex 15) | Hidden joints on show surfaces; knock-down furniture (repeated assembly). More holes, higher cost. | Ø15 **blind** cam bore in a face (side 1/6), depth ~13.5, **cam axis 34 mm** (or 24) from the joint edge + Ø8 **end-face** bolt hole in the mating edge, depth ~34 + Ø8/Ø5 channel joining cam bore to the edge. ViyarPro auto-matches the cam hardware to the Ø15+Ø8 pattern. |
| **Minifix + dowel** | Premium: cam clamps, dowel aligns and takes shear. Standard for quality flat-pack. | Minifix set (above) **plus** a Ø8 dowel: Ø8 blind in the face + Ø8 in the mating edge, one per point beside the cam. |
| **Dowel** (шкант, Ø8) | Alignment only, permanent, glued. Not a stand-alone knock-down connector. | Ø8 blind in the face + Ø8 end-face in the edge. |
| **Shelf pin** (полкотримач, Ø5) | Adjustable shelves. | Ø5 **blind** in the side inner face, depth ~10–12. On the 32 mm grid. |
| **Hinge cup** (Ø35) | Doors → carcass (not a carcass connector). | Ø35 **blind** in the door back face (side 6), depth ~12.5, **cup axis ~22 mm** from the hinge edge, at standard heights. Optional Ø5 plate-screw holes in the side. |

## 3. Which connector — decision rules

Apply top-down; first match wins.

1. **Adjustable shelf** → shelf pins (Ø5) only. No fixed connector.
2. **Back panel** → sits in a groove/rebate (+ staples/nails). No cam/confirmat.
3. **Door** → hinge cups (Ø35) + hinge-plate screws. Not a carcass connector.
4. **Carcass butt joint** (vertical side ↔ horizontal top/bottom/**fixed** shelf):
   - The panel is a **visible exterior wall** (a wardrobe/cabinet **side, top, or
     bottom** that will be seen), **or** the piece is flat-pack / re-assemblable
     → **minifix**. A confirmat is a *through* hole and leaves a capped head on
     the show face; minifix is all **blind** bores, so every outer face stays
     clean. Add a dowel per point for extra rigidity/heavy load.
   - Hidden/interior joint (inside the carcass — a **divider** or a **fixed shelf
     captured between other panels**), or a head that will be capped/unseen →
     **confirmat** is fine (cheaper, faster).
5. **Pure alignment, glued, permanent** → dowels.

### Rule of thumb for a freestanding wardrobe/cabinet

**The whole outer box — the two sides, the top, and the bottom — uses minifix**
(no visible confirmat caps anywhere on the exterior). This is exactly the case
where confirmat "is OK mechanically but wrong for a show surface."

**Built-in / tight niche (space limited left–right):** use **minifix for the
ENTIRE carcass, dividers included.** When a tall cabinet is assembled *in place*
(you can't tip a pre-built 2 m box into a closed alcove) and its sides sit
against the walls, minifix is the only common connector — it's **knock-down and
tightened from the inside/front**, needing no access to the outer side faces.
Confirmat is driven *through the outer side face*, which the walls block, so it
can't be assembled in place. Minifix also works fine when pre-assembled, so it's
the safe choice whenever the install space is constrained. In the editor a
single `boxConnector` drives all box **and divider** joints together.

Notes:
- Confirmat and minifix are the two carcass workhorses; pick by *visibility +
  knock-down need*, not by strength (both are strong enough for a box).
- A single cabinet can mix: minifix on the outer box, confirmats on internal
  dividers/shelves.

## 4. Orientation — which panel gets which hole

Carcass joints are always a **vertical panel** (side) meeting the **end** of a
**horizontal panel** (top/bottom/fixed shelf) at a right angle.

- The **face hole** (through for confirmat, cam bore for minifix) goes in the
  panel you drill *into the flat* of; the **edge hole** (pilot/bolt) goes in the
  panel whose **end** butts the joint.
- **Confirmat**: screw passes **through the side face** (Ø7) into the **top/
  bottom end** (Ø4.5). So: face hole on the side, edge hole on the horizontal.
- **Minifix**: put the **cam (Ø15)** where its bore stays hidden and won't
  collide — usually the **horizontal panel's face** (top/bottom/shelf), with the
  **bolt (Ø8)** into the **side edge**; flip if the show-face rule says
  otherwise. Cam axis sits 34 mm from the jointed edge.
- Never put a through/cam bore where it breaks a finished exterior face —
  that is exactly the case that forces minifix over confirmat.

## 5. How many points — count by joint length

Per joint edge, along the joint length `L` (mm — usually the cabinet **depth**
for side↔top/bottom, the **width** for a shelf front rail, etc.):

```
endInset      = 37            // first point from each end (32 mm system)
targetSpacing = 256           // practical on-center (= 8 × 32); heavy-duty: 128
n = max(2, ceil((L - 2*endInset) / targetSpacing) + 1)
positions = n points evenly spaced from endInset to (L - endInset)
```

- **Minimum 2** per joint, always.
- WIC/AWI upper bound: first within **37 mm** of the edge, then **≤128 mm**
  on-center. Use 128 for heavy/loaded joints, 256 for normal casework.
- Field-checked counts (WoodWeb) as a sanity check:

| Joint length L (mm) | Confirmats |
|---|---|
| ≤ 305 (12″) | 2 |
| ~380–530 (15–20″) | 3 |
| ~530–610 (21–24″) | 4 |
| ~760 (30″) | 5–6 |

- Prefer positions on the **32 mm grid** (offsets that are `37 + k·32`) so they
  co-exist with system holes (shelf pins, hinges).
- Minifix follows the same count/spacing as confirmat. Dowels (when paired)
  sit beside each cam at the same points.

## 6. How to drill — exact hole set per joint

A carcass joint is a **vertical panel A** meeting the **END of a horizontal
panel B** at 90°. Place N points along the joint (the cabinet **depth**) per §5,
at the **same depth coordinate on both panels** so the holes line up. All blind
depths are clamped to `thickness − 3 mm` so a bore never breaks the far face.

### Confirmat (Ø7) — through, visible head (hidden/interior joints)

Per point, two holes:
- **Panel A (screw enters through — the side):** Ø7 **through** hole in the
  FACE, on the joint centreline (aligned with B's mid-thickness). ViyarPro
  `side` = the face (1/6); depth = through. Optional Ø7.1 countersink on the
  outer face for the cap.
- **Panel B (horizontal):** Ø4.5 **end-face** pilot in the END edge, on
  mid-thickness, depth 30. ViyarPro `side` = 2/3/4/5.

### Minifix / eccentric cam (Ø15 + Ø8) — hidden, for the visible outer box

Per point, **three blind bores** (nothing shows on any exterior face):
1. **Panel A (upright/side) — bolt anchor:** Ø8 **blind** hole in the **inner**
   FACE at the joint position, depth ~11. The dowel-bolt's threaded end seats
   here and protrudes into B's edge. `side` = the inner face (1/6).
2. **Panel B (horizontal) — cross hole:** Ø8 **end-face** hole in the END edge,
   on mid-thickness, depth ~34 — the bolt passes through this into the cam.
   `side` = 2/3/4/5.
3. **Panel B — cam housing:** Ø15 **blind** bore in the **hidden** FACE (top's
   underside / bottom's topside), **axis 34 mm** (or 24) from the end edge,
   depth ~13.5. It must intersect the Ø8 cross hole. `side` = 1/6.

ViyarPro auto-matches the eccentric hardware to the Ø15 + Ø8 pattern. **The cam
and the bolt anchor must land on faces that stay hidden** (the interior faces of
the box) — that is the entire reason to pick minifix for a visible cabinet.

*Minifix + dowel:* add a Ø8 blind (face) + Ø8 end-face (edge) beside each cam,
at the same points, for shear rigidity.

### Shelf pin (Ø5) and hinge cup (Ø35)

- **Shelf pin:** Ø5 blind in the bounding wall's inner face at the shelf height,
  2 per wall (≈37 mm from front & back), depth `min(12, thickness − 3)`. A
  divider carries pins on **both** faces (one per neighbouring section).
- **Hinge cup:** Ø35 blind in the door **back** face, axis ≈22 mm from the hinge
  edge, at the hinge heights (2 up to 900 mm door, 3 to 1600, 4 to 2000), depth
  `min(12.5, thickness − 3)`. Short doors fall back to one centred cup so two
  Ø35 cups can't overlap.

## 7. Mapping to the generator

`src/model/drilling.ts` produces `Drill[]` per panel in the detail's ViyarPro
flat frame (shared geometry from `src/model/layout.ts`, so hole and panel
positions can't drift); the exporter emits each as
`<operation type="drilling" side x y xo yo xl yl d depth>`.

Implemented, switched by `params.boxConnector` ('minifix' | 'confirmat') which
drives **all box AND divider joints** together:
- **confirmat:** Ø7 through in the side/top/bottom face + Ø5 end pilots (old generator; now Ø4.5 × 30 per ViyarPro); divider
  = Ø7 through the top/bottom into the divider ends.
- **minifix:** Ø8 bolt anchor in the side/top/bottom face (blind) + Ø15 cam
  (@34 mm from the end) + Ø8 cross-hole in the mating end; same set on the
  divider ends.
Plus **shelf pins** (Ø5, both divider faces), **hinge cups** (Ø35, scaled by
door height). Counts scale by depth per §5; blind depths clamped (§6);
short-door hinge overlap guarded.

**Face conventions (confirmed 2026-12-03 by a test import):** ViyarPro's part
view is a drawing of side 1, side-6 holes use the same x/y seen through the
board, edge 2 is x = 0. A panel's data must be a right-handed drawing of side 1;
toolsV2 mirrors opposite-handed panels (right side, divider facing left, bottom)
using each panel's `face1`.

## Sources

- Confirmat spacing (WIC: 37 mm from edge, ≤128 mm o.c.; counts by width):
  WoodWeb knowledge base — Confirmat Screw Spacing.
- Confirmat screw / 32 mm cabinetmaking system — Wikipedia.
- Minifix vs confirmat selection; minifix hidden/knock-down; cam Ø15, axis
  24/34 mm, bolt Ø8, ~14 mm cam depth — Häfele product data & furniture-maker
  guides (mebeldok, aks.by, alibaba buying guide).
