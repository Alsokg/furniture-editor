import { parse as parseYaml } from 'yaml';
import { ToolError } from './errors.ts';
import { evalExpr } from './expr.ts';
import type {
  ConnectorRule,
  ConstructionRule,
  Example,
  Expr,
  HoleClass,
  HoleSite,
  HardwareSpec,
  HoleSpec,
  JointRule,
  FittingSpec,
  JointSpec,
  PanelSpec,
  Rule,
  RuleKind,
  RuleSet,
  SelectRule,
  SelectStep,
} from './types.ts';

const KIND_FOLDER: Record<RuleKind, string> = {
  joint: 'joints',
  connector: 'connectors',
  placement: 'placement',
  select: 'select',
  constraint: 'constraints',
  construction: 'construction',
};
const EDGES = ['front', 'back', 'left', 'right'] as const;
const HOLE_SITES: HoleSite[] = ['a.inner_face', 'b.end', 'b.inner_face'];
const HOLE_CLASSES: HoleClass[] = ['face_blind', 'face_through', 'end'];
/** Variables a connector expression may use. */
export const EXPR_VARS = ['t_a', 't_b'];

/**
 * Parses one rule file (Markdown + YAML header). `path` is the file path
 * relative to the rules folder, e.g. `joints/side-bottom.md`; the id must match
 * it (`joint.side-bottom`).
 */
export function parseRuleFile(path: string, text: string): Rule {
  const src = text.replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(src);
  if (!m) throw invalid(path, 'missing the YAML header between --- lines');
  let head: unknown;
  try {
    head = parseYaml(m[1]);
  } catch (e) {
    throw invalid(path, `YAML header does not parse: ${(e as Error).message}`);
  }
  if (!isObj(head)) throw invalid(path, 'YAML header must be a mapping');
  const r = new Reader(path, head);

  const kind = r.oneOf('kind', Object.keys(KIND_FOLDER) as RuleKind[]);
  const id = r.str('id');
  const parts = path.replace(/\\/g, '/').split('/');
  const expectedId = `${kind}.${parts[parts.length - 1].replace(/\.md$/, '')}`;
  if (id !== expectedId) throw invalid(path, `id must be "${expectedId}" (from kind + file name), got "${id}"`);
  if (parts.length < 2 || parts[parts.length - 2] !== KIND_FOLDER[kind]) {
    throw invalid(path, `a ${kind} rule must live in the "${KIND_FOLDER[kind]}/" folder`);
  }

  const base = {
    id,
    title: r.str('title'),
    examples: r.examples(),
    body: m[2].trim(),
    file: path,
  };

  switch (kind) {
    case 'joint': {
      const connectors = r.strList('connectors');
      if (connectors.length > 1 && head.select === undefined) {
        throw invalid(path, '"select" is required when a joint allows more than one connector');
      }
      return {
        ...base,
        kind,
        a: r.str('a'),
        b: r.str('b'),
        connectors,
        ...(head.select !== undefined ? { select: r.str('select') } : {}),
        placement: r.str('placement'),
        constraints: r.strList('constraints'),
      };
    }
    case 'connector':
    {
      const hardware = r.hardware();
      // A connector with no holes (screws driven straight in) must at least name its hardware.
      const holes = head.holes !== undefined && Array.isArray(head.holes) && head.holes.length === 0 && hardware.length ? [] : r.holes();
      return { ...base, kind, holes, hardware };
    }
    case 'placement': {
      const common = { ...base, kind, inset: r.num('inset'), min_spacing: r.num('min_spacing') };
      if (head.counts !== undefined) {
        if (head.max_step !== undefined || head.min_count !== undefined) {
          throw invalid(path, 'use either "counts" or "max_step" + "min_count", not both');
        }
        return { ...common, counts: r.counts() };
      }
      return { ...common, max_step: r.num('max_step'), min_count: r.num('min_count') };
    }
    case 'construction':
      return { ...base, kind, inputs: r.strList('inputs'), panels: r.panels(), joints: r.jointSpecs(), fittings: r.fittings() };
    case 'select':
      return { ...base, kind, inputs: r.strList('inputs'), computed: r.strList('computed', true), steps: r.steps() };
    case 'constraint': {
      const check = r.oneOf('check', ['allowed_diameters', 'min_wall', 'min_spacing'] as const);
      if (check === 'min_wall') return { ...base, kind, check, min_wall: r.num('min_wall') };
      if (check === 'min_spacing') {
        const exempt = head.exempt_d ?? [];
        if (!Array.isArray(exempt) || !exempt.every((n) => typeof n === 'number')) throw invalid(path, '"exempt_d" must be a list of diameters');
        return { ...base, kind, check, min_spacing: r.num('min_spacing'), exempt_d: exempt as number[] };
      }
      const allowed = r.obj('allowed');
      const out = {} as Record<HoleClass, number[]>;
      for (const cls of HOLE_CLASSES) {
        const list = allowed[cls];
        if (!Array.isArray(list) || !list.every((n) => typeof n === 'number')) {
          throw invalid(path, `allowed.${cls} must be a list of numbers`);
        }
        out[cls] = list;
      }
      return { ...base, kind, check, allowed: out };
    }
  }
}

/**
 * Builds a rule set and checks every cross-reference, so a broken rule fails at
 * load time instead of mid-answer.
 */
export function buildRuleSet(rules: Rule[]): RuleSet {
  const byId = new Map<string, Rule>();
  for (const rule of rules) {
    if (byId.has(rule.id)) throw invalid(rule.file, `duplicate id "${rule.id}" (also in ${byId.get(rule.id)!.file})`);
    byId.set(rule.id, rule);
  }
  const need = (from: Rule, id: string, kind: RuleKind) => {
    const target = byId.get(id);
    if (!target) throw invalid(from.file, `refers to "${id}", which does not exist`);
    if (target.kind !== kind) throw invalid(from.file, `"${id}" must be a ${kind} rule, it is a ${target.kind}`);
    return target;
  };

  const pairs = new Map<string, string>();
  for (const rule of rules) {
    if (rule.kind === 'connector') checkConnectorExprs(rule);
    if (rule.kind !== 'joint') continue;
    const key = [rule.a, rule.b].sort().join('|');
    if (pairs.has(key)) throw invalid(rule.file, `panels ${rule.a} + ${rule.b} are already joined by ${pairs.get(key)}`);
    pairs.set(key, rule.id);
    for (const c of rule.connectors) need(rule, `connector.${c}`, 'connector');
    need(rule, rule.placement, 'placement');
    for (const c of rule.constraints) need(rule, c, 'constraint');
    if (rule.select) checkSelectAgainstJoint(need(rule, rule.select, 'select') as SelectRule, rule);
  }
  for (const rule of rules) if (rule.kind === 'construction') checkConstruction(rule, rules);
  return { byId, list: rules };
}

/** Panels and joints of a construction must be consistent and each joint must have a rule. */
function checkConstruction(rule: ConstructionRule, rules: Rule[]): void {
  const vars = Object.fromEntries(rule.inputs.map((v) => [v, 100]));
  const panels = new Map<string, PanelSpec>();
  for (const p of rule.panels) {
    if (panels.has(p.id)) throw invalid(rule.file, `duplicate panel id "${p.id}"`);
    panels.set(p.id, p);
    const exprs: [string, Expr][] = (['w', 'h', 't'] as const).map((f) => [f, p[f]]);
    if (p.place) exprs.push(['place.x', p.place.x], ['place.y', p.place.y], ['place.z', p.place.z]);
    if (p.when !== undefined) exprs.push(['when', p.when]);
    for (const [field, value] of exprs) {
      try {
        evalExpr(value, vars);
      } catch (e) {
        throw invalid(rule.file, `panel "${p.id}".${field}: ${(e as Error).message}`);
      }
    }
  }
  rule.joints.forEach((j, i) => {
    const where = `joint ${i + 1} (${j.a} + ${j.b})`;
    const a = panels.get(j.a);
    const b = panels.get(j.b);
    if (!a || !b) throw invalid(rule.file, `${where}: panel "${!a ? j.a : j.b}" is not in panels`);
    const joint = rules.find((r): r is JointRule => r.kind === 'joint' && r.a === a.role && r.b === b.role);
    if (!joint) throw invalid(rule.file, `${where}: no joint rule with a: ${a.role}, b: ${b.role}`);
    if (joint.select && !j.outer_face) throw invalid(rule.file, `${where}: ${joint.id} chooses its connector, so "outer_face" is required`);
    for (const field of ['length', 'at'] as const) {
      const value = j[field];
      if (value === undefined) continue;
      try {
        evalExpr(value, vars);
      } catch (e) {
        throw invalid(rule.file, `${where}.${field}: ${(e as Error).message}`);
      }
    }
  });
  rule.fittings.forEach((f, i) => {
    const where = `fitting ${i + 1} (${f.connector} on ${f.panel})`;
    if (!panels.has(f.panel)) throw invalid(rule.file, `${where}: panel "${f.panel}" is not in panels`);
    const conn = rules.find((r): r is ConnectorRule => r.kind === 'connector' && r.id === `connector.${f.connector}`);
    if (!conn) throw invalid(rule.file, `${where}: no rule connector.${f.connector}`);
    if (conn.holes.some((h) => h.at !== 'b.end')) throw invalid(rule.file, `${where}: a fitting's connector may only have b.end holes`);
    [...f.at, ...(f.when !== undefined ? [f.when] : [])].forEach((a, k) => {
      try {
        evalExpr(a, vars);
      } catch (e) {
        throw invalid(rule.file, `${where}.at[${k}]: ${(e as Error).message}`);
      }
    });
  });
}

function checkConnectorExprs(rule: ConnectorRule): void {
  const vars = Object.fromEntries(EXPR_VARS.map((v) => [v, 18]));
  for (const h of rule.holes) {
    for (const field of ['v', 'd', 'depth', 'u_offset'] as const) {
      try {
        evalExpr(h[field], vars);
      } catch (e) {
        throw invalid(rule.file, `hole "${h.name}".${field}: ${(e as Error).message}`);
      }
    }
  }
}

function checkSelectAgainstJoint(sel: SelectRule, joint: JointRule): void {
  for (const key of sel.computed) {
    const m = /^(\w+)_fits$/.exec(key);
    if (!m || !joint.connectors.includes(m[1])) {
      throw invalid(sel.file, `computed "${key}" must be <connector>_fits for a connector of ${joint.id} (${joint.connectors.join(', ')})`);
    }
  }
  const known = new Set([...sel.inputs, ...sel.computed]);
  sel.steps.forEach((step, i) => {
    for (const key of Object.keys(step.when)) {
      if (!known.has(key)) throw invalid(sel.file, `step ${i + 1} tests "${key}", which is not in inputs or computed`);
    }
    if (step.use && !joint.connectors.includes(step.use)) {
      throw invalid(sel.file, `step ${i + 1} uses "${step.use}", which ${joint.id} does not allow (${joint.connectors.join(', ')})`);
    }
  });
}

/** Typed access to a YAML header, with errors that name the file and field. */
class Reader {
  path: string;
  head: Record<string, unknown>;

  constructor(path: string, head: Record<string, unknown>) {
    this.path = path;
    this.head = head;
  }

  str(key: string): string {
    const v = this.head[key];
    if (typeof v !== 'string' || !v.trim()) throw invalid(this.path, `"${key}" must be a non-empty string`);
    return v;
  }

  num(key: string): number {
    const v = this.head[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) throw invalid(this.path, `"${key}" must be a number`);
    return v;
  }

  obj(key: string): Record<string, unknown> {
    const v = this.head[key];
    if (!isObj(v)) throw invalid(this.path, `"${key}" must be a mapping`);
    return v;
  }

  oneOf<T extends string>(key: string, options: readonly T[]): T {
    const v = this.head[key];
    if (typeof v !== 'string' || !options.includes(v as T)) {
      throw invalid(this.path, `"${key}" must be one of: ${options.join(', ')}`);
    }
    return v as T;
  }

  strList(key: string, allowEmpty = false): string[] {
    const v = this.head[key] ?? (allowEmpty ? [] : undefined);
    if (!Array.isArray(v) || !v.every((s) => typeof s === 'string') || (!allowEmpty && v.length === 0)) {
      throw invalid(this.path, `"${key}" must be a ${allowEmpty ? '' : 'non-empty '}list of strings`);
    }
    return v;
  }

  examples(): Example[] {
    const v = this.head.examples;
    if (!Array.isArray(v) || v.length === 0) throw invalid(this.path, 'every rule needs at least one example');
    return v.map((ex, i) => {
      if (!isObj(ex) || !isObj(ex.in)) throw invalid(this.path, `example ${i + 1} needs an "in" mapping`);
      const hasOut = 'out' in ex;
      const hasErr = typeof ex.error === 'string';
      if (hasOut === hasErr) throw invalid(this.path, `example ${i + 1} needs exactly one of "out" or "error"`);
      return {
        name: typeof ex.name === 'string' ? ex.name : undefined,
        in: ex.in,
        out: ex.out,
        error: hasErr ? (ex.error as string) : undefined,
      };
    });
  }

  holes(): HoleSpec[] {
    const v = this.head.holes;
    if (!Array.isArray(v) || v.length === 0) throw invalid(this.path, '"holes" must be a non-empty list');
    return v.map((h, i) => {
      if (!isObj(h)) throw invalid(this.path, `hole ${i + 1} must be a mapping`);
      const where = `hole ${i + 1}`;
      const name = h.name;
      if (typeof name !== 'string') throw invalid(this.path, `${where}: "name" must be a string`);
      if (!HOLE_SITES.includes(h.at as HoleSite)) throw invalid(this.path, `${where}: "at" must be one of ${HOLE_SITES.join(', ')}`);
      const expr = (key: string, fallback?: Expr): Expr => {
        const val = h[key] ?? fallback;
        if (typeof val !== 'number' && typeof val !== 'string') throw invalid(this.path, `${where}: "${key}" must be a number or expression`);
        return val;
      };
      if (h.through !== undefined && typeof h.through !== 'boolean') throw invalid(this.path, `${where}: "through" must be true/false`);
      return {
        name,
        at: h.at as HoleSite,
        v: expr('v'),
        d: expr('d'),
        depth: expr('depth'),
        through: h.through === true,
        u_offset: expr('u_offset', 0),
      };
    });
  }

  hardware(): HardwareSpec[] {
    const v = this.head.hardware ?? [];
    if (!Array.isArray(v)) throw invalid(this.path, '"hardware" must be a list');
    return v.map((h, i) => {
      const where = `hardware ${i + 1}`;
      if (!isObj(h) || typeof h.name !== 'string' || !h.name.trim()) throw invalid(this.path, `${where}: "name" must be a non-empty string`);
      if (typeof h.per_point !== 'number' || !Number.isInteger(h.per_point) || h.per_point < 1) {
        throw invalid(this.path, `${where}: "per_point" must be a whole number ≥ 1`);
      }
      let code: string | undefined;
      if (h.code !== undefined && h.code !== null) {
        code = String(h.code);
        if (!/^\d+$/.test(code)) throw invalid(this.path, `${where}: "code" must be a catalog code (digits), got ${JSON.stringify(h.code)}`);
      }
      if (h.name.includes(';')) throw invalid(this.path, `${where}: "name" must not contain ";" (it is the CSV separator)`);
      return { name: h.name, per_point: h.per_point, ...(code ? { code } : {}) };
    });
  }

  counts(): { up_to?: number; count: number }[] {
    const v = this.head.counts;
    if (!Array.isArray(v) || v.length === 0) throw invalid(this.path, '"counts" must be a non-empty list');
    let prev = -Infinity;
    return v.map((c, i) => {
      const where = `counts ${i + 1}`;
      if (!isObj(c) || typeof c.count !== 'number' || !Number.isInteger(c.count) || c.count < 2) {
        throw invalid(this.path, `${where}: "count" must be a whole number ≥ 2`);
      }
      const last = i === v.length - 1;
      if (last !== (c.up_to === undefined)) throw invalid(this.path, `${where}: only the last entry may (and must) omit "up_to"`);
      if (c.up_to !== undefined) {
        if (typeof c.up_to !== 'number' || c.up_to <= prev) throw invalid(this.path, `${where}: "up_to" must be a number larger than the previous one`);
        prev = c.up_to;
        return { up_to: c.up_to, count: c.count };
      }
      return { count: c.count };
    });
  }

  panels(): PanelSpec[] {
    const v = this.head.panels;
    if (!Array.isArray(v) || v.length === 0) throw invalid(this.path, '"panels" must be a non-empty list');
    return v.map((p, i) => {
      const where = `panel ${i + 1}`;
      if (!isObj(p)) throw invalid(this.path, `${where} must be a mapping`);
      for (const key of ['id', 'role', 'name'] as const) {
        if (typeof p[key] !== 'string' || !p[key]) throw invalid(this.path, `${where}: "${key}" must be a string`);
      }
      for (const key of ['w', 'h', 't'] as const) {
        if (typeof p[key] !== 'number' && typeof p[key] !== 'string') throw invalid(this.path, `${where}: "${key}" must be a number or expression`);
      }
      if (p.grain !== 'vertical' && p.grain !== 'horizontal' && p.grain !== 'any') throw invalid(this.path, `${where}: "grain" must be vertical, horizontal or any`);
      if (!Array.isArray(p.edging) || !p.edging.every((e) => (EDGES as readonly unknown[]).includes(e))) {
        throw invalid(this.path, `${where}: "edging" must be a list of ${EDGES.join(', ')}`);
      }
      if (p.when !== undefined && typeof p.when !== 'number' && typeof p.when !== 'string') {
        throw invalid(this.path, `${where}: "when" must be a number or expression`);
      }
      const FACES = ['+x', '-x', '+y', '-y', '+z', '-z'];
      if (p.face1 !== undefined && !FACES.includes(p.face1 as string)) throw invalid(this.path, `${where}: "face1" must be one of ${FACES.join(', ')}`);
      let place: PanelSpec['place'];
      if (p.place !== undefined) {
        const pl = p.place;
        if (!isObj(pl) || !['side', 'flat', 'front'].includes(pl.plane as string)) {
          throw invalid(this.path, `${where}: "place" must be { x, y, z, plane: side|flat|front }`);
        }
        for (const key of ['x', 'y', 'z'] as const) {
          if (typeof pl[key] !== 'number' && typeof pl[key] !== 'string') throw invalid(this.path, `${where}: "place.${key}" must be a number or expression`);
        }
        place = { x: pl.x as Expr, y: pl.y as Expr, z: pl.z as Expr, plane: pl.plane as 'side' | 'flat' | 'front' };
      }
      return {
        id: p.id as string,
        role: p.role as string,
        name: p.name as string,
        w: p.w as Expr,
        h: p.h as Expr,
        t: p.t as Expr,
        grain: p.grain,
        edging: p.edging as PanelSpec['edging'],
        ...(place ? { place } : {}),
        ...(p.when !== undefined ? { when: p.when as Expr } : {}),
        ...(p.face1 !== undefined ? { face1: p.face1 as PanelSpec['face1'] } : {}),
      };
    });
  }

  fittings(): FittingSpec[] {
    const v = this.head.fittings ?? [];
    if (!Array.isArray(v)) throw invalid(this.path, '"fittings" must be a list');
    return v.map((f, i) => {
      const where = `fitting ${i + 1}`;
      if (!isObj(f)) throw invalid(this.path, `${where} must be a mapping`);
      if (typeof f.panel !== 'string' || typeof f.connector !== 'string') throw invalid(this.path, `${where}: "panel" and "connector" must be strings`);
      if (![2, 3, 4, 5].includes(f.side as number)) throw invalid(this.path, `${where}: "side" must be an edge, 2, 3, 4 or 5`);
      if (!Array.isArray(f.at) || !f.at.length || !f.at.every((a) => typeof a === 'number' || typeof a === 'string')) {
        throw invalid(this.path, `${where}: "at" must be a non-empty list of numbers or expressions`);
      }
      if (f.when !== undefined && typeof f.when !== 'number' && typeof f.when !== 'string') throw invalid(this.path, `${where}: "when" must be a number or expression`);
      return {
        panel: f.panel,
        connector: f.connector,
        side: f.side as FittingSpec['side'],
        at: f.at as Expr[],
        ...(f.when !== undefined ? { when: f.when as Expr } : {}),
      };
    });
  }

  jointSpecs(): JointSpec[] {
    const v = this.head.joints;
    if (!Array.isArray(v) || v.length === 0) throw invalid(this.path, '"joints" must be a non-empty list');
    return v.map((j, i) => {
      const where = `joint ${i + 1}`;
      if (!isObj(j)) throw invalid(this.path, `${where} must be a mapping`);
      if (typeof j.a !== 'string' || typeof j.b !== 'string') throw invalid(this.path, `${where}: "a" and "b" must be panel ids`);
      if (typeof j.length !== 'number' && typeof j.length !== 'string') throw invalid(this.path, `${where}: "length" must be a number or expression`);
      if (j.b_end !== undefined && j.b_end !== 'left' && j.b_end !== 'right') throw invalid(this.path, `${where}: "b_end" must be left or right`);
      if (j.outer_face !== undefined && typeof j.outer_face !== 'string') throw invalid(this.path, `${where}: "outer_face" must be a string`);
      if (j.at !== undefined && typeof j.at !== 'number' && typeof j.at !== 'string') throw invalid(this.path, `${where}: "at" must be a number or expression`);
      if (j.a_face !== undefined && j.a_face !== 'inner' && j.a_face !== 'outer') throw invalid(this.path, `${where}: "a_face" must be inner or outer`);
      return {
        a: j.a,
        b: j.b,
        length: j.length,
        ...(j.b_end !== undefined ? { b_end: j.b_end as 'left' | 'right' } : {}),
        ...(j.outer_face !== undefined ? { outer_face: j.outer_face as string } : {}),
        ...(j.at !== undefined ? { at: j.at as Expr } : {}),
        ...(j.a_face !== undefined ? { a_face: j.a_face as 'inner' | 'outer' } : {}),
      };
    });
  }

  steps(): SelectStep[] {
    const v = this.head.steps;
    if (!Array.isArray(v) || v.length === 0) throw invalid(this.path, '"steps" must be a non-empty list');
    return v.map((s, i) => {
      const where = `step ${i + 1}`;
      if (!isObj(s)) throw invalid(this.path, `${where} must be a mapping`);
      const when = s.when ?? {};
      if (!isObj(when) || !Object.values(when).every((b) => typeof b === 'boolean')) {
        throw invalid(this.path, `${where}: "when" must map condition names to true/false`);
      }
      const hasUse = typeof s.use === 'string';
      const hasErr = typeof s.error === 'string';
      if (hasUse === hasErr) throw invalid(this.path, `${where} needs exactly one of "use" or "error"`);
      return {
        when: when as Record<string, boolean>,
        use: hasUse ? (s.use as string) : undefined,
        error: hasErr ? (s.error as string) : undefined,
        message: typeof s.message === 'string' ? s.message : undefined,
        note: typeof s.note === 'string' ? s.note : undefined,
      };
    });
  }
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function invalid(file: string, why: string): ToolError {
  return new ToolError('invalid-rule', `${file}: ${why}`, { file });
}
