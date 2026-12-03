# Furniture Editor

Rule-driven, deterministic tools for designing cabinet furniture — panels,
joinery and drilling — aimed at producing manufacturing data compatible with
[ViyarPro](https://docs.viyar.pro/uk/start/import).

Every answer comes from a tool call over explicit rule files: the tools either
return exact panels and holes, or a coded error naming what is missing. Nothing
is guessed.

## Layout

| Path | What |
|---|---|
| `rules/` | The knowledge: one Markdown file per rule — values in a YAML header, reasoning in the body, worked examples that run as tests. Format: [rules/README.md](rules/README.md) |
| `src/toolsV2/` | The engine and CLI over those rules (TypeScript, run directly by Node 24 — no build step) |
| `samples/v2/` | Inputs for the `build` tool |
| `docs/` | Reference: ViyarPro `.project` format, viyar.ua catalog API (and `cli.ts catalog`), notes from the deleted exporters |
| `drill-skill/`, `.claude/skills/` | Background knowledge on connectors and drilling, used when writing new rules |

## Commands

```bash
npm run check                              # typecheck + tests + every rule example
npm run v2 -- rules list                   # what rules exist
npm run v2 -- rules explain joint.side-top # one rule's values and reasoning
node src/toolsV2/cli.ts connect '<json>'   # one joint, e.g. side + bottom, 497 long
node src/toolsV2/cli.ts build --file samples/v2/box-600x720x500.json   # a whole box
node src/toolsV2/cli.ts build --file samples/v2/wardrobe-2-section.json   # 2-section wardrobe
node src/toolsV2/cli.ts view --file samples/v2/wardrobe-2-section.json --out out/wardrobe.html   # HTML: front view, 3D view, panels, cut list
node src/toolsV2/cli.ts export --file samples/v2/wardrobe-2-section.json --out out/wardrobe --article 18=<code> --article 3=<code>   # ViyarPro .project per thickness + hardware CSV
node src/toolsV2/cli.ts hardware --file samples/v2/wardrobe-2-section.json --out out/wardrobe-hardware.csv   # just the hardware list
node src/toolsV2/cli.ts catalog search "ДСП Kronospan 3025"   # viyar.ua catalog: code, price, stock, thickness
node src/toolsV2/cli.ts catalog get 35178 157909          # check exact codes
```

Output is always JSON: `{"ok": true, ...}` or `{"ok": false, "error": {"code", "message", ...}}`.

## Conventions

- All dimensions are **millimetres**.
- Joints are described in joint-local coordinates (`u` along the joint, `v`
  across it); only `src/toolsV2/flat.ts` maps them onto each panel's ViyarPro
  flat frame (side 1/6 = faces, 2–5 = edges). The inner-face → side 1 mapping
  for carcass panels is not yet verified against a real ViyarPro import.
- The connector for each carcass joint is chosen per joint from stated
  conditions (is the outer face visible / reachable, re-assembly, caps
  acceptable) — see `rules/select/carcass-connector.md`.

## Covered so far

- Joints: side ↔ bottom, side ↔ top, bottom/top ↔ divider, side ↔ front/back plinth board (minifix or confirmat),
  side/divider ↔ adjustable shelf (Ø5 shelf pins), side ↔ door (Ø35 hinge cups).
- Constructions: `construction.box-overlay` — one-section box, overlay back, one overlay door;
  `construction.wardrobe-2-section` — divider, 4 shelves left, 1 top shelf right, 4 overlay doors
  (whole-mm sizes), optional plinth (`samples/v2/wardrobe-2-section.json`). Real orders live in
  `projects/` (e.g. `projects/wardrobe-1120x2400x500.json`).
- Checks: ViyarPro allowed hole diameters; at least 3 mm left under blind face holes;
  at least 3 mm between holes on one face; holes on opposite faces must not meet
  (`build`, across joints and fittings).

- Export: ViyarPro `.project` (plain XML, one file per board thickness, every hole as a
  drilling operation) — `src/toolsV2/viyarProject.ts`. Needs the real ViyarPro catalog
  article of each board (`articles` in the input or `--article`) and, for coded edge
  bands, `bands` in the input (see `samples/v2/wardrobe-2-section.json`). Import at viyar.pro/import.
  Every drilled panel is written as a normal drawing of its side 1 (`face1` in the
  construction; mirror-image panels such as the right side are measured from their
  other end); back-face (side 6) holes use the same coordinates seen through the
  board, and the front band goes on the bottom (y = 0) edge — all confirmed by a test
  import (2026-12-03). Grain: sides, divider, doors, back up; top, bottom, shelves,
  plinth along their width — so ViyarPro raises no texture warnings.
- Hardware list: each connector rule lists what one connection point needs to buy
  (`hardware` with a viyar.ua catalog `code`); `build` sums it, and `export` /
  `hardware` write ViyarPro's «Доданий товар» import CSV (`Код;Кількість;Назва`).
  Current set: Hettich Rastex 15/18 + DU232 + sleeve (minifix), confirmat 7×50,
  shelf pin D5 L16, Muller Clip-On 105° soft-close hinge with plate — codes in `rules/connectors/`.

- Fittings: hardware on one panel's edge — adjustable legs (M6 Ø18 in a screw-in sleeve),
  anti-tip wall brackets. Hinges include their mounting-plate holes; the back is screwed
  on (hardware-only joints, no holes).
- Drawing: `cli.ts view` writes one offline HTML page — front view, interactive 3D view
  (orbit / pan / zoom, doors closed / open / hidden, back on/off; `src/toolsV2/view3d.js`,
  plain WebGL, no libraries), every panel's holes, cut list, hardware and joints. Works for any
  construction whose panels have a `place`.

Not yet: wall fixing, hanging rail, hinge mounting plates, dowels, end-hole clash checks,
CSV export (`docs/legacy-exporters.md` keeps what the old exporters knew).

## History

The project started as a React + three.js editor. It was deleted on 2026-12-02
in favour of the rules + tools approach; the code is in git history at commit
`0d9c47a`.
