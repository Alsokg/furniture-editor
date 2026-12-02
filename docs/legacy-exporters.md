# Legacy exporters (deleted code)

The original React editor had three exporters. The code was deleted on
2026-12-02 when the project moved to `rules/` + `src/toolsV2/` only; it is still
in git history at commit **`0d9c47a`** (paths below). This page keeps what
those exporters had learned. The ViyarPro `.project` export is back as
`src/toolsV2/viyarProject.ts` (`cli.ts export`), built on the lessons below.

| Exporter | Was at | Status |
|---|---|---|
| ViyarPro `.project` | `src/export/viyarProject/` | Worked (confirmed import) |
| ViyarPro CSV | `src/export/viyarCsv.ts` | Worked — fallback without drilling |
| GibLab `.project` XML | `src/export/giblab.ts` | Parked — ViyarPro's converter returned HTTP 500 even for GibLab's own example (2026-08) |

## ViyarPro `.project`

Format: see [viyarpro-project-format.md](viyarpro-project-format.md) (container,
XML structure, SJCL encryption) and `drill-skill/skill.md` (drilling operations).
Exporter-specific lessons:

- **The sheet `article` must be a real ViyarPro catalog code** (e.g. `18073`,
  `202847`). An empty or fake code makes the importer drop every detail and
  mis-file the project. Real codes = `product_code` in viyar.ua's catalog — see
  [viyar-catalog-api.md](viyar-catalog-api.md).
- **One sheet material per file.** A cabinet exports as two files: a board file
  (18 mm carcass, shelves, doors — with drilling) and a back file (3 mm ХДФ, no
  edges, no drilling).
- **Write UTF-8 and declare `encoding="utf-8"`.** A `windows-1251` declaration
  makes the plaintext import path show Cyrillic part names as mojibake. ASCII
  part names avoid the issue entirely.
- **SJCL password** = the Bazis2Viyar interop key (ViyarPro's `apiKeys.bazis`),
  not a user secret:
  `c928f7180e21ff8eae69f0b039d5279e90fa68607851d1a3835b8de2b739dba7`.
- **Edge bands** were two band materials in the file: id 2 = `PVC edge 22x0.5`
  (height 22, thickness 0.5) for carcass front edges, id 3 = `PVC edge 22x2`
  (thickness 2) for door perimeters. A banded edge is
  `<left|top|right|bottom type="kromka" param="<band id>" drop="0"/>`; an
  unbanded one has empty `type` and `param`.
- **Drilling** = one `<operation type="drilling" side x y xo yo xl="0" yl="0" d depth>`
  per hole; `xo/yo` mirror `x/y`; coordinates rounded to 0.1 mm; a through hole
  is written with `depth = thickness + 5`.
- Panel size → detail: grain-locked parts (sides, doors) must not rotate in
  cutting; the exporter grouped identical panels (same size, edges and holes)
  into one detail with a count.

## ViyarPro CSV (parts import)

ViyarPro's «Формат форми замовлення послуг ВиЯр», documented with an example at
https://vp.viyar.ua/service/doc/?cid=dsp&s=details-import. Import in ViyarPro:
Обробка ДСП/ДВП/МДФ → Деталі → «Імпорт з текстового файлу», selecting the
matching material first. One sheet material per import (board file + back file).

- Header: `Довжина,Ширина,К-сть,В,Н,Л,П,Текстура,Назва,Кратність зрощення`
- **Sizes are saw sizes**: finished size minus the band thickness on each banded edge.
- Edge index per side: 0 = none, 1 = 0.5 mm band, 2 = 2 mm band.
- В/Н (top/bottom) edges run along Довжина and reduce Ширина; Л/П (left/right)
  run along Ширина and reduce Довжина.
- For a grain-locked (vertical-grain) part, Довжина = its height; the installed
  front edge lies along Довжина → slot В.
- Texture: `+` locks grain along Довжина, `-` allows rotation.
- Fronts: 2 mm band on all four edges. Carcass parts: 0.5 mm on banded edges.
- Write a UTF-8 BOM so Excel shows Cyrillic correctly; CRLF line ends.

Example (the 600 × 720 × 500 box): side `720,496.5,2,1,0,0,0,+,Side,`; door
`710,590,1,2,2,2,2,+,Door,`.

## GibLab `.project` XML

Built against the official old-format spec (https://giblab.com/help/format_ru.html,
`Example1.project`, kept in `samples/Example1-official-giblab.project`). The XML
conformed to the spec, but ViyarPro's online GibLab converter failed with
HTTP 500 even on GibLab's own example, so this route was dropped.

## Reference

Elecran's "Экспорт данных из 3D-Constructor в ViyarPro" PDF
(elecran.com.ua/ftp/DOC/) documents ViyarPro's native `.project` XML
(`<material type="band" article=…>`, one sheet material per file, the fixed
«Кромка Матеріал Замовника» band catalog).

The `samples/*.project` and `samples/cabinet-viyar-*.csv` files are outputs of
these exporters, kept as reference.
