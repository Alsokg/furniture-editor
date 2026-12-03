import type { BuiltPanel, BuildResult } from './construction.ts';
import { ToolError } from './errors.ts';
import type { Drill } from './types.ts';

/**
 * ViyarPro `.project` export of a build result.
 *
 * Format: docs/viyarpro-project-format.md; lessons from the deleted exporter
 * (which imported successfully): docs/legacy-exporters.md. In short:
 *   - plain XML, UTF-8, Bazis2Viyar-style `project → viyar(27) → materials, details`
 *     (not SJCL-encrypted: ViyarPro's client crashed on encrypted files when its
 *     sjcl library was not loaded; plaintext reaches the same backend);
 *   - ONE sheet material per file → one file per board thickness;
 *   - the sheet `article` must be a real ViyarPro catalog code, or the importer
 *     drops every detail — so it is a required input, never a default;
 *   - every hole is an explicit `<operation type="drilling">`; a through hole is
 *     written `depth = t + 5`; coordinates to 0.1 mm.
 *
 * Panel → detail: widthFull runs along the flat frame's x (a vertical-grain
 * panel's height, otherwise its width), heightFull along y. Edge banding maps
 * onto that frame: front → bottom (y = 0, where the joints' `u` starts), back →
 * top, left → left (x = 0), right → right. Each panel's frame is a normal
 * drawing of side 1 (build's orientPanel). Side-6 hole coordinates are written
 * in the same frame as side 1 (seen through the board). Both, and the band on
 * the y = 0 edge, were confirmed by a test import (2026-12-03).
 */

/** An edge band material: its catalog code and size (height = band width, thickness). */
export interface BandSpec {
  article: string;
  name: string;
  height: number;
  thickness: number;
}

/** Which band each kind of panel gets: doors vs every other (carcass) panel. */
export interface BandChoice {
  carcass: BandSpec;
  door: BandSpec;
}

/** Used when the input names no bands: the deleted exporter's generic bands, without catalog codes. */
const DEFAULT_BANDS: BandChoice = {
  carcass: { article: '', name: 'PVC edge 22x0.5', height: 22, thickness: 0.5 },
  door: { article: '', name: 'PVC edge 22x2', height: 22, thickness: 2 },
};

/** Reads `bands` from the input: `{ carcass: BandSpec, door: BandSpec }` (both required when given). */
export function readBands(raw: unknown): BandChoice | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'object' || raw === null) throw new ToolError('bad-input', '"bands" must be { carcass: {...}, door: {...} }.', { field: 'bands' });
  const out = {} as BandChoice;
  for (const role of ['carcass', 'door'] as const) {
    const b = (raw as Record<string, unknown>)[role] as Record<string, unknown> | undefined;
    const where = `bands.${role}`;
    if (typeof b !== 'object' || b === null) throw new ToolError('missing-input', `${where} is required: { article, name, height, thickness }.`, { missing: [where] });
    if (typeof b.article !== 'string' || !/^\d+$/.test(b.article)) throw new ToolError('bad-input', `${where}.article must be a catalog code (digits).`, { field: `${where}.article` });
    if (typeof b.name !== 'string' || !b.name.trim()) throw new ToolError('bad-input', `${where}.name must be a non-empty string.`, { field: `${where}.name` });
    for (const k of ['height', 'thickness'] as const) {
      if (typeof b[k] !== 'number' || !((b[k] as number) > 0)) throw new ToolError('bad-input', `${where}.${k} must be a positive number (mm).`, { field: `${where}.${k}` });
    }
    out[role] = { article: b.article, name: b.name, height: b.height as number, thickness: b.thickness as number };
  }
  return out;
}

const XML_DECL = '<?xml version="1.0" encoding="utf-8" ?>';

export interface ViyarFile {
  thickness: number;
  article: string;
  xml: string;
  details: number;
  panels: string[];
  holes: number;
}

/**
 * One `.project` XML per board thickness. `articles` maps a thickness (as a
 * string, e.g. "18") to its ViyarPro catalog code; `bands` gives the edge band
 * for doors and for every other panel (without it, generic uncoded bands).
 */
export function exportViyarProject(
  result: BuildResult,
  articles: Record<string, unknown>,
  only?: number[],
  bands?: BandChoice,
): { files: ViyarFile[]; notes: string[] } {
  const byThickness = new Map<number, BuiltPanel[]>();
  for (const p of result.panels) {
    const list = byThickness.get(p.cut.t) ?? [];
    list.push(p);
    byThickness.set(p.cut.t, list);
  }
  const skipped: string[] = [];
  if (only) {
    const unknown = only.filter((t) => !byThickness.has(t));
    if (unknown.length) {
      throw new ToolError('bad-input', `No panels are ${unknown.join(', ')} mm thick (thicknesses here: ${[...byThickness.keys()].join(', ')}).`, { field: 'only' });
    }
    for (const t of [...byThickness.keys()]) {
      if (only.includes(t)) continue;
      skipped.push(`${t} mm (${byThickness.get(t)!.map((p) => p.id).join(', ')})`);
      byThickness.delete(t);
    }
  }

  const missing = [...byThickness.keys()].filter((t) => articles[String(t)] === undefined);
  if (missing.length) {
    throw new ToolError(
      'missing-input',
      `A ViyarPro catalog article is required for every board thickness. Missing: ${missing.map((t) => `${t} mm (${byThickness.get(t)!.map((p) => p.id).join(', ')})`).join('; ')}.`,
      { missing: missing.map((t) => `articles.${t}`), hint: 'The article is the product_code from viyar.ua (docs/viyar-catalog-api.md); a fake code makes ViyarPro drop every detail.' },
    );
  }

  const notes = new Set<string>();
  const choice = bands ?? DEFAULT_BANDS;
  if (!bands) notes.add('No "bands" in the input: edge bands are written without catalog codes (generic 0.5 mm carcass / 2 mm door).');
  if (skipped.length) notes.add(`Not exported (not asked for): ${skipped.join('; ')}.`);
  const fractional: string[] = [];
  const files = [...byThickness.entries()].map(([t, panels]) => {
    const article = articles[String(t)];
    if (typeof article !== 'string' || !/^\d+$/.test(article)) {
      throw new ToolError('bad-input', `articles.${t} must be a ViyarPro catalog code (digits), got ${JSON.stringify(article)}.`, { field: `articles.${t}` });
    }
    for (const p of panels) checkInside(p);

    const groups = groupPanels(panels);
    // One band material per distinct band; ids start at 2 (id 1 is the sheet).
    const banded = panels.filter((p) => Object.values(p.edging).some(Boolean));
    const bandIds = new Map<string, { id: number; spec: BandSpec }>();
    const bandOf = (p: BuiltPanel) => (p.role === 'door' ? choice.door : choice.carcass);
    for (const p of banded) {
      const spec = bandOf(p);
      const key = JSON.stringify(spec);
      if (!bandIds.has(key)) bandIds.set(key, { id: bandIds.size + 2, spec });
    }
    const bandId = (p: BuiltPanel) => bandIds.get(JSON.stringify(bandOf(p)))!.id;
    const details = groups.map((g, i) => detail(i + 1, g.panel, g.ids, bandId));
    for (const g of groups) {
      const { wf, hf } = fullSize(g.panel);
      if (!Number.isInteger(wf) || !Number.isInteger(hf)) fractional.push(`${g.ids.join('+')} ${wf}×${hf}`);
    }
    const materials: XmlNode[] = [
      { '-id': 1, '-type': 'sheet', '-article': article, '-name': `Sheet ${t}mm`, '-width': 3000, '-height': 3000, '-thickness': t },
      ...[...bandIds.values()].map(({ id, spec }) => ({ '-id': id, '-type': 'band', '-article': spec.article, '-name': spec.name, '-height': spec.height, '-thickness': spec.thickness })),
    ];
    for (const { spec } of bandIds.values()) {
      if (spec.height < t) throw new ToolError('bad-input', `Edge band "${spec.name}" is ${spec.height} mm wide — narrower than the ${t} mm board.`, { field: 'bands' });
    }
    return {
      thickness: t,
      article,
      xml: writeXml(project(materials, details)),
      details: details.length,
      panels: panels.map((p) => p.id),
      holes: panels.reduce((n, p) => n + p.drills.length, 0),
    };
  });
  if (fractional.length) {
    notes.add(
      `Sizes that are not whole millimetres: ${fractional.join('; ')}. Every file the earlier exporter got imported used whole millimetres — check these in the import, or pick inputs that give whole sizes.`,
    );
  }
  return { files, notes: [...notes] };
}

// ─── details ────────────────────────────────────────────────────────────────

/** Finished size in the flat frame: x along a vertical-grain panel's height, otherwise along its width (so x follows a horizontal grain too). */
function fullSize(p: BuiltPanel): { wf: number; hf: number } {
  const vertical = p.grain === 'vertical';
  return { wf: round1(vertical ? p.cut.h : p.cut.w), hf: round1(vertical ? p.cut.w : p.cut.h) };
}

function detail(id: number, p: BuiltPanel, ids: string[], bandId: (p: BuiltPanel) => number): XmlNode {
  const { wf, hf } = fullSize(p);
  const banded = Object.values(p.edging).some(Boolean);
  const band = banded ? bandId(p) : 0;
  const edge = (on: boolean): XmlNode => (on ? { '-type': 'kromka', '-param': band, '-drop': '0' } : { '-type': '', '-param': '', '-drop': '0' });
  const node: XmlNode = {
    '-id': id,
    '-material': 1,
    '-barcode': '',
    '-amount': ids.length,
    '-widthFull': wf,
    '-heightFull': hf,
    '-multiplicity': 1,
    // 1 = texture locked along widthFull (the flat x); fullSize() already puts x along the grain.
    '-grain': p.grain === 'any' ? 0 : 1,
    ...(p.role === 'door' ? { '-detKind': 'door' } : {}),
    '-description': ids.length === 1 ? ids[0] : `${p.name} (${ids.join(', ')})`,
    '-marker': '0',
    '-decoratedSide': 'front',
    edges: {
      left: edge(p.edging.left),
      top: edge(p.edging.back),
      right: edge(p.edging.right),
      bottom: edge(p.edging.front),
    },
  };
  if (p.drills.length) {
    node.operations = {
      operation: p.drills.map((d, i) => ({
        '-id': i + 1,
        '-type': 'drilling',
        '-side': d.side,
        '-x': round1(d.x),
        '-y': round1(d.y),
        '-xo': round1(d.x),
        '-yo': round1(d.y),
        '-xl': '0',
        '-yl': '0',
        '-d': d.d,
        '-depth': d.through ? p.cut.t + 5 : d.depth,
      })),
    };
  }
  return node;
}

/** Identical panels (name, size, grain, edging and every hole) become one detail with an amount. */
function groupPanels(panels: BuiltPanel[]): { panel: BuiltPanel; ids: string[] }[] {
  const groups = new Map<string, { panel: BuiltPanel; ids: string[] }>();
  for (const p of panels) {
    const key = JSON.stringify([p.name, p.role, p.cut, p.grain, p.edging, p.drills]);
    const g = groups.get(key);
    if (g) g.ids.push(p.id);
    else groups.set(key, { panel: p, ids: [p.id] });
  }
  return [...groups.values()];
}

/** Every hole must land on its panel: face holes inside the face, edge holes along their edge. */
function checkInside(p: BuiltPanel): void {
  const { wf, hf } = fullSize(p);
  const bad = (d: Drill) =>
    new ToolError('hole-outside-panel', `Panel "${p.id}" (${wf} × ${hf}): hole on side ${d.side} at (${d.x}, ${d.y}) is outside the panel.`, { panel: p.id, hole: d });
  const within = (v: number, max: number) => v >= -1e-9 && v <= max + 1e-9;
  for (const d of p.drills) {
    if (d.side === 1 || d.side === 6) {
      if (!within(d.x, wf) || !within(d.y, hf)) throw bad(d);
    } else if (d.side === 2 || d.side === 4) {
      if (!within(d.y, hf) || !within(d.x, p.cut.t)) throw bad(d);
    } else if (!within(d.x, wf) || !within(d.y, p.cut.t)) {
      throw bad(d);
    }
  }
}

function project(materials: XmlNode[], details: XmlNode[]): XmlNode {
  return {
    project: {
      '-currency': '',
      '-version': '1',
      '-costOperation': '0',
      '-costMaterial': '0',
      '-cost': '0',
      '-date': '',
      '-orderDate': '',
      '-productFilter': false,
      viyar: {
        '-version': 27,
        order: { '-delivery': '', '-uuid': '' },
        creator: { '-id': 'Bazis2Viyar', '-version': '5.10', '-bazisVersion': '2274' },
        constructor: { '-id': 'dsp', '-site': '' },
        materials: { material: materials },
        details: { detail: details },
      },
    },
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ─── XML (ObjTree convention, as the Bazis2Viyar converter writes it) ─────────
// '-name' → attribute; nested object → child element; array → repeated elements.

type XmlNode = { [key: string]: XmlValue };
type XmlValue = string | number | boolean | XmlNode | XmlNode[];

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function element(name: string, node: XmlNode, indent: string): string {
  const attrs: string[] = [];
  const children: string[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('-')) attrs.push(`${key.slice(1)}="${esc(String(value))}"`);
    else if (Array.isArray(value)) for (const item of value) children.push(element(key, item, indent + '\t'));
    else if (typeof value === 'object') children.push(element(key, value, indent + '\t'));
    else children.push(`${indent}\t<${key}>${esc(String(value))}</${key}>`);
  }
  const open = `<${name}${attrs.length ? ' ' + attrs.join(' ') : ''}`;
  if (!children.length) return `${indent}${open} />`;
  return `${indent}${open}>\n${children.join('\n')}\n${indent}</${name}>`;
}

function writeXml(root: XmlNode): string {
  const [name, node] = Object.entries(root)[0];
  return `${XML_DECL}\n${element(name, node as XmlNode, '')}\n`;
}

// ─── hardware CSV («Доданий товар» import) ──────────────────────────────────

/**
 * ViyarPro's hardware import list: UTF-8 with BOM, `;`-separated, header
 * `Код;Кількість;Назва` (code; quantity; name) — the format of a list ViyarPro
 * accepted (furnitureList.csv, 2026-12-02). Only items with a catalog code can
 * go in; the rest are returned in `leftOut` so nothing is ordered by guess.
 */
export function hardwareCsv(lines: { name: string; code?: string; qty: number }[]): { csv: string; rows: number; leftOut: { name: string; qty: number }[] } {
  const coded = new Map<string, { name: string; qty: number }>();
  const leftOut: { name: string; qty: number }[] = [];
  for (const l of lines) {
    if (!l.code) {
      leftOut.push({ name: l.name, qty: l.qty });
      continue;
    }
    if (l.name.includes(';')) throw new ToolError('bad-input', `Hardware name contains ";" (the CSV separator): ${l.name}`, { name: l.name });
    const prev = coded.get(l.code);
    coded.set(l.code, { name: prev?.name ?? l.name, qty: (prev?.qty ?? 0) + l.qty });
  }
  const body = [...coded.entries()].map(([code, l]) => `${code};${l.qty};${l.name}`);
  return { csv: '\uFEFF' + ['Код;Кількість;Назва', ...body].join('\n') + '\n', rows: body.length, leftOut };
}
