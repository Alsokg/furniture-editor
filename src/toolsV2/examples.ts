import { ToolError } from './errors.ts';
import { build } from './construction.ts';
import { checkHole, connect, placementPoints, resolveHoles, select } from './engine.ts';
import type { Example, Rule, RuleSet } from './types.ts';

export interface ExampleResult {
  rule: string;
  example: string;
  pass: boolean;
  message?: string;
}

/** Runs one rule's input through the engine, as its kind defines. */
function runInput(rules: RuleSet, rule: Rule, input: Record<string, unknown>): unknown {
  switch (rule.kind) {
    case 'joint':
      return connect(rules, input);
    case 'connector':
      return { holes: resolveHoles(rule, input) };
    case 'placement':
      return { points: placementPoints(rule, input.length) };
    case 'select':
      return select(rule, input);
    case 'constraint':
      return checkHole(rule, input.hole, input.t);
    case 'construction':
      return build(rules, input);
  }
}

export function runExample(rules: RuleSet, rule: Rule, ex: Example, index: number): ExampleResult {
  const label = ex.name ?? `example ${index + 1}`;
  const base = { rule: rule.id, example: label };
  let actual: unknown;
  try {
    actual = runInput(rules, rule, ex.in);
  } catch (e) {
    if (!(e instanceof ToolError)) throw e;
    if (ex.error === e.code) return { ...base, pass: true };
    return { ...base, pass: false, message: ex.error ? `expected error "${ex.error}", got "${e.code}": ${e.message}` : `unexpected error "${e.code}": ${e.message}` };
  }
  if (ex.error) return { ...base, pass: false, message: `expected error "${ex.error}", but it succeeded` };
  const mismatch = partialMismatch(ex.out, actual, 'out');
  return mismatch ? { ...base, pass: false, message: mismatch } : { ...base, pass: true };
}

/** Runs every example of every rule. */
export function runAllExamples(rules: RuleSet): ExampleResult[] {
  return rules.list.flatMap((rule) => rule.examples.map((ex, i) => runExample(rules, rule, ex, i)));
}

/**
 * `expected` matches `actual` if every key of `expected` matches (objects are
 * partial), arrays have the same length and match element-wise, and numbers are
 * equal to 1e-6. Returns a description of the first mismatch, or null.
 */
export function partialMismatch(expected: unknown, actual: unknown, path: string): string | null {
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return `${path}: expected a list, got ${JSON.stringify(actual)}`;
    if (actual.length !== expected.length) return `${path}: expected ${expected.length} items, got ${actual.length}: ${JSON.stringify(actual)}`;
    for (let i = 0; i < expected.length; i++) {
      const m = partialMismatch(expected[i], actual[i], `${path}[${i}]`);
      if (m) return m;
    }
    return null;
  }
  if (typeof expected === 'object' && expected !== null) {
    if (typeof actual !== 'object' || actual === null) return `${path}: expected an object, got ${JSON.stringify(actual)}`;
    for (const [k, v] of Object.entries(expected)) {
      const m = partialMismatch(v, (actual as Record<string, unknown>)[k], `${path}.${k}`);
      if (m) return m;
    }
    return null;
  }
  if (typeof expected === 'number' && typeof actual === 'number') {
    return Math.abs(expected - actual) < 1e-6 ? null : `${path}: expected ${expected}, got ${actual}`;
  }
  return expected === actual ? null : `${path}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
}
