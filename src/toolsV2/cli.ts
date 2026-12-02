/// <reference types="node" />
/**
 * toolsV2 CLI — deterministic joinery answers as JSON.
 *
 *   node src/toolsV2/cli.ts connect '<json>'      (or: connect --file in.json, or: connect - < in.json)
 *   node src/toolsV2/cli.ts build '<json>'        (same input forms; builds a whole construction)
 *   node src/toolsV2/cli.ts rules list
 *   node src/toolsV2/cli.ts rules explain <id>
 *   node src/toolsV2/cli.ts rules check
 *
 * Always prints one JSON object: {"ok": true, ...} or {"ok": false, "error": {...}}.
 * Exit code: 0 ok, 1 tool error / failing check, 2 usage error.
 */
import { readFileSync } from 'node:fs';
import { build } from './construction.ts';
import { connect } from './engine.ts';
import { ToolError } from './errors.ts';
import { runAllExamples } from './examples.ts';
import { loadRules } from './node.ts';

const USAGE =
  "usage: cli.ts connect|build '<json>' | connect|build --file <path> | connect|build - | rules list | rules explain <id> | rules check";

function main(argv: string[]): number {
  const [cmd, sub, arg] = argv;
  if (cmd === 'connect' || cmd === 'build') {
    const text = sub === '--file' ? readFileSync(arg, 'utf8') : sub === '-' ? readFileSync(0, 'utf8') : sub;
    if (!text) return usage();
    let input: unknown;
    try {
      input = JSON.parse(text);
    } catch (e) {
      throw new ToolError('bad-json', `Input is not valid JSON: ${(e as Error).message}`);
    }
    return print(cmd === 'build' ? build(loadRules(), input) : connect(loadRules(), input));
  }
  if (cmd === 'rules' && sub === 'list') {
    const rules = loadRules();
    return print({
      ok: true,
      rules: rules.list.map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        file: `rules/${r.file}`,
        ...(r.kind === 'joint' ? { panels: [r.a, r.b], connectors: r.connectors } : {}),
      })),
    });
  }
  if (cmd === 'rules' && sub === 'explain') {
    if (!arg) return usage();
    const rule = loadRules().byId.get(arg);
    if (!rule) throw new ToolError('unknown-rule', `No rule "${arg}". Run "rules list" for the ids.`);
    const { body, ...header } = rule;
    return print({ ok: true, rule: { ...header, file: `rules/${rule.file}` }, explanation: body });
  }
  if (cmd === 'rules' && sub === 'check') {
    const rules = loadRules();
    const results = runAllExamples(rules);
    const failures = results.filter((r) => !r.pass);
    print({ ok: failures.length === 0, rules: rules.list.length, examples: results.length, failures });
    return failures.length ? 1 : 0;
  }
  return usage();
}

function print(value: unknown): number {
  process.stdout.write(JSON.stringify(value, null, 2) + '\n');
  return 0;
}

function usage(): number {
  print({ ok: false, error: { code: 'usage', message: USAGE } });
  return 2;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  if (!(e instanceof ToolError)) throw e;
  print({ ok: false, error: e.toJSON() });
  process.exitCode = 1;
}
