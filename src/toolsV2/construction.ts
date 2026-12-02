import { connect } from './engine.ts';
import { ToolError } from './errors.ts';
import { evalExpr } from './expr.ts';
import type { ConstructionRule, Drill, Edging, RuleSet } from './types.ts';

export interface BuiltPanel {
  id: string;
  role: string;
  name: string;
  grain: 'vertical' | 'any';
  cut: { w: number; h: number; t: number };
  edging: Edging;
  drills: Drill[];
}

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
    });
  }

  const faces = isObj(input.faces) ? input.faces : {};
  const shared = isObj(input.conditions) ? input.conditions : {};
  const usedRules = new Set<string>([rule.id]);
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
        flat: { b_end: spec.b_end, b_width: b.cut.w, a_height: a.cut.h },
      });
      a.drills.push(...r.flat![a.role]);
      b.drills.push(...r.flat![b.role]);
      r.rules.forEach((id) => usedRules.add(id));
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

  return {
    ok: true as const,
    construction: rule.id,
    inputs: vars,
    panels: [...panels.values()],
    joints,
    rules: [...usedRules],
    notes: [...notes],
    notChecked,
  };
}

export type BuildResult = ReturnType<typeof build>;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
