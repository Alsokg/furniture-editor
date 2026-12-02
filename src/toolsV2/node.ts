/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRuleSet, parseRuleFile } from './rules.ts';
import type { RuleSet } from './types.ts';

/** The repository's `rules/` folder. */
export const RULES_DIR = fileURLToPath(new URL('../../rules/', import.meta.url));

/** Loads and cross-checks every rule file under `dir` (README.md is skipped). */
export function loadRules(dir: string = RULES_DIR): RuleSet {
  const files = (readdirSync(dir, { recursive: true }) as string[])
    .map((f) => f.replace(/\\/g, '/'))
    .filter((f) => f.endsWith('.md') && !/(^|\/)README\.md$/i.test(f))
    .sort();
  const rules = files.map((f) => parseRuleFile(relative(dir, join(dir, f)).replace(/\\/g, '/'), readFileSync(join(dir, f), 'utf8')));
  return buildRuleSet(rules);
}
