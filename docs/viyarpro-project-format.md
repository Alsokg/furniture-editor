# ViyarPro `.project` format (reverse-engineered)

Source of truth: the official **Bazis2Viyar** converter script
(`Экспорт проекта ViyarPro.js`, shipped in `SetupBazisViyar5.10.exe` from
viyar.ua / dismebel.com). The script is packed (zlib+base64 in a
`secureExecBytes` call); once decoded it is plain JS. This doc is a clean-room
description of the format it emits — no proprietary code is copied here.

## Container

- File extension: `.project`.
- The payload is the project **XML**, encrypted with **SJCL** (AES-CCM):
  `sjcl.encrypt(PASSWORD, xml)`. Output is SJCL's JSON envelope:
  `{"iv","v":1,"iter":10000,"ks":128,"ts":64,"mode":"ccm","adata":"","cipher":"aes","salt","ct"}`.
- The XML declaration is `<?xml version="1.0" encoding="windows-1251" ?>`.
- NOTE: ViyarPro's **web** “Зберегти → Файл” produces a *different* envelope
  (raw base64 binary, not SJCL JSON). Both import; the SJCL/Bazis form is the
  one we can generate and is documented as importable.

## XML structure (attribute names verbatim)

```
project (@currency @version=1 @costOperation @costMaterial @cost @date @orderDate @productFilter)
└─ viyar (@version=27)
   ├─ order (@delivery @uuid)
   ├─ creator (@id @version @bazisVersion)
   ├─ constructor (@id=dsp @site)
   ├─ materials
   │   └─ material[]        one SHEET + one per edge BAND
   │       sheet: @id @type=sheet @article @name @width=3000 @height=3000 @thickness
   │       band:  @id @type=band  @article @name @height(=band width) @thickness
   └─ details
       └─ detail[] (@id @material=1 @barcode @amount @widthFull @heightFull
                    @multiplicity @grain(0|1) @detKind(door|countertop|pedestal)
                    @description @marker @decoratedSide(front|back))
          ├─ edges
          │   ├─ left/top/right/bottom (@type=kromka|srez|srezkrom @param @drop=0
          │   │                          [@srez @krstart for chamfered edge banding])
          │   │   @param on a `kromka` edge = (band material id) = butt index + 2
          └─ operations              (only if any operation exists)
              └─ operation[]
                  drilling:  @id @type=drilling [@subtype] @side @x @y @xo @yo
                             @xl=0 @yl=0 @d(diameter) @depth
                  grooving:  @id @type=grooving @side @subtype @x @y @width @length @closed @depth [@radius]
                  rabbeting: @id @type=rabbeting @side @subtype @edge @shift @width @length @closed @depth [@radius]
                  cornerOperation / clipping / pattern (U-shape, rectangular) also exist
```

### Key semantics

- **One file holds everything** — the single sheet material, every edge band,
  and all details with their operations. Multi-file-per-material is only a
  limitation of the *CSV* importer, not this format. (Answers “one-shot”.)
- **Coordinates**: detail origin is the lower-left corner, front face up
  (matches the docs’ «лівий нижній кут»). `@widthFull`/`@heightFull` are the
  finished (габаритні) sizes; edge/operation coords are from that datum.
- **Drilling is explicit** — every hole is an `<operation type="drilling">`
  with `@side @x @y @d @depth`. Holes are NOT inferred from geometry on import;
  the file must carry them. ViyarPro then **auto-matches hardware** to each
  hole by its diameter/depth (confirmat 7×50, minifix 15 mm, shelf pin 5/2 mm,
  hinge cup 35 mm — see vp.viyar.ua doc `furn-for-holes`). (Answers task 2.)
- Allowed hole Ø (from the Elecran/3DC doc): blind 2/5/6/8/10/12/15/18/20/35;
  through 4/5/7/8/10; end-face 4.5/5/6/8/10/11/12/13/14; countersink 7.
- `@side`: which face the drilling enters (front/back face or an edge).
- Edge `@param` for a `kromka` edge references a band material `@id`
  (= internal butt index + 2, because id 1 is the sheet).

## Coordinates — confirmed by a test import (2026-12-03)

A one-panel test file (600 × 300, holes near chosen corners on side 1, side 6 and
edge 2, band on the `bottom` edge) imported into ViyarPro showed, in its part view
(origin lower-left, x right, y up):

- **side 1** holes at their `x`/`y` as written — the part view is a drawing of side 1;
- **side 6** holes at the **same** `x`/`y` position in that view — side-6
  coordinates are side 1's, seen through the board (not mirrored);
- an **edge 2** hole on the left short edge (x = 0), `y` along it;
- the `bottom` edge band on the y = 0 edge.

So a panel's data must be a normal (right-handed) drawing of side 1 — which is why
`build` mirrors opposite-handed panels (`face1`, `orientPanel`). A part sent with
`grain="0"` from a textured board gets the warning «Матеріал текстурований… деталь має
виключену текстуру»: lock the grain (`vertical` / `horizontal`) on every visible part.

## Hardware («Доданий товар»)

How a `.project` file carries purchased hardware is **not known**: no documented
source shows it, and ViyarPro's own web-saved files are encrypted server-side.
ViyarPro imports hardware separately from a CSV — UTF-8 with BOM, `;`-separated:

```
Код;Кількість;Назва
190106;8;Конфірмат (стяжка) оцинков. 7,0х50 мм під шестигранник
```

`cli.ts export` / `cli.ts hardware` write this file from the connector rules'
`hardware` lists.

## Generating it from furniture-editor

> Implemented in `src/toolsV2/viyarProject.ts` (`cli.ts export`), as plain XML
> (step 3 skipped — see [legacy-exporters.md](legacy-exporters.md)).

1. Build the `project→viyar→{materials,details}` object with the attribute
   names above.
2. Serialize with an ObjTree-style writer: `-attr` → attribute, nested object
   → child element, array → repeated elements, decl = windows-1251.
3. `sjcl.encrypt(PASSWORD, xml)` → write as `.project`.
4. Drilling can be generated parametrically from our model: side↔bottom/top =
   confirmat rows (Ø7 through + Ø7 face), shelves = Ø5 pin rows, door = Ø35
   hinge cups at standard offsets.
```
```
