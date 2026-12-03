import { readFileSync } from 'node:fs';
import type { BuiltPanel, BuildResult } from './construction.ts';
import { scene3d } from './model3d.ts';
import type { Drill } from './types.ts';

/**
 * Renders a build result as one self-contained HTML page: a front view and an
 * interactive 3D view of the assembly (from each panel's `place`; view3d.js,
 * no libraries, works offline), a flat drawing of every panel with its holes,
 * the cut list, hardware and joints. Drawing only — every number comes from `build`.
 *
 * Panel flat frames follow flat.ts: vertical-grain panels (sides, dividers,
 * doors) have x along their height `h`; the others have x along their width `w`.
 */
export function renderHtml(result: BuildResult): string {
  const title = result.construction;
  const inputs = Object.entries(result.inputs)
    .map(([k, v]) => `<span><b>${esc(k)}</b> ${v}</span>`)
    .join('');
  const placed = result.panels.filter((p) => p.place);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>${CSS}</style>
</head>
<body>
<header>
  <h1>${esc(title)}</h1>
  <div class="inputs">${inputs}</div>
</header>
<main>
${placed.length ? frontView(placed) + view3dSection(result) : '<p class="muted">This construction gives no panel positions, so there is no front or 3D view.</p>'}
<section>
  <h2>Panels and holes</h2>
  <p class="legend">
    <span><svg width="14" height="14"><circle cx="7" cy="7" r="5" class="h1"/></svg> face hole, side 1</span>
    <span><svg width="14" height="14"><circle cx="7" cy="7" r="5" class="h6"/></svg> face hole, side 6</span>
    <span><svg width="14" height="14"><circle cx="7" cy="7" r="5" class="h1 thr"/></svg> through hole</span>
    <span><svg width="18" height="14"><rect x="1" y="4" width="14" height="6" class="he"/></svg> end (edge) hole</span>
    <span class="muted">Flat frame: origin lower-left, side 1 up; hover a hole for its numbers.</span>
  </p>
  <div class="sheets">${result.panels.map(sheet).join('')}</div>
</section>
<section>
  <h2>Cut list</h2>
  ${cutList(result.panels)}
</section>
<section>
  <h2>Hardware</h2>
  ${hardwareTable(result.hardware)}
</section>
<section>
  <h2>Joints</h2>
  <table><thead><tr><th>a</th><th>b</th><th>Rule</th><th>Connector</th><th>Points along joint</th></tr></thead><tbody>
  ${result.joints.map((j) => `<tr><td>${esc(j.a)}</td><td>${esc(j.b)}</td><td>${esc(j.joint)}</td><td>${esc(j.connector)}</td><td>${j.points.join(', ')}</td></tr>`).join('')}
  </tbody></table>
  <h3>Not checked yet</h3>
  <ul>${result.notChecked.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
</section>
</main>
<script>${SCRIPT}</script>
${placed.length ? `<script>window.SCENE3D = ${jsonForScript(scene3d(result))};</script>
<script>${VIEW3D}</script>` : ''}
</body>
</html>
`;
}

// ─── 3D view ────────────────────────────────────────────────────────────────

/** The WebGL viewer (plain browser JS), read once and embedded into every page. */
const VIEW3D = readFileSync(new URL('./view3d.js', import.meta.url), 'utf8');

function view3dSection(result: BuildResult): string {
  const s = scene3d(result);
  const hasDoors = s.boxes.some((b) => b.role === 'door');
  const hasBack = s.boxes.some((b) => b.role === 'back');
  return `<section>
  <h2>3D view</h2>
  <div class="toolbar">
    ${hasDoors ? '<span>Doors</span><button data-doors="closed" class="on">closed</button><button data-doors="open">open</button><button data-doors="hidden">hidden</button>' : ''}
    ${hasBack ? '<button data-back class="on">back panel</button>' : ''}
    <span>View</span><button data-view="iso">3/4</button><button data-view="front">front</button><button data-view="back">back</button>
  </div>
  <canvas id="v3d"></canvas>
  <p class="muted">Drag to rotate · right-drag or shift-drag to pan · wheel to zoom · double-click to reset.${s.markers.length ? ' Dark blocks are fittings (e.g. legs).' : ''}${s.unplaced.length ? ` Not drawn (no position): ${s.unplaced.map(esc).join(', ')}.` : ''}</p>
</section>`;
}

/** JSON that is safe inside a <script> element. */
function jsonForScript(v: unknown): string {
  // Every "<" becomes the JSON escape u003c (with a leading backslash), so "</script>" cannot end the element.
  return JSON.stringify(v).split('<').join(String.fromCharCode(92) + 'u003c');
}

// ─── front view ─────────────────────────────────────────────────────────────

interface Box {
  p: BuiltPanel;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

/** A panel's outline as seen from the front. */
function frontBox(p: BuiltPanel): Box {
  const { x, y, z, plane } = p.place!;
  const { w, h, t } = p.cut;
  if (plane === 'side') return { p, x, y, w: t, h, z };
  if (plane === 'flat') return { p, x, y, w, h: t, z };
  return { p, x, y, w, h, z };
}

function frontView(panels: BuiltPanel[]): string {
  const boxes = panels.map(frontBox).sort((a, b) => b.z - a.z);
  const minX = Math.min(...boxes.map((b) => b.x));
  const maxX = Math.max(...boxes.map((b) => b.x + b.w));
  const minY = Math.min(...boxes.map((b) => b.y));
  const maxY = Math.max(...boxes.map((b) => b.y + b.h));
  const pad = 140;
  const W = maxX - minX;
  const H = maxY - minY;
  const sy = (y: number) => maxY - y; // SVG y grows downwards

  const shapes = boxes
    .map((b) => {
      const cls = b.p.role === 'door' ? 'door' : b.p.role === 'back' ? 'back' : 'carcass';
      const label = `${b.p.id} — ${b.p.cut.w}×${b.p.cut.h}×${b.p.cut.t}`;
      const rect = `<rect x="${b.x}" y="${sy(b.y + b.h)}" width="${b.w}" height="${b.h}" class="${cls}"><title>${esc(label)}</title></rect>`;
      if (b.p.role !== 'door') return rect;
      return `<g class="door-g">${rect}${hingeMarks(b, sy)}<text x="${b.x + b.w / 2}" y="${sy(b.y + b.h / 2)}" class="dlabel">${esc(b.p.id.replace(/^door-/, ''))}</text></g>`;
    })
    .join('');

  const dims = [
    dimH(minX, maxX, sy(minY) + 70, `${W}`),
    dimV(maxX + 70, sy(maxY), sy(minY), `${H}`),
    ...shelfDims(boxes, minX, maxX, sy),
  ].join('');

  return `<section>
  <h2>Front view</h2>
  <label class="toggle"><input type="checkbox" id="doors" checked> show doors</label>
  <p class="muted">Shelf numbers = height of the shelf's lower face above the floor. Dashed circles = hinge cups (behind the door).</p>
  <div class="front"><svg viewBox="${minX - pad} ${-pad} ${W + 2 * pad + 60} ${H + 2 * pad}" class="front-svg doors-on">
    ${shapes}${dims}
  </svg></div>
</section>`;
}

/** Hinge cups (on the door's back face) shown dashed, so the hinge side is visible from the front. */
function hingeMarks(b: Box, sy: (y: number) => number): string {
  return b.p.drills
    .filter((d) => d.side === 6 && d.d === 35)
    .map((d) => {
      // Door flat frame: x along the height from the lower edge, y across from the left edge.
      return `<circle cx="${b.x + d.y}" cy="${sy(b.y + d.x)}" r="${d.d / 2}" class="cup"/>`;
    })
    .join('');
}

/** Height of each shelf's lower face, on the nearer outer edge (left half → left, right half → right). */
function shelfDims(boxes: Box[], minX: number, maxX: number, sy: (y: number) => number): string {
  return boxes
    .filter((b) => b.p.role === 'shelf')
    .map((b) => {
      const y = sy(b.y + b.h / 2);
      const left = b.x + b.w / 2 < (minX + maxX) / 2;
      return left
        ? `<text x="${minX - 12}" y="${y + 10}" class="sdim" text-anchor="end">${round1(b.y)}</text><line x1="${minX - 8}" x2="${b.x}" y1="${y}" y2="${y}" class="lead"/>`
        : `<text x="${maxX + 12}" y="${y + 10}" class="sdim">${round1(b.y)}</text><line x1="${b.x + b.w}" x2="${maxX + 8}" y1="${y}" y2="${y}" class="lead"/>`;
    })
    .join('');
}

function dimH(x1: number, x2: number, y: number, label: string): string {
  return `<g class="dim"><line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/><line x1="${x1}" x2="${x1}" y1="${y - 20}" y2="${y + 20}"/><line x1="${x2}" x2="${x2}" y1="${y - 20}" y2="${y + 20}"/><text x="${(x1 + x2) / 2}" y="${y - 14}">${label}</text></g>`;
}

function dimV(x: number, y1: number, y2: number, label: string): string {
  const my = (y1 + y2) / 2;
  return `<g class="dim"><line x1="${x}" x2="${x}" y1="${y1}" y2="${y2}"/><line x1="${x - 20}" x2="${x + 20}" y1="${y1}" y2="${y1}"/><line x1="${x - 20}" x2="${x + 20}" y1="${y2}" y2="${y2}"/><text x="${x + 18}" y="${my}" transform="rotate(90 ${x + 18} ${my})">${label}</text></g>`;
}

// ─── panel sheets ───────────────────────────────────────────────────────────

function sheet(p: BuiltPanel): string {
  const vertical = p.grain === 'vertical';
  const X = vertical ? p.cut.h : p.cut.w;
  const Y = vertical ? p.cut.w : p.cut.h;
  const s = Math.min(340 / X, 220 / Y);
  const pw = X * s;
  const ph = Y * s;
  const m = 14;
  const px = (x: number) => m + x * s;
  const py = (y: number) => m + ph - y * s;

  const holes = p.drills.map((d) => hole(d, X, Y, s, px, py)).join('');
  const rows = p.drills
    .map((d) => `<tr><td>${d.side}</td><td>${d.x}</td><td>${d.y}</td><td>${d.d}</td><td>${d.through ? 'through' : d.depth}</td></tr>`)
    .join('');
  const edges = Object.entries(p.edging).filter(([, on]) => on).map(([e]) => e);

  return `<figure class="sheet">
  <figcaption><b>${esc(p.id)}</b> <span>${p.cut.w} × ${p.cut.h} × ${p.cut.t}</span></figcaption>
  <svg width="${pw + 2 * m}" height="${ph + 2 * m + 14}">
    <rect x="${m}" y="${m}" width="${pw}" height="${ph}" class="panel ${p.role}"/>
    ${holes}
    <text x="${m}" y="${ph + 2 * m + 8}" class="axis">x → ${X}  ·  y ↑ ${Y}</text>
  </svg>
  <div class="meta">${esc(p.name)} · grain ${p.grain} · edging ${edges.length ? edges.join(', ') : 'none'} · ${p.drills.length} holes</div>
  ${p.drills.length ? `<details><summary>hole list</summary><table class="holes"><thead><tr><th>side</th><th>x</th><th>y</th><th>Ø</th><th>depth</th></tr></thead><tbody>${rows}</tbody></table></details>` : ''}
</figure>`;
}

function hole(d: Drill, X: number, Y: number, s: number, px: (x: number) => number, py: (y: number) => number): string {
  const tip = `<title>side ${d.side} · x ${d.x} · y ${d.y} · Ø${d.d} × ${d.through ? 'through' : d.depth}</title>`;
  if (d.side === 1 || d.side === 6) {
    const r = Math.max((d.d / 2) * s, 2.2);
    return `<circle cx="${px(d.x)}" cy="${py(d.y)}" r="${r}" class="h${d.side}${d.through ? ' thr' : ''}">${tip}</circle>`;
  }
  // End holes: drawn as a slot going into the panel from its edge.
  const len = Math.max(d.depth * s, 4);
  const wid = Math.max(d.d * s, 2.5);
  if (d.side === 2) return `<rect x="${px(0)}" y="${py(d.y) - wid / 2}" width="${len}" height="${wid}" class="he">${tip}</rect>`;
  if (d.side === 4) return `<rect x="${px(X) - len}" y="${py(d.y) - wid / 2}" width="${len}" height="${wid}" class="he">${tip}</rect>`;
  if (d.side === 3) return `<rect x="${px(d.y) - wid / 2}" y="${py(Y)}" width="${wid}" height="${len}" class="he">${tip}</rect>`;
  return `<rect x="${px(d.y) - wid / 2}" y="${py(0) - len}" width="${wid}" height="${len}" class="he">${tip}</rect>`;
}

// ─── cut list ───────────────────────────────────────────────────────────────

function cutList(panels: BuiltPanel[]): string {
  const groups = new Map<string, { p: BuiltPanel; ids: string[] }>();
  for (const p of panels) {
    const key = JSON.stringify([p.name, p.cut, p.grain, p.edging, p.drills]);
    const g = groups.get(key);
    if (g) g.ids.push(p.id);
    else groups.set(key, { p, ids: [p.id] });
  }
  const rows = [...groups.values()]
    .map(({ p, ids }) => {
      const edges = Object.entries(p.edging).filter(([, on]) => on).map(([e]) => e).join(', ') || '—';
      return `<tr><td>${esc(p.name)}</td><td class="num">${p.cut.w}</td><td class="num">${p.cut.h}</td><td class="num">${p.cut.t}</td><td class="num">${ids.length}</td><td>${p.grain}</td><td>${edges}</td><td class="num">${p.drills.length}</td><td class="muted">${ids.map(esc).join(', ')}</td></tr>`;
    })
    .join('');
  return `<table><thead><tr><th>Part</th><th>w</th><th>h</th><th>t</th><th>qty</th><th>grain</th><th>edging</th><th>holes each</th><th>ids</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="muted">Identical panels (same size, edging and holes) are grouped. Sizes are finished sizes — saw sizes subtract the edge band.</p>`;
}

// ─── hardware ───────────────────────────────────────────────────────────────

function hardwareTable(lines: BuildResult['hardware']): string {
  if (!lines.length) return '<p class="muted">No hardware.</p>';
  const rows = lines
    .map((h) => `<tr><td>${h.code ? esc(h.code) : '<span class="warn">no code</span>'}</td><td class="num">${h.qty}</td><td>${esc(h.name)}</td><td class="muted">${h.joints.length} joints</td></tr>`)
    .join('');
  return `<table><thead><tr><th>Code</th><th>qty</th><th>Item</th><th>From</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="muted">Items with a code go into the ViyarPro hardware list (<code>cli.ts export</code> / <code>hardware</code> → CSV). Add a <code>code</code> in the connector rule to include the others.</p>`;
}

// ─── helpers ────────────────────────────────────────────────────────────────

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

const SCRIPT = `
const svg = document.querySelector('.front-svg');
const toggle = document.getElementById('doors');
if (svg && toggle) toggle.addEventListener('change', (e) => svg.classList.toggle('doors-on', e.target.checked));
`;

const CSS = `
:root { --ink:#1f2328; --muted:#6a737d; --line:#d0d7de; --wood:#e9dcc3; --wood-edge:#7a6347; --door:rgba(150,180,210,.55); --door-edge:#2f5878; }
* { box-sizing: border-box; }
body { margin:0; font:14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color:var(--ink); background:#f6f8fa; }
header { padding:20px 28px 12px; background:#fff; border-bottom:1px solid var(--line); }
h1 { margin:0 0 8px; font-size:20px; }
h2 { font-size:16px; margin:0 0 12px; }
h3 { font-size:14px; margin:16px 0 6px; }
.inputs { display:flex; flex-wrap:wrap; gap:6px 14px; color:var(--muted); }
.inputs b { color:var(--ink); font-weight:600; }
main { padding:20px 28px 40px; display:grid; gap:20px; }
section { background:#fff; border:1px solid var(--line); border-radius:8px; padding:16px 18px; }
.front { display:flex; justify-content:center; }
.front-svg { width:100%; max-width:760px; height:auto; max-height:78vh; }
.carcass { fill:var(--wood); stroke:var(--wood-edge); stroke-width:3; }
.back { fill:#f4efe6; stroke:#b9a88f; stroke-width:2; }
.door { fill:var(--door); stroke:var(--door-edge); stroke-width:4; }
.cup { fill:none; stroke:var(--door-edge); stroke-width:3; stroke-dasharray:8 6; }
.dlabel { font-size:34px; fill:var(--door-edge); text-anchor:middle; dominant-baseline:middle; }
.front-svg:not(.doors-on) .door-g { display:none; }
.dim line { stroke:var(--muted); stroke-width:2; }
.dim text { font-size:36px; fill:var(--ink); text-anchor:middle; }
.sdim { font-size:28px; fill:var(--muted); }
.lead { stroke:#c5ccd3; stroke-width:1.5; stroke-dasharray:6 6; }
.toggle { display:inline-flex; gap:6px; align-items:center; margin-bottom:8px; cursor:pointer; }
.legend { display:flex; flex-wrap:wrap; gap:6px 18px; align-items:center; margin:0 0 12px; }
.legend span { display:inline-flex; gap:6px; align-items:center; }
.sheets { display:grid; grid-template-columns:repeat(auto-fill, minmax(380px, 1fr)); gap:14px; }
.sheet { margin:0; border:1px solid var(--line); border-radius:6px; padding:10px 12px; background:#fcfcfd; }
.sheet figcaption { margin-bottom:6px; display:flex; justify-content:space-between; }
.sheet figcaption span { color:var(--muted); font-variant-numeric:tabular-nums; }
.panel { fill:var(--wood); stroke:var(--wood-edge); stroke-width:1.2; }
.panel.door { fill:#dbe6f0; stroke:var(--door-edge); }
.panel.back { fill:#f4efe6; stroke:#b9a88f; }
.h1 { fill:#fff; stroke:#c0392b; stroke-width:1.4; }
.h6 { fill:#fff; stroke:#1f6feb; stroke-width:1.4; stroke-dasharray:3 2; }
.thr { fill:#c0392b; }
.he { fill:#f0a020; stroke:#a86a00; stroke-width:.8; }
.axis { font-size:11px; fill:var(--muted); }
.meta { font-size:12px; color:var(--muted); margin-top:4px; }
details { margin-top:6px; font-size:12px; }
table { border-collapse:collapse; width:100%; font-size:13px; }
th, td { text-align:left; padding:5px 8px; border-bottom:1px solid #eaeef2; }
th { color:var(--muted); font-weight:600; }
td.num { text-align:right; font-variant-numeric:tabular-nums; }
table.holes td { padding:2px 6px; font-variant-numeric:tabular-nums; }
.muted { color:var(--muted); }
#v3d { width:100%; height:min(72vh, 680px); display:block; border:1px solid var(--line); border-radius:6px; background:#f6f8fa; touch-action:none; cursor:grab; }
#v3d:active { cursor:grabbing; }
.toolbar { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-bottom:10px; }
.toolbar span { color:var(--muted); margin:0 2px 0 8px; }
.toolbar span:first-child { margin-left:0; }
.toolbar button { font:inherit; padding:4px 10px; border:1px solid var(--line); border-radius:6px; background:#fff; cursor:pointer; }
.toolbar button.on { background:var(--ink); color:#fff; border-color:var(--ink); }
.warn { color:#b35900; font-weight:600; }
`;
