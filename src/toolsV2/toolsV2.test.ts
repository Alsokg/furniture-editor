/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build } from './construction.ts';
import { connect } from './engine.ts';
import { ToolError } from './errors.ts';
import { partialMismatch, runExample } from './examples.ts';
import { evalExpr } from './expr.ts';
import { loadRules } from './node.ts';
import { buildRuleSet, parseRuleFile } from './rules.ts';

const rules = loadRules();

describe('rule examples (every rule file must prove itself)', () => {
  for (const rule of rules.list) {
    describe(rule.id, () => {
      rule.examples.forEach((ex, i) => {
        it(ex.name ?? `example ${i + 1}`, () => {
          const r = runExample(rules, rule, ex, i);
          expect(r.message ?? 'pass').toBe('pass');
        });
      });
    });
  }
});

const BASE = {
  a: 'side',
  b: 'bottom',
  length: 497,
  t_a: 18,
  t_b: 18,
  conditions: { outer_face_visible: true, outer_face_reachable: true, reassembly: false, caps_ok: false },
};

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof ToolError) return e.code;
    throw e;
  }
  return 'no error';
}

describe('connect', () => {
  it('returns every hole of every point, and the rules it used', () => {
    const r = connect(rules, BASE);
    expect(r.connector).toBe('minifix');
    expect(r.holes).toHaveLength(3 * 3);
    expect(r.holes.filter((h) => h.panel === 'side').map((h) => h.u)).toEqual([37, 248.5, 460]);
    expect(r.rules).toEqual([
      'joint.side-bottom',
      'placement.carcass-32mm',
      'select.carcass-connector',
      'connector.minifix',
      'constraint.viyar-diameters',
      'constraint.min-wall',
    ]);
    expect(r.notChecked.length).toBeGreaterThan(0);
  });

  it('reports the select step and every input it decided on', () => {
    const r = connect(rules, BASE);
    expect(r.selection).toMatchObject({ rule: 'select.carcass-connector', step: 5, inputs: { minifix_fits: true } });
  });

  it('a forced connector skips selection but is still checked', () => {
    expect(connect(rules, { ...BASE, conditions: undefined, connector: 'confirmat' }).selection).toEqual({ forced: true });
    expect(codeOf(() => connect(rules, { ...BASE, t_b: 16, connector: 'minifix' }))).toBe('wall-too-thin');
    expect(codeOf(() => connect(rules, { ...BASE, connector: 'dowel' }))).toBe('connector-not-allowed');
  });

  it('never guesses: unknown pairs and missing inputs are errors', () => {
    expect(codeOf(() => connect(rules, { ...BASE, b: 'back' }))).toBe('no-joint-rule');
    expect(codeOf(() => connect(rules, { ...BASE, t_a: undefined }))).toBe('missing-input');
    expect(codeOf(() => connect(rules, { ...BASE, length: -5 }))).toBe('bad-input');
    expect(codeOf(() => connect(rules, { ...BASE, conditions: { outer_face_visible: true } }))).toBe('missing-input');
  });

  it('swaps thicknesses when the caller names the panels in the other order', () => {
    const r = connect(rules, { ...BASE, a: 'bottom', b: 'side', t_a: 16, t_b: 18, connector: 'confirmat' });
    expect(r.a).toEqual({ role: 'side', t: 18 });
    expect(r.b).toEqual({ role: 'bottom', t: 16 });
  });

  it('flat output needs the captured panel end and width', () => {
    expect(codeOf(() => connect(rules, { ...BASE, flat: { b_end: 'left' } }))).toBe('missing-input');
    const r = connect(rules, { ...BASE, flat: { b_end: 'right', b_width: 564 } });
    expect(r.flat!.bottom.filter((d) => d.d === 15).map((d) => d.x)).toEqual([530, 530, 530]);
  });
});

describe('rule loading fails loudly', () => {
  const file = (head: string) => `---\n${head}\n---\nbody`;
  const example = 'examples:\n  - in: { length: 200 }\n    out: { points: [37, 163] }';

  it('rejects an id that does not match the file', () => {
    expect(() => parseRuleFile('placement/x.md', file(`id: placement.y\nkind: placement\ntitle: t\ninset: 37\nmax_step: 256\nmin_count: 2\nmin_spacing: 32\n${example}`))).toThrow(/id must be "placement.x"/);
  });

  it('rejects a rule without examples', () => {
    expect(() => parseRuleFile('placement/x.md', file('id: placement.x\nkind: placement\ntitle: t\ninset: 37\nmax_step: 256\nmin_count: 2\nmin_spacing: 32'))).toThrow(/at least one example/);
  });

  it('rejects a joint that points at a missing rule', () => {
    const joint = parseRuleFile(
      'joints/a-b.md',
      file(`id: joint.a-b\nkind: joint\ntitle: t\na: a\nb: b\nconnectors: [nope]\nselect: select.x\nplacement: placement.x\nconstraints: [constraint.x]\nexamples:\n  - in: {}\n    error: x`),
    );
    expect(() => buildRuleSet([joint])).toThrow(/connector.nope/);
  });

  it('parses Windows line endings', () => {
    const text = file(`id: placement.x\nkind: placement\ntitle: t\ninset: 37\nmax_step: 256\nmin_count: 2\nmin_spacing: 32\n${example}`).replace(/\n/g, '\r\n');
    expect(parseRuleFile('placement/x.md', text).id).toBe('placement.x');
  });
});

describe('expressions', () => {
  it('evaluates arithmetic over the given variables only', () => {
    expect(evalExpr('t_b / 2', { t_b: 18 })).toBe(9);
    expect(evalExpr('(t_a + 2) * 3 - 1', { t_a: 4 })).toBe(17);
    expect(evalExpr(34, {})).toBe(34);
    expect(() => evalExpr('t_c', { t_b: 18 })).toThrow(/Unknown variable/);
    expect(() => evalExpr('process.exit()', {})).toThrow();
  });
});

describe('example matcher', () => {
  it('detects mismatches (so a wrong rule example cannot pass)', () => {
    expect(partialMismatch({ points: [37, 260] }, { points: [37, 261] }, 'out')).toMatch(/expected 260, got 261/);
    expect(partialMismatch({ a: 1 }, { a: 1, b: 2 }, 'out')).toBeNull();
    expect(partialMismatch([1], [1, 2], 'out')).toMatch(/expected 1 items/);
  });
});

describe('build — 600×720×500 box with a door', () => {
  const box = build(rules, JSON.parse(readFileSync(new URL('../../samples/v2/box-600x720x500.json', import.meta.url), 'utf8')));
  const panel = (id: string) => box.panels.find((p) => p.id === id)!;
  const key = (d: { side: number; x: number; y: number; d: number; depth: number; through?: boolean }) =>
    `${d.side}|${d.x}|${d.y}|${d.d}|${d.depth}${d.through ? '|T' : ''}`;

  it('has every panel with its holes', () => {
    expect(box.panels.map((p) => [p.id, p.drills.length])).toEqual([
      ['side-left', 6],
      ['side-right', 6],
      ['top', 12],
      ['bottom', 12],
      ['back', 0],
      ['door', 2],
    ]);
  });

  it('side holes: minifix bolts 9 mm from the bottom and the top end', () => {
    expect(panel('side-left').drills.map(key).sort()).toEqual(
      [9, 711].flatMap((x) => [37, 248.5, 460].map((y) => `1|${x}|${y}|8|11`)).sort(),
    );
  });

  it('bottom holes: cross-holes in both ends + cams 34 mm in from each end', () => {
    const expected = [37, 248.5, 460].flatMap((y) => [`2|9|${y}|8|34`, `4|9|${y}|8|34`, `1|34|${y}|15|13.5`, `1|530|${y}|15|13.5`]);
    expect(panel('bottom').drills.map(key).sort()).toEqual(expected.sort());
    expect(panel('top').drills.map(key).sort()).toEqual(expected.sort());
  });

  it('door holes: two Ø35 cups on the back face, left hinge edge', () => {
    expect(panel('door').drills.map(key)).toEqual(['6|100|22.5|35|12.5', '6|614|22.5|35|12.5']);
  });

  it('wraps a joint error with the joint and face it came from', () => {
    try {
      build(rules, { ...JSON.parse(readFileSync(new URL('../../samples/v2/box-600x720x500.json', import.meta.url), 'utf8')), faces: {} });
      throw new Error('expected an error');
    } catch (e) {
      expect(e).toBeInstanceOf(ToolError);
      expect((e as ToolError).details).toMatchObject({ joint: 'side-left + bottom', outer_face: 'left' });
    }
  });
});
