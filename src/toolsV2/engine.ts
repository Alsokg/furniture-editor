import { ToolError } from './errors.ts';
import { evalExpr } from './expr.ts';
import { flatHoles } from './flat.ts';
import type { FlatInput } from './flat.ts';
import type {
  ConnectorRule,
  ConstraintRule,
  HoleClass,
  JointHole,
  JointRule,
  PlacementRule,
  ResolvedHole,
  RuleSet,
  SelectRule,
} from './types.ts';

/** Rounds away float noise (0.1 + 0.2) without hiding real fractions like 248.5. */
const tidy = (n: number) => Math.round(n * 1000) / 1000;

// ─── placement ──────────────────────────────────────────────────────────────

/** Connection points along a joint, measured from its reference edge. */
export function placementPoints(rule: PlacementRule, length: unknown): number[] {
  const L = positiveNumber('length', length);
  const span = L - 2 * rule.inset;
  const n = rule.counts
    ? rule.counts.find((c) => c.up_to === undefined || L <= c.up_to)!.count
    : Math.max(rule.min_count!, Math.ceil(Math.max(0, span) / rule.max_step!) + 1);
  const step = span / (n - 1);
  if (step < rule.min_spacing) {
    const minLength = 2 * rule.inset + (n - 1) * rule.min_spacing;
    throw new ToolError(
      'joint-too-short',
      `A ${L} mm joint is too short for ${rule.id}: ${n} points need at least ${minLength} mm ` +
        `(${rule.inset} mm from each end + ${rule.min_spacing} mm between points).`,
      { rule: rule.id, length: L, points: n, min_length: minLength },
    );
  }
  return Array.from({ length: n }, (_, i) => tidy(rule.inset + i * step));
}

// ─── connector ──────────────────────────────────────────────────────────────

/** A connector's holes for one point, with expressions evaluated. */
export function resolveHoles(rule: ConnectorRule, input: Record<string, unknown>): ResolvedHole[] {
  const vars = { t_a: positiveNumber('t_a', input.t_a), t_b: positiveNumber('t_b', input.t_b) };
  return rule.holes.map((h) => ({
    name: h.name,
    at: h.at,
    v: tidy(evalExpr(h.v, vars)),
    d: tidy(evalExpr(h.d, vars)),
    depth: tidy(evalExpr(h.depth, vars)),
    through: h.through,
    u_offset: tidy(evalExpr(h.u_offset, vars)),
  }));
}

// ─── constraints ────────────────────────────────────────────────────────────

export function holeClass(hole: Pick<ResolvedHole, 'at' | 'through'>): HoleClass {
  if (hole.at.endsWith('.end')) return 'end';
  return hole.through ? 'face_through' : 'face_blind';
}

/** Throws a ToolError if `hole` (in a panel of thickness `t`) breaks `rule`. */
export function checkHole(rule: ConstraintRule, hole: unknown, t: unknown): { ok: true } {
  const thickness = positiveNumber('t', t);
  if (typeof hole !== 'object' || hole === null) throw new ToolError('missing-input', 'hole must be an object');
  const h = hole as ResolvedHole;
  const label = h.name ? `hole "${h.name}"` : 'hole';
  if (rule.check === 'allowed_diameters') {
    const cls = holeClass(h);
    if (!rule.allowed[cls].includes(h.d)) {
      throw new ToolError('diameter-not-allowed', `${label}: Ø${h.d} is not allowed for a ${cls} hole (allowed: ${rule.allowed[cls].join(', ')}).`, {
        rule: rule.id,
        hole: h.name,
        class: cls,
        d: h.d,
        allowed: rule.allowed[cls],
      });
    }
  } else if (rule.check === 'min_wall' && holeClass(h) === 'face_blind' && h.depth > thickness - rule.min_wall + 1e-9) {
    throw new ToolError(
      'wall-too-thin',
      `${label}: ${h.depth} mm deep in ${thickness} mm board leaves ${tidy(thickness - h.depth)} mm (minimum ${rule.min_wall}).`,
      { rule: rule.id, hole: h.name, depth: h.depth, t: thickness, min_wall: rule.min_wall },
    );
  }
  return { ok: true };
}

// ─── select ─────────────────────────────────────────────────────────────────

export interface Selection {
  rule: string;
  /** 1-based index of the step that matched. */
  step: number;
  use: string;
  note?: string;
}

/** Runs a select rule on fully stated inputs. First matching step wins. */
export function select(rule: SelectRule, inputs: Record<string, unknown>): Selection {
  const required = [...rule.inputs, ...rule.computed];
  const missing = required.filter((k) => typeof inputs[k] !== 'boolean');
  if (missing.length) {
    throw new ToolError('missing-input', `${rule.id} needs true/false for: ${missing.join(', ')}.`, {
      rule: rule.id,
      missing,
      required: rule.inputs,
    });
  }
  for (const [i, step] of rule.steps.entries()) {
    if (!Object.entries(step.when).every(([k, v]) => inputs[k] === v)) continue;
    if (step.error) {
      throw new ToolError(step.error, step.message ?? `${rule.id} step ${i + 1}: ${step.error}`, { rule: rule.id, step: i + 1 });
    }
    return { rule: rule.id, step: i + 1, use: step.use!, ...(step.note ? { note: step.note } : {}) };
  }
  throw new ToolError('no-step-matched', `No step of ${rule.id} matches these inputs.`, { rule: rule.id, inputs });
}

// ─── connect ────────────────────────────────────────────────────────────────

export interface ConnectInput {
  a: string;
  b: string;
  length: number;
  t_a: number;
  t_b: number;
  /** Inputs of the joint's select rule. Not needed when `connector` is given. */
  conditions?: Record<string, boolean>;
  /** Force a connector (must be allowed by the joint rule). */
  connector?: string;
  /** Also map the holes onto each panel's ViyarPro flat frame. */
  flat?: FlatInput;
}

/** Reported by `connect`, which sees one joint only; `build` checks face-hole clashes across joints itself. */
export const CLASH_NOT_CHECKED = 'clashes with other holes (hinge plates, shelf pins, other joints)';

/** Things the engine does not check yet — reported with every answer. */
const NOT_CHECKED = [
  CLASH_NOT_CHECKED,
  'tool access to the cam / screw after assembly',
  'end-hole depth against the length of the captured panel',
];

/**
 * Connects two panels: finds the joint rule, places the connection points,
 * chooses the connector (or uses the forced one), and returns every hole.
 */
export function connect(rules: RuleSet, raw: unknown) {
  if (typeof raw !== 'object' || raw === null) throw new ToolError('missing-input', 'connect needs an input object');
  const input = raw as Partial<ConnectInput>;
  const a = requiredString('a', input.a);
  const b = requiredString('b', input.b);

  const joints = rules.list.filter((r): r is JointRule => r.kind === 'joint');
  const joint = joints.find((j) => (j.a === a && j.b === b) || (j.a === b && j.b === a));
  if (!joint) {
    throw new ToolError('no-joint-rule', `No joint rule connects "${a}" and "${b}".`, {
      known: joints.map((j) => `${j.a} + ${j.b} (${j.id})`),
    });
  }
  // Thicknesses follow the caller's a/b; re-label them to the rule's a/b.
  const swapped = joint.a !== a;
  const t_a = positiveNumber(swapped ? 't_b' : 't_a', swapped ? input.t_b : input.t_a);
  const t_b = positiveNumber(swapped ? 't_a' : 't_b', swapped ? input.t_a : input.t_b);
  const vars = { t_a, t_b };

  const placement = rules.byId.get(joint.placement) as PlacementRule;
  const points = placementPoints(placement, input.length);
  const constraints = joint.constraints.map((id) => rules.byId.get(id) as ConstraintRule);
  const connectorRule = (name: string) => rules.byId.get(`connector.${name}`) as ConnectorRule;

  /** Holes of a connector, checked against every constraint of the joint. */
  const checkedHoles = (name: string): ResolvedHole[] => {
    const holes = resolveHoles(connectorRule(name), vars);
    for (const h of holes) {
      const t = h.at.startsWith('a.') ? t_a : t_b;
      for (const c of constraints) checkHole(c, h, t);
    }
    return holes;
  };
  const fits = (name: string): boolean => {
    try {
      checkedHoles(name);
      return true;
    } catch (e) {
      if (e instanceof ToolError && (e.code === 'wall-too-thin' || e.code === 'diameter-not-allowed')) return false;
      throw e;
    }
  };

  let connector: string;
  let selection: (Selection & { forced?: false; inputs: Record<string, boolean> }) | { forced: true } | { single: true };
  const usedRules = [joint.id, placement.id];
  if (!joint.select) {
    // Only one connector is allowed — nothing to choose.
    connector = joint.connectors[0];
    if (input.connector !== undefined && input.connector !== connector) {
      throw new ToolError('connector-not-allowed', `${joint.id} only allows "${connector}".`, { allowed: joint.connectors });
    }
    selection = { single: true };
  } else if (input.connector !== undefined) {
    connector = requiredString('connector', input.connector);
    if (!joint.connectors.includes(connector)) {
      throw new ToolError('connector-not-allowed', `${joint.id} does not allow "${connector}" (allowed: ${joint.connectors.join(', ')}).`, {
        allowed: joint.connectors,
      });
    }
    selection = { forced: true };
  } else {
    const sel = rules.byId.get(joint.select) as SelectRule;
    const computed = Object.fromEntries(sel.computed.map((key) => [key, fits(key.replace(/_fits$/, ''))]));
    const inputs = { ...(isObj(input.conditions) ? input.conditions : {}), ...computed } as Record<string, boolean>;
    const result = select(sel, inputs);
    connector = result.use;
    selection = { ...result, inputs };
    usedRules.push(sel.id);
  }

  const holesPerPoint = checkedHoles(connector);
  usedRules.push(`connector.${connector}`, ...joint.constraints);

  const holes: JointHole[] = points.flatMap((u, point) =>
    holesPerPoint.map((h) => ({
      point,
      u: tidy(u + h.u_offset),
      panel: h.at.startsWith('a.') ? joint.a : joint.b,
      ...h,
    })),
  );

  const hardware: HardwareLine[] = connectorRule(connector).hardware.map((h) => ({
    name: h.name,
    ...(h.code ? { code: h.code } : {}),
    qty: points.length * h.per_point,
  }));

  return {
    ok: true as const,
    joint: joint.id,
    a: { role: joint.a, t: t_a },
    b: { role: joint.b, t: t_b },
    length: positiveNumber('length', input.length),
    connector,
    selection,
    points,
    holes,
    hardware,
    ...(input.flat !== undefined ? { flat: flatHoles(joint, holes, input.flat) } : {}),
    rules: usedRules,
    notes: 'note' in selection && selection.note ? [selection.note] : [],
    notChecked: NOT_CHECKED,
  };
}

export type ConnectResult = ReturnType<typeof connect>;

/** Items to buy for a joint (or, summed, for a whole build). */
export interface HardwareLine {
  name: string;
  /** Catalog code; absent until a product is chosen in the connector rule. */
  code?: string;
  qty: number;
}

// ─── input helpers ──────────────────────────────────────────────────────────

function positiveNumber(name: string, v: unknown): number {
  if (v === undefined) throw new ToolError('missing-input', `"${name}" is required.`, { missing: [name] });
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
    throw new ToolError('bad-input', `"${name}" must be a positive number, got ${JSON.stringify(v)}.`, { field: name });
  }
  return v;
}

function requiredString(name: string, v: unknown): string {
  if (v === undefined) throw new ToolError('missing-input', `"${name}" is required.`, { missing: [name] });
  if (typeof v !== 'string' || !v) throw new ToolError('bad-input', `"${name}" must be a non-empty string.`, { field: name });
  return v;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
