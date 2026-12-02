import { CLASH_NOT_CHECKED, connect } from './engine.ts';
import type { HardwareLine } from './engine.ts';
import { ToolError } from './errors.ts';
import { evalExpr } from './expr.ts';
import type { ConstructionRule, Drill, Edging, PanelPlace, RuleSet } from './types.ts';

export interface BuiltPanel {
  id: string;
  role: string;
  name: string;
  grain: 'vertical' | 'any';
  cut: { w: number; h: number; t: number };
  edging: Edging;
  drills: Drill[];
  /** Position in the assembly, when the construction rule gives one (drawings only). */
  place?: PanelPlace<number>;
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
  for (const spec of rule.panels) {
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

  const joints = rule.joints.map((spec) => {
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

  const wallRule = rules.byId.get('constraint.min-wall');
  const minWall = wallRule?.kind === 'constraint' && wallRule.check === 'min_wall' ? wallRule.min_wall : 0;
  if (wallRule) usedRules.add(wallRule.id);
  for (const p of panels.values()) checkFaceClashes(p, minWall);
  notChecked = notChecked.map((s) =>
    s === CLASH_NOT_CHECKED ? 'clashes between end (edge) holes and face holes, and with hinge-plate holes (no plate rule yet)' : s,
  );

  return {
    ok: true as const,
    construction: rule.id,
    inputs: vars,
    panels: [...panels.values()],
    joints,
    hardware: [...hardware.values()],
    rules: [...usedRules],
    notes: [...notes],
    notChecked,
  };
}

export type BuildResult = ReturnType<typeof build>;

/**
 * Face holes (side 1 / 6) of one panel must not meet: two holes on the same
 * face must not overlap, and two holes on opposite faces that overlap in plan
 * must leave at least `minWall` (from `constraint.min-wall`) of board between them.
 */
function checkFaceClashes(p: BuiltPanel, minWall: number): void {
  const face = p.drills.filter((d) => d.side === 1 || d.side === 6);
  for (let i = 0; i < face.length; i++) {
    for (let j = i + 1; j < face.length; j++) {
      const h1 = face[i];
      const h2 = face[j];
      const apart = Math.hypot(h1.x - h2.x, h1.y - h2.y);
      if (apart >= (h1.d + h2.d) / 2 - 1e-9) continue;
      if (h1.side !== h2.side && !h1.through && !h2.through && h1.depth + h2.depth <= p.cut.t - minWall + 1e-9) continue;
      const at = (h: typeof h1) => `side ${h.side} (${h.x}, ${h.y}) Ø${h.d}×${h.through ? 'through' : h.depth}`;
      throw new ToolError(
        'holes-clash',
        `Panel "${p.id}": hole at ${at(h1)} ${h1.side === h2.side ? 'overlaps' : `leaves less than ${minWall} mm of board to`} hole at ${at(h2)}. Move one of the joints (e.g. a shelf) or change its connector.`,
        { panel: p.id, holes: [h1, h2], min_wall: minWall },
      );
    }
  }
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
