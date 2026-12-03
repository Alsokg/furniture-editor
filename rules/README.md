# Joinery rules (toolsV2)

One file = one rule. Each file is Markdown with a YAML header:

- the **header** holds the values the engine computes with (`src/toolsV2/`);
- the **body** explains *why*, for people (and for Claude when it explains an answer).

The engine never guesses: a missing input, an unknown pair of panels, or a hole
that breaks a constraint is an error that names what is wrong.

## Rule kinds

| Kind | Folder | Answers |
|---|---|---|
| `joint` | `joints/` | Which two panels meet, which one is passed through (`a`) and which is captured (`b`), which connectors are allowed, which select/placement rule applies |
| `connector` | `connectors/` | The holes of one connection point, in joint-local coordinates |
| `placement` | `placement/` | How many connection points a joint of a given length gets, and where |
| `select` | `select/` | Which allowed connector to use, from stated conditions (first matching step wins) |
| `constraint` | `constraints/` | A check every generated hole must pass |
| `construction` | `construction/` | A whole piece of furniture: its panels (sizes as expressions over the inputs) and its joints |

Notes per kind:
- A `connector` may list `hardware` — items to buy per connection point:
  `- { name, code, per_point }`. `code` is the viyar.ua / ViyarPro catalog code;
  leave it out until a product is chosen (the item is then listed but kept out of
  the ViyarPro hardware CSV). `build` sums hardware over every joint.
- A `connector` with `holes: []` is allowed when it lists `hardware` — parts that
  are fixed without drilling (back panel screws, a wall bracket).
- A `joint` with a single connector (e.g. `joint.side-door` → `hinge-cup`) needs no `select`.
- A `placement` counts points either by spacing (`max_step` + `min_count`) or by a
  length table (`counts: [{up_to, count}, …, {count}]`), never both.
- A `construction` joint names its two panel ids, the joint `length`, and as the
  joint needs them: `b_end` (which end of panel `b` it is at — sides' top/bottom,
  a door's hinge edge), `at` (where on panel `a` it sits, for joints away from
  `a`'s ends: a divider's left face on the top/bottom, a shelf's lower face on a
  side/divider), `a_face: outer` (face holes go on `a`'s side 6 — a divider's
  right face) and, when the joint chooses its connector, `outer_face` — which
  entry of the input's `faces` holds that face's conditions.
- Give every construction panel a `place` (`{ x, y, z, plane }`, see `PanelPlace` in
  `src/toolsV2/types.ts`): the front view and the 3D view in `cli.ts view` are drawn from it.
  Doors swing open in 3D on the side their hinge joint names.
- Give every drilled construction panel a `face1`: the direction its side 1
  (inner face) faces — `+x` right, `-x` left, `+y` up, `-y` down, `+z` back,
  `-z` front (a right side `-x`, a bottom `+y`, a door `-z`). ViyarPro reads holes
  as a drawing of side 1; flat.ts measures every panel of a kind the same way,
  which is the mirror image for opposite-handed panels, so `build` measures
  those panels' x from the other end (edges 2 ↔ 4; the front band edge stays) and
  marks them `mirrored`. Without `face1` the build notes the panel as unchecked.
- A construction panel's `grain` is `vertical` (texture along `h`: sides, doors),
  `horizontal` (along `w`: a plinth board) or `any` (free to turn when cutting).
- A construction panel may have `when: <expr>`: it is built only when that is
  > 0 (e.g. `when: plinth`), and joints to a panel left out are skipped.
  Expressions may use `floor(…)` (e.g. whole-millimetre door sizes).
- A construction may list `fittings` — hardware on one panel rather than a
  joint, e.g. legs: `- { panel, connector, side, at: [positions…], when? }`.
  `side` is the flat-frame edge (2 left / 4 right / 5 bottom / 3 top), `at` the
  positions along it; the connector may only have `b.end` holes. Its holes are
  checked against every constraint and its hardware is added to the list.
- `constraint.hole-spacing` (ViyarPro: ≥ 3 mm between hole edges on one face,
  Ø35 exempt) is pairwise, so `build` applies it across all joints and fittings.
- `build` also checks the finished panels: face holes must not overlap on one
  face, nor meet through the board from opposite faces (`holes-clash`).

## Common header fields

```yaml
id: joint.side-bottom      # <kind>.<name>; must match the folder and file name
kind: joint
title: Side ↔ bottom butt joint
examples:                  # run as tests (npm test) and by `rules check`
  - name: what this case shows
    in:  { ... }           # input for this rule kind
    out: { ... }           # expected result; objects are matched partially
  - in:  { ... }
    error: error-code      # or: the input must fail with this error code
```

## Joint-local coordinates (used by connector rules)

A joint is a butt joint: the **end of panel `b`** sits against the **inner face of panel `a`**.

- `u` — distance along the joint from its reference edge (the carcass front edge).
  Connection points come from the placement rule; a hole may add `u_offset`.
- `v` — position across the joint, depending on where the hole is (`at`):
  - `a.inner_face` — distance from `a`'s edge at the joint (e.g. the side's bottom end);
  - `b.end` — position across `b`'s thickness, measured from `b`'s inner face;
  - `b.inner_face` — distance from `b`'s end that touches `a`.
- **Inner face** = the face toward the inside of the cabinet. For a bottom that is
  the upper face; for a top, the lower face. Mapping inner/outer to ViyarPro
  face 1/6 is done once, in `src/toolsV2/flat.ts`.

`v`, `depth` and `d` may be numbers or simple expressions over `t_a` / `t_b`
(the two panel thicknesses), e.g. `t_b / 2`.

## Calling the tool

```bash
node src/toolsV2/cli.ts connect '{"a":"side","b":"bottom","length":497,"t_a":18,"t_b":18,"conditions":{"outer_face_visible":true,"outer_face_reachable":true,"reassembly":false,"caps_ok":false}}'
node src/toolsV2/cli.ts build --file samples/v2/box-600x720x500.json   # whole box: panels + every hole
node src/toolsV2/cli.ts rules list
node src/toolsV2/cli.ts rules explain connector.minifix
node src/toolsV2/cli.ts rules check
```

Output is always JSON: `{"ok": true, ...}` or `{"ok": false, "error": {"code", "message", ...}}`.
