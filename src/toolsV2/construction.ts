import { CLASH_NOT_CHECKED, checkHole, connect, resolveHoles } from './engine.ts';
import type { HardwareLine } from './engine.ts';
import { ToolError } from './errors.ts';
import { evalExpr } from './expr.ts';
import type { ConnectorRule, ConstraintRule, ConstructionRule, Drill, Edging, Face, Grain, PanelPlace, PanelSpec, RuleSet } from './types.ts';

export interface BuiltPanel {
  id: string;
  role: string;
  name: string;
  grain: Grain;
  cut: { w: number; h: number; t: number };
  edging: Edging;
  drills: Drill[];
  /** Position in the assembly, when the construction rule gives one (drawings only). */
  place?: PanelPlace<number>;
  /** Holes were measured from the far end along flat x, so the data is a normal drawing of side 1 (see orientPanel). */
  mirrored?: true;
}

const tidy = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Builds a whole piece of furniture from a construction rule: evaluates every
 * panel's size, then calls `connect` for every joint and puts each hole on its
 * panel. Every value comes from a rule; anything missing is an error.
 *
 * Input: `construction` (rule id), the rule's numeric `inputs`, `faces`
 * (per-face select conditions, keyed by the joints' `outer_face`) and shared
 * `conditions`.
 */
export function build(rules: RuleSet, raw: unknown) {
  if (typeof raw !== 'object' || raw === null) throw new ToolError('missing-input', 'build needs an input object');
  const input = raw as Record<string, unknown>;
  if (typeof input.construction !== 'string') {
    throw new ToolError('missing-input', '"construction" (a construction rule id) is required.', {
      missing: ['construction'],
      known: rules.list.filter((r) => r.kind === 'construction').map((r) => r.id),
    });
  }
  const rule = rules.byId.get(input.construction);
  if (!rule || rule.kind !== 'construction') {
    throw new ToolError('unknown-rule', `No construction rule "${input.construction}".`, {
      known: rules.list.filter((r) => r.kind === 'construction').map((r) => r.id),
    });
  }
  return buildFrom(rules, rule, input);
}

function buildFrom(rules: RuleSet, rule: ConstructionRule, input: Record<string, unknown>) {
  const missing = rule.inputs.filter((k) => input[k] === undefined);
  if (missing.length) throw new ToolError('missing-input', `${rule.id} needs: ${missing.join(', ')}.`, { missing, required: rule.inputs });
  const vars: Record<string, number> = {};
  for (const k of rule.inputs) {
    const v = input[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      throw new ToolError('bad-input', `"${k}" must be a number ≥ 0, got ${JSON.stringify(v)}.`, { field: k });
    }
    vars[k] = v;
  }

  const panels = new Map<string, BuiltPanel>();
  const omitted: string[] = [];
  for (const spec of rule.panels) {
    // Optional panel: left out (with its joints) when its `when` is not > 0, e.g. plinth = 0.
    if (spec.when !== undefined && !(evalExpr(spec.when, vars) > 0)) {
      omitted.push(spec.id);
      continue;
    }
    const size = (field: 'w' | 'h' | 't') => {
      const v = evalExpr(spec[field], vars);
      if (!(v > 0)) {
        throw new ToolError('bad-input', `Panel "${spec.id}" gets ${field} = ${v} mm from these inputs.`, { panel: spec.id, field, value: v });
      }
      return Math.round(v * 1000) / 1000;
    };
    panels.set(spec.id, {
      id: spec.id,
      role: spec.role,
      name: spec.name,
      grain: spec.grain,
      cut: { w: size('w'), h: size('h'), t: size('t') },
      edging: {
        front: spec.edging.includes('front'),
        back: spec.edging.includes('back'),
        left: spec.edging.includes('left'),
        right: spec.edging.includes('right'),
      },
      drills: [],
      ...(spec.place
        ? {
            place: {
              x: tidy(evalExpr(spec.place.x, vars)),
              y: tidy(evalExpr(spec.place.y, vars)),
              z: tidy(evalExpr(spec.place.z, vars)),
              plane: spec.place.plane,
            },
          }
        : {}),
    });
  }

  const faces = isObj(input.faces) ? input.faces : {};
  const shared = isObj(input.conditions) ? input.conditions : {};
  const usedRules = new Set<string>([rule.id]);
  const hardware = new Map<string, HardwareLine & { joints: string[] }>();
  const notes = new Set<string>();
  let notChecked: string[] = [];

  const joints = rule.joints.filter((spec) => panels.has(spec.a) && panels.has(spec.b)).map((spec) => {
    const a = panels.get(spec.a)!;
    const b = panels.get(spec.b)!;
    const label = `${a.id} + ${b.id}`;
    const face = spec.outer_face ? faces[spec.outer_face] : undefined;
    try {
      const r = connect(rules, {
        a: a.role,
        b: b.role,
        length: evalExpr(spec.length, vars),
        t_a: a.cut.t,
        t_b: b.cut.t,
        ...(spec.outer_face ? { conditions: { ...shared, ...(isObj(face) ? face : {}) } } : {}),
        flat: {
          ...(spec.b_end ? { b_end: spec.b_end } : {}),
          b_width: b.cut.w,
          b_height: b.cut.h,
          a_height: a.cut.h,
          ...(spec.at !== undefined ? { a_at: evalExpr(spec.at, vars) } : {}),
          ...(spec.a_face ? { a_face: spec.a_face } : {}),
        },
      });
      a.drills.push(...r.flat![a.role]);
      b.drills.push(...r.flat![b.role]);
      r.rules.forEach((id) => usedRules.add(id));
      for (const h of r.hardware) {
        const key = `${h.code ?? ''}|${h.name}`;
        const line = hardware.get(key) ?? { ...h, qty: 0, joints: [] };
        line.qty += h.qty;
        line.joints.push(label);
        hardware.set(key, line);
      }
      r.notes.forEach((n) => notes.add(n));
      notChecked = r.notChecked;
      return {
        a: a.id,
        b: b.id,
        joint: r.joint,
        connector: r.connector,
        ...(spec.outer_face ? { outer_face: spec.outer_face } : {}),
        selection: r.selection,
        points: r.points,
      };
    } catch (e) {
      if (e instanceof ToolError) {
        const hint = spec.outer_face ? { outer_face: spec.outer_face, hint: `conditions come from faces.${spec.outer_face} + conditions` } : {};
        throw new ToolError(e.code, `Joint ${label}: ${e.message}`, { ...e.details, joint: label, ...hint });
      }
      throw e;
    }
  });

  // Fittings: hardware on one panel's edge (e.g. leg sleeves), checked like joint holes.
  const constraints = rules.list.filter((r): r is ConstraintRule => r.kind === 'constraint');
  const fittings = rule.fittings
    .filter((f) => panels.has(f.panel) && (f.when === undefined || evalExpr(f.when, vars) > 0))
    .map((f) => {
      const p = panels.get(f.panel)!;
      const conn = rules.byId.get(`connector.${f.connector}`) as ConnectorRule;
      const holes = resolveHoles(conn, { t_a: p.cut.t, t_b: p.cut.t });
      for (const h of holes) for (const c of constraints) checkHole(c, h, p.cut.t);
      // Edge length in the flat frame (x along a vertical-grain panel's height, otherwise its width).
      const xLen = p.grain === 'vertical' ? p.cut.h : p.cut.w;
      const yLen = p.grain === 'vertical' ? p.cut.w : p.cut.h;
      const along = f.side === 2 || f.side === 4 ? yLen : xLen;
      const points = f.at.map((a) => tidy(evalExpr(a, vars)));
      for (const u of points) {
        if (!(u >= 0 && u <= along)) {
          throw new ToolError('hole-outside-panel', `Fitting ${f.connector} on "${p.id}": position ${u} is outside its ${along} mm edge (side ${f.side}).`, { panel: p.id, at: u });
        }
        for (const h of holes) {
          const across = h.v;
          p.drills.push({ side: f.side, ...(f.side === 2 || f.side === 4 ? { x: across, y: u } : { x: u, y: across }), d: h.d, depth: h.depth });
        }
      }
      for (const hw of conn.hardware) {
        const key = `${hw.code ?? ''}|${hw.name}`;
        const line = hardware.get(key) ?? { name: hw.name, ...(hw.code ? { code: hw.code } : {}), qty: 0, joints: [] };
        line.qty += points.length * hw.per_point;
        line.joints.push(`${p.id} (${f.connector})`);
        hardware.set(key, line);
      }
      usedRules.add(conn.id);
      return { panel: p.id, connector: f.connector, side: f.side, points };
    });
  for (const c of constraints) usedRules.add(c.id);

  // Orientation: every panel's flat frame must be a normal (not mirror-image) drawing of its side 1.
  const unoriented: string[] = [];
  for (const spec of rule.panels) {
    const p = panels.get(spec.id);
    if (p && p.drills.length && !orientPanel(p, spec)) unoriented.push(p.id);
  }
  if (unoriented.length) {
    notes.add(`Orientation not checked (no face1 / place) for: ${unoriented.join(', ')} — a mirror-image panel would be drilled wrong.`);
  }

  const wallRule = rules.byId.get('constraint.min-wall');
  const minWall = wallRule?.kind === 'constraint' && wallRule.check === 'min_wall' ? wallRule.min_wall : 0;
  if (wallRule) usedRules.add(wallRule.id);
  const spacingRule = rules.byId.get('constraint.hole-spacing');
  const spacing = spacingRule?.kind === 'constraint' && spacingRule.check === 'min_spacing' ? { min: spacingRule.min_spacing, exempt: spacingRule.exempt_d } : { min: 0, exempt: [] };
  if (spacingRule) usedRules.add(spacingRule.id);
  for (const p of panels.values()) checkFaceClashes(p, minWall, spacing);
  notChecked = notChecked.map((s) =>
    s === CLASH_NOT_CHECKED ? 'clashes between end (edge) holes and face holes, and with hinge-plate holes (no plate rule yet)' : s,
  );

  return {
    ok: true as const,
    construction: rule.id,
    inputs: vars,
    panels: [...panels.values()],
    ...(omitted.length ? { omitted } : {}),
    joints,
    ...(fittings.length ? { fittings } : {}),
    hardware: [...hardware.values()],
    rules: [...usedRules],
    notes: [...notes],
    notChecked,
  };
}

export type BuildResult = ReturnType<typeof build>;

const AXIS: Record<Face, [number, number, number]> = {
  '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1],
};

/**
 * ViyarPro reads a panel's holes as a drawing of side 1: origin lower-left,
 * x right, y up, looking at that face. flat.ts measures every panel of a kind
 * the same way (a side: x up from its lower end, y back from its front edge),
 * which is a normal drawing for some panels and the mirror image for their
 * opposite-handed partners (the right side, a divider facing left, a bottom
 * facing up…). For those, measure x from the other end: x → X − x and edges
 * 2 ↔ 4 — y, and so the front band edge, stay. Returns false when the panel
 * has no `face1` / `place` to decide with.
 */
function orientPanel(p: BuiltPanel, spec: PanelSpec): boolean {
  if (!spec.face1 || !p.place) return false;
  const { plane } = p.place;
  const W = plane === 'side' ? AXIS['+z'] : AXIS['+x'];
  const H = plane === 'flat' ? AXIS['+z'] : AXIS['+y'];
  const vertical = p.grain === 'vertical';
  const [xd, yd] = vertical ? [H, W] : [W, H];
  const n = [xd[1] * yd[2] - xd[2] * yd[1], xd[2] * yd[0] - xd[0] * yd[2], xd[0] * yd[1] - xd[1] * yd[0]];
  const f = AXIS[spec.face1];
  const along = n[0] * f[0] + n[1] * f[1] + n[2] * f[2];
  if (along === 0) throw new ToolError('bad-input', `Panel "${p.id}": face1 ${spec.face1} is not a face of a ${plane} panel.`, { panel: p.id, face1: spec.face1 });
  if (along > 0) return true;
  const X = vertical ? p.cut.h : p.cut.w;
  p.drills = p.drills.map((d) => {
    if (d.side === 2 || d.side === 4) return { ...d, side: d.side === 2 ? 4 : 2 };
    return { ...d, x: tidy(X - d.x) };
  });
  // Banded edges named left/right sit at x = 0 / X: they swap too.
  p.edging = { ...p.edging, left: p.edging.right, right: p.edging.left };
  p.mirrored = true;
  return true;
}

/**
 * Face holes (side 1 / 6) of one panel must not meet: two holes on the same
 * face must not overlap, and two holes on opposite faces that overlap in plan
 * must leave at least `minWall` (from `constraint.min-wall`) of board between them.
 */
function checkFaceClashes(p: BuiltPanel, minWall: number, spacing: { min: number; exempt: number[] }): void {
  const face = p.drills.filter((d) => d.side === 1 || d.side === 6);
  for (let i = 0; i < face.length; i++) {
    for (let j = i + 1; j < face.length; j++) {
      const h1 = face[i];
      const h2 = face[j];
      const apart = Math.hypot(h1.x - h2.x, h1.y - h2.y);
      const touch = (h1.d + h2.d) / 2;
      const at = (h: typeof h1) => `side ${h.side} (${h.x}, ${h.y}) Ø${h.d}×${h.through ? 'through' : h.depth}`;
      const fail = (why: string, gap?: number): never => {
        throw new ToolError(
          'holes-clash',
          `Panel "${p.id}": hole at ${at(h1)} ${why} hole at ${at(h2)}. Move one of the joints (e.g. a shelf) or change its connector.`,
          { panel: p.id, holes: [h1, h2], min_wall: minWall, min_spacing: spacing.min, ...(gap !== undefined ? { gap: Math.round(gap * 10) / 10 } : {}) },
        );
      };
      if (h1.side === h2.side) {
        // Same face: no overlap, and (unless a hole is exempt, e.g. a Ø35 cup) the ViyarPro gap between edges.
        const need = spacing.exempt.includes(h1.d) || spacing.exempt.includes(h2.d) ? 0 : spacing.min;
        if (apart < touch + need - 1e-9) fail(apart < touch - 1e-9 ? 'overlaps' : `is only ${Math.round((apart - touch) * 10) / 10} mm (min ${need}) from`, apart - touch);
        continue;
      }
      // Opposite faces: holes that overlap in plan must leave min-wall of board between them.
      if (apart >= touch - 1e-9) continue;
      if (!h1.through && !h2.through && h1.depth + h2.depth <= p.cut.t - minWall + 1e-9) continue;
      fail(`leaves less than ${minWall} mm of board to`);
    }
  }
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
