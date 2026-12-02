/// <reference types="node" />
/**
 * toolsV2 CLI — deterministic joinery answers as JSON.
 *
 *   node src/toolsV2/cli.ts connect '<json>'      (or: connect --file in.json, or: connect - < in.json)
 *   node src/toolsV2/cli.ts build '<json>'        (same input forms; builds a whole construction)
 *   node src/toolsV2/cli.ts view --file in.json --out page.html   (builds, then writes an HTML drawing)
 *   node src/toolsV2/cli.ts export --file in.json --out out/name --article 18=<code> --article 3=<code>
 *       (builds, then writes one ViyarPro .project per board thickness: out/name-18mm.project, …;
 *        articles may also come from the input's "articles": {"18": "<code>"}, and edge bands from its
 *        "bands": {"carcass": {article, name, height, thickness}, "door": {…}};
 *        add --only 18 (repeatable) to export just those thicknesses;
 *        also writes out/name-hardware.csv — ViyarPro's «Доданий товар» import list)
 *   node src/toolsV2/cli.ts hardware --file in.json --out list.csv   (just the hardware list)
 *   node src/toolsV2/cli.ts catalog search "<text>" [--limit 10]   (viyar.ua catalog: code, title, price, stock, size)
 *   node src/toolsV2/cli.ts catalog get <code> [<code>…]
 *   node src/toolsV2/cli.ts rules list
 *   node src/toolsV2/cli.ts rules explain <id>
 *   node src/toolsV2/cli.ts rules check
 *
 * Always prints one JSON object: {"ok": true, ...} or {"ok": false, "error": {...}}.
 * Exit code: 0 ok, 1 tool error / failing check, 2 usage error.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from './construction.ts';
import { connect } from './engine.ts';
import { ToolError } from './errors.ts';
import { runAllExamples } from './examples.ts';
import { catalogGet, catalogSearch } from './catalog.ts';
import { loadRules } from './node.ts';
import { renderHtml } from './view.ts';
import { exportViyarProject, hardwareCsv, readBands } from './viyarProject.ts';

const USAGE =
  "usage: cli.ts connect|build '<json>' | connect|build --file <path> | connect|build - | view --file <in.json> --out <page.html> | export --file <in.json> --out <prefix> [--article <t>=<code>]… [--only <t>]… | hardware --file <in.json> --out <list.csv> | catalog search <text> [--limit <n>] | catalog get <code>… | rules list | rules explain <id> | rules check";

function main(argv: string[]): number | Promise<number> {
  const [cmd, sub, arg] = argv;
  if (cmd === 'catalog') {
    if (sub === 'search') {
      const words = argv.slice(2);
      const i = words.indexOf('--limit');
      const limit = i >= 0 ? Number(words[i + 1]) : 10;
      if (!(Number.isInteger(limit) && limit >= 1 && limit <= 50)) throw new ToolError('bad-input', '--limit must be a whole number from 1 to 50.', { field: '--limit' });
      const query = (i >= 0 ? [...words.slice(0, i), ...words.slice(i + 2)] : words).join(' ');
      return catalogSearch(query, limit).then((r) => print({ ok: true, ...r }));
    }
    if (sub === 'get') return catalogGet(argv.slice(2)).then((r) => print({ ok: true, ...r }));
    return usage();
  }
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
  if (cmd === 'view' || cmd === 'export' || cmd === 'hardware') {
    const args = argv.slice(1);
    const opt = (name: string) => {
      const i = args.indexOf(name);
      return i >= 0 ? args[i + 1] : undefined;
    };
    const inFile = opt('--file');
    const out = opt('--out');
    if (!inFile || !out) return usage();
    let input: unknown;
    try {
      input = JSON.parse(readFileSync(inFile, 'utf8'));
    } catch (e) {
      throw new ToolError('bad-json', `Input is not valid JSON: ${(e as Error).message}`);
    }
    const result = build(loadRules(), input);
    if (cmd === 'view') {
      writeFileSync(out, renderHtml(result), 'utf8');
      return print({ ok: true, construction: result.construction, file: resolve(out) });
    }
    const writeHardware = (file: string) => {
      const h = hardwareCsv(result.hardware);
      writeFileSync(file, h.csv, 'utf8');
      return {
        file: resolve(file),
        rows: h.rows,
        ...(h.leftOut.length ? { left_out: h.leftOut, left_out_why: 'no catalog code in the connector rule yet — add `code` there to include it' } : {}),
      };
    };
    if (cmd === 'hardware') return print({ ok: true, construction: result.construction, hardware: writeHardware(out) });
    const fromInput = (input as { articles?: unknown }).articles;
    const articles: Record<string, unknown> = typeof fromInput === 'object' && fromInput !== null ? { ...fromInput } : {};
    args.forEach((a, i) => {
      if (a !== '--article') return;
      const m = /^(\d+(?:\.\d+)?)=(.*)$/.exec(args[i + 1] ?? '');
      if (!m) throw new ToolError('bad-input', `--article must look like 18=12345, got ${JSON.stringify(args[i + 1])}.`, { field: '--article' });
      articles[String(Number(m[1]))] = m[2];
    });
    const only = args.flatMap((a, i) => (a === '--only' ? [Number(args[i + 1])] : []));
    if (only.some((t) => !(t > 0))) throw new ToolError('bad-input', '--only must be a board thickness in mm, e.g. --only 18.', { field: '--only' });
    const { files, notes } = exportViyarProject(result, articles, only.length ? only : undefined, readBands((input as { bands?: unknown }).bands));
    const written = files.map(({ xml, ...f }) => {
      const file = resolve(`${out}-${f.thickness}mm.project`);
      writeFileSync(file, xml, 'utf8');
      return { file, ...f };
    });
    return print({ ok: true, construction: result.construction, files: written, hardware: writeHardware(`${out}-hardware.csv`), notes });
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

function fail(e: unknown): void {
  if (!(e instanceof ToolError)) throw e;
  print({ ok: false, error: e.toJSON() });
  process.exitCode = 1;
}

try {
  const code = main(process.argv.slice(2));
  if (typeof code === 'number') process.exitCode = code;
  else code.then((c) => (process.exitCode = c), fail);
} catch (e) {
  fail(e);
}
