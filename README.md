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
| `docs/` | Reference: ViyarPro `.project` format, viyar.ua catalog API, notes from the deleted exporters |
| `drill-skill/`, `.claude/skills/` | Background knowledge on connectors and drilling, used when writing new rules |

## Commands

```bash
npm run check                              # typecheck + tests + every rule example
npm run v2 -- rules list                   # what rules exist
npm run v2 -- rules explain joint.side-top # one rule's values and reasoning
node src/toolsV2/cli.ts connect '<json>'   # one joint, e.g. side + bottom, 497 long
node src/toolsV2/cli.ts build --file samples/v2/box-600x720x500.json   # a whole box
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

- Joints: side ↔ bottom, side ↔ top (minifix or confirmat), side ↔ door (Ø35 hinge cups).
- Construction: `construction.box-overlay` — one-section box, overlay back, one overlay door.
- Checks: ViyarPro allowed hole diameters; at least 3 mm left under blind face holes.

Not yet: dividers, shelves, hinge mounting plates, dowels, hole-clash checks,
export to ViyarPro (`docs/legacy-exporters.md` keeps what the old exporters knew).

## History

The project started as a React + three.js editor. It was deleted on 2026-12-02
in favour of the rules + tools approach; the code is in git history at commit
`0d9c47a`.
