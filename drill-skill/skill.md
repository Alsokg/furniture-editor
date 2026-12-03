---
name: drill-skill
description: >
  Complete, self-contained reference for generating furniture joinery drilling
  and exporting it to ViyarPro (.project). Covers the ViyarPro hole format and
  coordinate system, allowed diameters, every connector's exact hole set and
  how to drill it (confirmat, minifix/eccentric cam, dowel, shelf pin, hinge
  cup), connector selection (visibility + orientation, "outer box → minifix"),
  count/spacing by joint length, multi-section geometry (dividers, per-section
  shelves), the furniture-editor generator design, edge-case guards, unverified
  face conventions, and the 3D drill visualization. Use for anything touching
  drilling/joinery/hole export in this project.
---

# Furniture drilling — complete reference

> **Note (2026-12-02):** the generator code this file describes (`src/model/`,
> `src/export/`) was deleted; the project now works only through `rules/` and
> `src/toolsV2/` (call `node src/toolsV2/cli.ts`). Use this file as background
> knowledge when writing new rule files; the old code is in git history at
> commit `0d9c47a`.

Everything needed to place mechanically-correct joinery holes and emit them so
ViyarPro accepts them. Two hard requirements for every hole: **mechanically
right** (connector, count, position) and **importable** (diameter legal for its
hole class, §3). Companion docs: `docs/viyarpro-project-format.md` (file format),
`.claude/skills/cabinet-connectors/SKILL.md` (connector-selection playbook).

## 1. ViyarPro `.project` drilling format

- A `.project` is `windows-1251`-declared… no — write it **UTF-8** (declare
  `encoding="utf-8"`); it is read byte-level on the plaintext import path, and a
  windows-1251 declaration mojibakes Cyrillic. Prefer **ASCII part/material
  names** to sidestep encoding entirely.
- Structure: `project → viyar (version=27) → materials + details`. Each `detail`
  carries `<edges>` and, when drilled, `<operations>`.
- Each hole is one operation node:

```xml
<operation id="N" type="drilling" side="S" x="X" y="Y" xo="X" yo="Y"
           xl="0" yl="0" d="D" depth="DEPTH" />
```

- `side` 1–6 (§2). `d` = diameter, `depth` = bore depth (through holes: the
  exporter writes `thickness + 5`). `xo/yo` mirror `x/y`; `xl/yl` are 0.
- **Export must be UNENCRYPTED** in practice: ViyarPro's web client crashes on
  SJCL-encrypted files ("sjcl is not defined"); a plaintext `.project` skips
  that path and reaches the same backend. (Encryption via `sjcl.encrypt(PASSWORD,
  xml)` with `PASSWORD=c928f718…` = their `apiKeys.bazis` still exists as a
  fallback.)
- Dimensions must be **whole millimetres** — fractional section widths produce
  16-digit floats that break import; round part sizes.

## 2. Coordinate system & the flat frame

Every hole is expressed in the panel's **ViyarPro flat frame**: the part laid
flat, origin at the **lower-left corner, front face up**, `widthFull` along X,
`heightFull` along Y, thickness = the normal.

`side` codes (from the converter's `ViyarDrilling`):

| side | meaning | hole coords |
|---|---|---|
| 1 | front face | x,y = position on the face |
| 6 | back face | x,y = position on the face |
| 2 | left edge (X=0) | x = depth-into-thickness, y = along the edge |
| 4 | right edge (X=widthFull) | x = depth-into-thickness, y = along the edge |
| 5 | bottom edge (Y=0) | x = along the edge, y = depth-into-thickness |
| 3 | top edge (Y=heightFull) | x = along the edge, y = depth-into-thickness |

- **Face holes** (1/6): blind bores (cam, shelf pin, hinge cup) or through
  (confirmat). `x,y` are the flat position.
- **Edge holes** (2–5): end-grain bores (pilots, minifix cross hole). One coord
  runs **along the edge**, the other is the **through-thickness** position
  (mid-thickness = `t/2`).

`widthFull`/`heightFull` mapping: for a `grain:'vertical'` part
`widthFull = cut.h, heightFull = cut.w`; otherwise `widthFull = cut.w`. To map a
flat hole back to 3D (for rendering), derive the axes from the panel itself:
`n` = the dim equal to thickness; `u` = the remaining dim equal to widthFull;
`v` = the last (see `Viewport.tsx` `frame()`/`drillOffset()`).

## 3. Allowed hole diameters (hard constraint)

| Hole class | side | Allowed Ø (mm) |
|---|---|---|
| Blind in a **face** | 1 / 6 | 2, 5, 6, 8, 10, 12, **15**, 18, 20, **35** |
| Through in a **face** | 1 / 6 | 4, 5, **7**, 8, 10 |
| **End-face** (edge) | 2 / 3 / 4 / 5 | 4.5, **5**, 6, **8**, 10, 11, 12, 13, 14 |
| Countersink | — | 7.1 (`subtype`) |

Allowed drilling ranges (Elecran/3DC doc): blind 2/5/6/8/10/12/15/18/20/**35**;
through 4/5/**7**/8/10; end-face 4.5/5/6/8/10/11/12/13/14; countersink 7. A hole
whose Ø is illegal for its class is silently dropped on import.

## 4. Connectors — geometry & how to drill

A carcass joint is a **vertical panel A** meeting the **END of a horizontal
panel B** at 90°. Put N points along the joint (usually the cabinet **depth**)
per §6, at the **same depth coordinate on both panels** so they line up. Clamp
every blind depth to `thickness − 3 mm` (MIN_WALL) so a bore never breaks the
far face.

### Confirmat (Ø7) — through, visible head. Interior/hidden joints.
- **A (side):** Ø7 **through** in the FACE, on the joint centreline (aligned
  with B's mid-thickness). `side`=1/6, depth=through (`t+5`). Optional Ø7.1
  countersink on the outer face.
- **B (horizontal):** Ø5 **end-face** pilot in the END edge, mid-thickness,
  depth ~34. `side`=2/3/4/5.

### Minifix / eccentric cam (Ø15 + Ø8) — all blind. Visible outer box.
Three bores per point, nothing shows on any exterior face:
1. **A (side) bolt anchor:** Ø8 **blind** in the INNER face at the joint, depth
   ~11. `side`=1/6 (the inner face).
2. **B cross hole:** Ø8 **end-face** in the END edge, mid-thickness, depth ~34
   (bolt passes to the cam). `side`=2/3/4/5.
3. **B cam housing:** Ø15 **blind** in the HIDDEN face (top underside / bottom
   topside), **axis 34 mm** (or 24) from the end edge, depth ~13.5 — intersects
   the Ø8 cross hole. `side`=1/6.

ViyarPro auto-matches the eccentric hardware to the Ø15+Ø8 pattern. Cam + bolt
anchor **must land on hidden faces**. *Minifix + dowel:* add Ø8 blind (face) +
Ø8 end-face (edge) beside each cam for shear.

### Dowel (Ø8) — alignment, glued.
Ø8 blind (face) + Ø8 end-face (mating edge), one per point.

### Shelf pin (Ø5).
Ø5 **blind** in the bounding wall's inner face at the shelf height, 2 per wall
(≈37 mm from front & back), depth `min(12, t−3)`. A **divider** carries pins on
**both** faces (one per neighbouring section).

### Hinge cup (Ø35).
Ø35 **blind** in the door **back** face, axis ≈22 mm from the hinge edge, depth
`min(12.5, t−3)`. Count by door height: ≤900 → 2, ≤1600 → 3, ≤2000 → 4, else 5.
Short doors fall back to **one centred cup** so two Ø35 cups can't overlap.

## 5. Which connector — selection

Top-down, first match wins:

1. Adjustable shelf → **shelf pins** only.
2. Back panel → groove/rebate (+ staples); no cam/confirmat.
3. Door → **hinge cups** (+ plate screws).
4. Carcass butt joint:
   - **Visible exterior wall** (wardrobe/cabinet **side, top, or bottom**), or
     flat-pack/re-assemblable → **minifix** (blind, clean exterior). Add a dowel
     for rigidity.
   - Hidden/interior (divider, fixed shelf between panels) or cappable head →
     **confirmat**.
5. Pure alignment, glued → **dowels**.

**Wardrobe rule of thumb:** the whole **outer box (2 sides + top + bottom) →
minifix** (no visible caps). Pick by *visibility + knock-down need*, not
strength — both hold a box.

**Built-in / tight niche (space limited left–right) → minifix for the ENTIRE
carcass, dividers included.** When the cabinet is assembled *in place* (a tall
pre-built box won't tip into a closed alcove) with its sides against the walls,
minifix is the only common connector — **knock-down, tightened from the
inside**, no outer-face access needed. Confirmat is driven through the outer side
face, which the walls block. Minifix also works pre-assembled, so it's the safe
pick whenever install space is constrained. In the editor one `boxConnector`
drives all box **and divider** joints.

**Orientation:** the **face hole** (through/cam) goes in the panel you drill
into the flat of; the **edge hole** (pilot/bolt) in the panel whose END butts
the joint. Never put a through/cam bore on a finished exterior face.

## 6. How many points — count by joint length

```
endInset      = 37     // first point from each end (32 mm system)
targetSpacing = 256    // normal casework (= 8×32); heavy-duty: 128
n = max(2, ceil((L - 2*endInset) / targetSpacing) + 1)
positions = n points evenly spaced from endInset to (L - endInset)
```

Min 2 per joint. WIC bound: first ≤37 mm from the edge, then ≤128 mm o.c. Field
sanity: ≤305→2, 380–530→3, 530–610→4, ~760→5–6. Prefer the 32 mm grid so points
coexist with system holes. Minifix follows the same count/spacing; dowels sit
beside each cam. Hinges scale by door height (§4).

## 7. Multi-section geometry

`computeLayout` (`src/model/layout.ts`) resolves interior envelope, per-section
opening bounds (by width weight, rounded to whole mm, last absorbs remainder),
and divider centres (dividers = sections − 1). Both `buildPanels` and the
drilling read it, so panel and hole positions never diverge.

Joints in a multi-section carcass:
- **side ↔ top/bottom:** confirmat through the SIDE face → Ø5 pilot in the
  top/bottom END. (Minifix per §4 for a visible box.)
- **divider ↔ top/bottom:** confirmat through the TOP/BOTTOM face (Ø7) → Ø5
  pilot in the DIVIDER's top/bottom END. The top/bottom therefore carry **both**
  end pilots (for the sides) **and** face through-holes (for each divider).
- **shelf pins:** in the bounding walls — a side for an outer section, the
  divider (both faces) for the two it separates. Side pin flat-X = `t + shelfH`
  (side spans full height); divider pin flat-X = `shelfH` (divider spans the
  interior only). Same 37 mm depth insets.
- Two panels merge into one cutting-list row only if name+size **and drilling**
  match — so asymmetric sides (different shelf-pin heights) stay separate parts
  (`groupPanels` keys on `JSON.stringify(drills)`).

## 8. The generator

- `src/model/layout.ts` — `computeLayout` (shared geometry).
- `src/model/drilling.ts` — per-panel `Drill[]`: `drillSide`, `drillTopBottom`,
  `drillDivider`, `drillDoor`; helpers `jointPositions`, `distribute`,
  `connectorCount`, `blindDepth`, `hingePositions`, `hingeCount`.
- `src/model/buildPanels.ts` — builds panels and attaches `.drills` when
  `params.drilling`.
- `src/model/grouping.ts` — `groupPanels` (drilling-aware key).
- `params.boxConnector` ('minifix' | 'confirmat') switches all box **and
  divider** joints: minifix → Ø8 face anchor + Ø15 cam (@34 mm) + Ø8 end
  cross-hole; confirmat → Ø7 through + Ø5 pilot. Shelf pins / hinge cups
  unaffected.
- `src/export/viyarProject/index.ts` — `buildBoardXml`/`buildBackXml` emit the
  `<operation>` nodes from `row.drills`; one **sheet material per file** (board
  file + back file). `materialArticle` must be a **real ViyarPro catalog code**
  (ViyarPro resolves thickness/decor from the article, ignoring the file's — a
  fake/empty code drops details and mis-files the project; the article's real
  thickness must equal the editor's Panel thickness).

## 9. Edge-case guards (from adversarial review)

- **Blind-depth clamp** (`blindDepth`): shelf pins & hinge cups clamped to
  `t−3`, else a 12 mm bore punches through a 10 mm panel.
- **Distribute guard:** `inset` clamped to `span/2` so a shallow carcass/short
  door never yields reversed/crossed positions.
- **Short-door hinges:** collapse to one centred cup when two Ø35 would overlap.
- **Through depth:** exporter writes `t+5` for through holes.

## 10. Face conventions — confirmed by a test import (2026-12-03)

Settled for toolsV2: ViyarPro's part view is a drawing of side 1 (origin
lower-left); side-6 holes use the same x/y seen through the board; edge 2 is
x = 0. Every panel's data must therefore be a right-handed drawing of side 1 —
toolsV2 mirrors opposite-handed panels via `face1` (see
docs/viyarpro-project-format.md). The notes below are from the deleted generator.


Positions are deterministic; **which face** a blind hole lands on is a ViyarPro
convention not derivable arithmetically:
- Blind shelf pins / cam / bolt anchor use `side=1` — if that turns out to be
  the outer show face, flip to `6`. (Through confirmats are immune — a through
  hole is face-agnostic.)
- Door hinge cups: `hinge='right'` mirrors `yCup` about `doorW` on `side=6`;
  confirm the edge on a real import.
Drill one known cabinet, import, and check before trusting a new face mapping.

## 11. 3D drill visualization (`Viewport.tsx`)

Each `drill` renders as a cylinder, colour-coded by purpose and drawn **on top**
(`depthTest:false`, `renderOrder`) so occluded holes stay visible:

| colour | hole |
|---|---|
| blue | confirmat Ø7 through |
| teal | confirmat pilot Ø5 (end) |
| green | shelf pin Ø5 |
| orange | hinge cup Ø35 |

Through holes span the panel thickness; blind holes sit proud of the surface.
A "Show doors (view)" toggle hides door meshes to inspect the carcass drilling
(view-only; doors still export). Legend + toggle live in the sidebar.

## Sources

- ViyarPro `.project` / drilling operations & `ViyarDrilling` coordinates —
  decoded Bazis2Viyar converter (`docs/viyarpro-project-format.md`).
- Confirmat spacing (WIC 37 mm / ≤128 mm o.c.), 32 mm system — WoodWeb, Wikipedia.
- Minifix pattern (cam Ø15×13.5, axis 24/34 mm, Ø8 bolt, 3-hole 90° joint) —
  Häfele/Hettich data & furniture-maker guides.
- ViyarPro material behaviour (article resolves real thickness; 18 mm ЛДСП vs
  19 mm ЛМДФ) — viyar.ua catalog + captured getProjectDetails.
