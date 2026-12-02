# Furniture Editor

Parametric web editor for one-section cabinet furniture, aimed at producing
cutting lists / exports compatible with [ViyarPro](https://docs.viyar.pro/uk/start/import).

**Stack:** Vite + React + TypeScript, three.js via react-three-fiber + drei, zustand.

## Commands

```bash
npm run dev      # dev server
npm run test     # unit tests for the panel math (vitest)
npm run build    # typecheck + production build
```

## Architecture

Everything derives from one pure function:

```
CabinetParams ──→ buildPanels() ──→ Panel[]
                                      ├─→ 3D viewport (src/components/Viewport.tsx)
                                      ├─→ cutting list (src/components/PartsList.tsx)
                                      └─→ exporters   (src/export/exporters.ts)
```

- All dimensions are **millimeters**; the scene renders 1 unit = 1 mm.
- Coordinates: X = width, Y = height (up), Z = depth; origin at the center of
  the cabinet footprint on the floor, front toward +Z.
- Construction conventions (MVP): sides run full height; top/bottom captured
  between sides; back overlaid on the rear (full W×H); door is a full overlay
  minus a per-side gap.
- The door's open angle is view state only — `Panel[]` always describes the
  closed (manufacturing) state.

## Export formats

Exporters are pluggable (`src/export/exporters.ts`). Current:

- **ViyarPro `.project`** (`src/export/viyarProject/`) — the one-shot encrypted
  format, reverse-engineered from the Bazis2Viyar converter (see
  `docs/viyarpro-project-format.md`). `windows-1251` XML
  (`project → viyar version=27 → materials/details`), SJCL-AES-CCM encrypted.
  **The sheet `article` MUST be a real ViyarPro catalog code** (e.g. `202847`)
  or the importer drops the details and mis-files the project — set it in the
  sidebar. ViyarPro allows one sheet material per file, so this exports as a
  **board file** (18 mm carcass/shelf/door, with generated drilling) + a
  **back file** (3 mm ХДФ). Drilling (`drilling.ts`): confirmats, shelf pins,
  Ø35 hinge cups, emitted as `<operation type="drilling">`.
- **ViyarPro CSV** (`src/export/viyarCsv.ts`) — fallback. ViyarPro's parts import,
  «Формат форми замовлення послуг ВиЯр», officially documented with an example
  at https://vp.viyar.ua/service/doc/?cid=dsp&s=details-import. Columns:
  `Довжина,Ширина,К-сть,В,Н,Л,П,Текстура,Назва,Кратність`. Sizes are saw sizes
  (finished minus band thickness per edge); edge index 1 = 0.5 mm, 2 = 2 mm;
  one sheet material per file → two buttons (board 18 мм / back ХДФ).
  Import in ViyarPro: Обробка ДСП/ДВП/МДФ → Деталі → «Імпорт з текстового
  файлу», selecting the matching material first.
- **GibLab `.project` XML** (`src/export/giblab.ts`) — built against the
  official spec (https://giblab.com/help/format_ru.html, `Example1.project`).
  Status: ViyarPro's online GibLab converter returned HTTP 500 even for
  GibLab's own official example (2026-08), so this path is parked; the XML
  itself conforms to the published old-format spec.
- JSON (full model).

Useful references: Elecran's official “Экспорт данных из 3D-Constructor в
ViyarPro” PDF (elecran.com.ua/ftp/DOC/) documents ViyarPro's native `.project`
XML (`<material type="band" article=…>`, one sheet material per file, the
fixed «Кромка Матеріал Замовника» band catalog) — the target if we ever
generate `.project` directly.

## Roadmap

MVP (this): one-section box + door + shelves, live 3D, cutting list, export stub.
Later: multi-section, drawers, edge-banding visualization, drilling/hardware,
DXF exporter, save/load.
