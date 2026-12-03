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
import { exportViyarProject, hardwareCsv, readBands } from './viyarProject.ts';
import { bandSize, catalogGet, catalogSearch, sheetSize, toItem } from './catalog.ts';
import { scene3d } from './model3d.ts';
import { renderHtml } from './view.ts';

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
    expect(codeOf(() => connect(rules, { ...BASE, b: 'window' }))).toBe('no-joint-rule');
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

  it('floor() rounds down to whole millimetres, ignoring float noise', () => {
    expect(evalExpr('floor(533 + 1.5 * 18 - 1.5 * 3)', {})).toBe(555);
    expect(evalExpr('floor(w / 3) * 3', { w: 1000 })).toBe(999);
    expect(evalExpr('floor(0.1 + 0.2 + 0.7)', {})).toBe(1);
    expect(() => evalExpr('floor(1', {})).toThrow(/missing \)/);
    expect(() => evalExpr('floor', {})).toThrow(/Unknown variable/);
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
      ['side-left', 6 + 4], // + 2 hinge plates × 2 holes
      ['side-right', 6],
      ['top', 12],
      ['bottom', 12],
      ['back', 0],
      ['door', 2],
    ]);
  });

  it('side holes: minifix bolts 9 mm from the bottom and the top end, hinge plates on the 37 mm line', () => {
    const bolts = [9, 711].flatMap((x) => [37, 248.5, 460].map((y) => `1|${x}|${y}|8|11`));
    // door from 3 to 717, cups 100 and 614 up the door → plate holes 16 mm either side
    const plates = [87, 119, 601, 633].map((x) => `1|${x}|37|5|12`);
    expect(panel('side-left').drills.map(key).sort()).toEqual([...bolts, ...plates].sort());
    expect(panel('side-right').drills.map(key).sort()).toEqual(bolts.sort());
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

describe('export — ViyarPro .project', () => {
  const input = JSON.parse(readFileSync(new URL('../../samples/v2/wardrobe-2-section.json', import.meta.url), 'utf8'));
  const result = build(rules, input);
  const { files, notes } = exportViyarProject(result, { '18': '18073', '3': '12345' });
  const board = files.find((f) => f.thickness === 18)!;
  const back = files.find((f) => f.thickness === 3)!;

  it('writes one file per board thickness, each with its own article', () => {
    expect(files.map((f) => [f.thickness, f.article, f.panels.length])).toEqual([
      [18, '18073', 14],
      [3, '12345', 1],
    ]);
    expect(board.xml.match(/type="sheet"/g)).toHaveLength(1);
    expect(board.xml).toContain('<viyar version="27">');
    expect(back.xml).not.toContain('type="band"');
  });

  it('groups identical panels and carries every hole', () => {
    expect(board.details).toBe(10);
    expect(board.xml).toMatch(/amount="5" widthFull="571" heightFull="587"/);
    expect(board.xml.match(/type="drilling"/g)).toHaveLength(board.holes);
    expect(board.holes).toBe(result.panels.filter((p) => p.cut.t === 18).reduce((n, p) => n + p.drills.length, 0));
  });

  it('vertical-grain panels lie with their height along x; doors are tagged and 2 mm banded', () => {
    expect(board.xml).toMatch(/widthFull="2100" heightFull="597" multiplicity="1" grain="1" description="side-left"/);
    expect(board.xml).toMatch(/detKind="door" description="door-top-left"/);
    expect(board.xml).toMatch(/<left type="kromka" param="3"/);
  });

  it('through holes are written t + 5 deep', () => {
    expect(board.xml).toMatch(/side="1" x="582" y="37" xo="582" yo="37" xl="0" yl="0" d="7" depth="23"/);
  });

  it('flags sizes that are not whole millimetres', () => {
    // The wardrobe rounds its doors down to whole mm, so nothing to flag there…
    expect(notes.some((n) => n.includes('not whole millimetres'))).toBe(false);
    // …but a box with a 2.25 mm door gap gives a 595.5 × 715.5 door.
    const boxInput = JSON.parse(readFileSync(new URL('../../samples/v2/box-600x720x500.json', import.meta.url), 'utf8'));
    const box = build(rules, { ...boxInput, door_gap: 2.25 });
    const boxNotes = exportViyarProject(box, { '18': '1', '3': '2' }).notes;
    expect(boxNotes.some((n) => n.includes('door 715.5×595.5'))).toBe(true);
  });

  it('--only exports just the asked thicknesses and says what it left out', () => {
    const r = exportViyarProject(result, { '18': '18073' }, [18]);
    expect(r.files.map((f) => f.thickness)).toEqual([18]);
    expect(r.notes.some((n) => n.includes('3 mm (back)'))).toBe(true);
    expect(codeOf(() => exportViyarProject(result, { '18': '18073' }, [16]))).toBe('bad-input');
  });

  it('never invents an article', () => {
    expect(codeOf(() => exportViyarProject(result, { '18': '18073' }))).toBe('missing-input');
    expect(codeOf(() => exportViyarProject(result, { '18': 'oak', '3': '1' }))).toBe('bad-input');
  });
});

describe('hardware list', () => {
  const wardrobe = build(rules, JSON.parse(readFileSync(new URL('../../samples/v2/wardrobe-2-section.json', import.meta.url), 'utf8')));

  it('connect counts hardware per connection point', () => {
    const r = connect(rules, { ...BASE, connector: 'confirmat', length: 597 });
    expect(r.hardware).toEqual([{ name: 'Конфірмат (стяжка) оцинков. 7,0х50 мм під шестигранник', code: '190106', qty: 4 }]);
    // minifix: cam, dowel, sleeve — 3 points on a 497 joint
    expect(connect(rules, BASE).hardware.map((h) => [h.code, h.qty])).toEqual([['61281', 3], ['57722', 3], ['116765', 3]]);
  });

  it('build sums it over every joint', () => {
    expect(wardrobe.hardware.map((h) => [h.code ?? null, h.qty, h.joints.length])).toEqual([
      ['61281', 16, 4], // minifix cams: 4 side joints × 4 points
      ['57722', 16, 4], // minifix dowels
      ['116765', 16, 4], // dowel sleeves
      ['190106', 8, 2], // confirmats: 2 divider joints × 4 points
      ['190093', 20, 10], // shelf pins: 10 shelf-wall joints × 2
      ['176223', 12, 4], // hinges: 4 + 4 + 2 + 2
      ['190257', 63, 5], // back screws: 15 + 15 (sides 2100) + 9 + 9 (top, bottom 1164) + 15 (divider 2064)
      ['60797', 2, 1], // wall brackets (angle)…
      ['190064', 2, 1], // …screw into the top…
      ['81796', 2, 1], // …and wall plug
    ]);
  });

  it('CSV keeps items without a code out, and says so', () => {
    const h = hardwareCsv([{ name: 'x', qty: 2 }, { name: 'y', code: '5', qty: 1 }]);
    expect(h.rows).toBe(1);
    expect(h.leftOut).toEqual([{ name: 'x', qty: 2 }]);
  });

  it('CSV is ViyarPro\'s import format, one row per code', () => {
    const h = hardwareCsv(wardrobe.hardware);
    const lines = h.csv.split('\n');
    expect(lines[0]).toBe('\uFEFFКод;Кількість;Назва');
    expect(lines.slice(1, -1).map((l) => l.split(";").slice(0, 2).join(";"))).toEqual([
      "61281;16", "57722;16", "116765;16", "190106;8", "190093;20", "176223;12", "190257;63", "60797;2", "190064;2", "81796;2",
    ]);
    expect(lines.at(-1)).toBe("");
    expect(h.leftOut).toEqual([]);
  });

  it('CSV merges lines with the same code', () => {
    expect(hardwareCsv([{ name: 'a', code: '1', qty: 2 }, { name: 'a', code: '1', qty: 3 }]).csv).toContain('1;5;a');
  });
});

describe('export — edge bands', () => {
  const input = JSON.parse(readFileSync(new URL('../../samples/v2/wardrobe-2-section.json', import.meta.url), 'utf8'));
  const result = build(rules, input);

  it('uses the input bands; one shared band becomes one band material', () => {
    const { files, notes } = exportViyarProject(result, input.articles, [18], readBands(input.bands));
    const xml = files[0].xml;
    expect(xml).toContain('type="sheet" article="35178"');
    expect(xml.match(/type="band"/g)).toHaveLength(1);
    expect(xml).toContain('<material id="2" type="band" article="157909" name="D4/63 Крайка ПВХ Дуб Сонома світлий 22х2мм Maag" height="22" thickness="2" />');
    expect(xml).not.toMatch(/param="3"/);
    expect(xml).toMatch(/<bottom type="kromka" param="2"/);
    expect(notes.some((n) => n.includes('No "bands"'))).toBe(false);
  });

  it('without bands it falls back to generic uncoded ones and says so', () => {
    const { files, notes } = exportViyarProject(result, input.articles, [18]);
    expect(files[0].xml.match(/type="band" article=""/g)).toHaveLength(2);
    expect(notes.some((n) => n.includes('No "bands"'))).toBe(true);
  });

  it('rejects incomplete or impossible bands', () => {
    expect(codeOf(() => readBands({ carcass: input.bands.carcass }))).toBe('missing-input');
    expect(codeOf(() => readBands({ ...input.bands, door: { ...input.bands.door, article: 'oak' } }))).toBe('bad-input');
    const narrow = { article: '1', name: 'thin', height: 16, thickness: 1 };
    expect(codeOf(() => exportViyarProject(result, input.articles, [18], { carcass: narrow, door: narrow }))).toBe('bad-input');
  });
});

describe('catalog — parsing (offline)', () => {
  it('reads sheet sizes from the slug in every form seen', () => {
    expect(sheetSize('dsp_lam_kronospan_3025_pr_dub_sonoma_svetlyy_2800kh2070kh16_mm', '')).toEqual({ length: 2800, width: 2070, thickness: 16, from: 'slug' });
    expect(sheetSize('kronospan_3025_pr_dub_sonoma_svet_2800_2070_18', '')).toEqual({ length: 2800, width: 2070, thickness: 18, from: 'slug' });
    expect(sheetSize('lkhdf_dub_sonoma_svetlyy_3025_kronospan_3mm', '')).toEqual({ thickness: 3, from: 'slug' });
  });

  it('falls back to the title, and says so', () => {
    expect(sheetSize('no_size_here', 'ДСП 2800х2070х18 мм')).toEqual({ length: 2800, width: 2070, thickness: 18, from: 'title' });
    expect(sheetSize(null, 'ХДФ Дуб Сонома 3мм')).toEqual({ thickness: 3, from: 'title' });
    expect(sheetSize('x', 'no size')).toBeUndefined();
  });

  it('reads edge band sizes from the title', () => {
    expect(bandSize('D4/63 Крайка ПВХ Дуб Сонома світлий 22х2мм (100 м.п.) Maag')).toEqual({ height: 22, thickness: 2, from: 'title' });
    expect(bandSize('Крайка 22x0,8 мм')).toEqual({ height: 22, thickness: 0.8, from: 'title' });
  });

  it('only parses sizes for sheet materials and bands', () => {
    const base = { product_code: 190106, product_title: 'Конфірмат 7,0х50 мм', price: 1.21, base_measure: { name: 'шт' }, availability_status_type: 'in_stock' };
    const hw = toItem({ ...base, path: 'catalog/mebelnaya_furnitura/styazhki', slug: 'konfirmat' });
    expect(hw).toEqual({ code: '190106', title: 'Конфірмат 7,0х50 мм', price: 1.21, unit: 'шт', stock: 'in_stock', path: 'catalog/mebelnaya_furnitura/styazhki', slug: 'konfirmat' });
    expect(toItem({ ...base, path: 'catalog/plitnye_materialy/dsp/x', slug: 'a_2800kh2070kh18_mm' }).sheet?.thickness).toBe(18);
  });

  it('rejects bad input before any network call', async () => {
    await expect(catalogGet(['oak'])).rejects.toMatchObject({ code: 'bad-input' });
    await expect(catalogGet([])).rejects.toMatchObject({ code: 'missing-input' });
    await expect(catalogSearch('  ')).rejects.toMatchObject({ code: 'missing-input' });
  });
});

describe('plinth (optional panel)', () => {
  const input = JSON.parse(readFileSync(new URL('../../samples/v2/wardrobe-2-section.json', import.meta.url), 'utf8'));

  it('plinth 0 leaves the board and its joints out, and says so', () => {
    const r = build(rules, { ...input, plinth: 0 });
    expect(r.panels.some((p) => p.id === 'plinth')).toBe(false);
    expect(r.joints.some((j) => j.b === 'plinth')).toBe(false);
    expect(r.omitted).toEqual(['plinth', 'plinth-back']);
    expect(r.fittings?.some((f) => f.connector === 'leg')).toBe(false); // no legs without a plinth
    expect(r.fittings?.map((f) => f.connector)).toEqual(['wall-bracket']); // the wall brackets stay
  });

  it('a plinth raises the bottom: its side bolts move up by the plinth height', () => {
    const r = build(rules, { ...input, plinth: 100, upper_zone: 600 });
    const side = r.panels.find((p) => p.id === 'side-left')!;
    expect(side.drills.filter((d) => d.side === 1 && d.d === 8 && d.x < 200).map((d) => [d.x, d.y])).toEqual([
      [109, 37], [109, 211.333], [109, 385.667], [109, 560], // bottom joint, 9 above the bottom's lower face
      [25, 9], [75, 9], // front plinth board, 9 in front of its back face
      [25, 588], [75, 588], // back plinth board (front face at 579), 9 behind it
    ]);
    expect(r.hardware.find((h) => h.code === '61281')!.qty).toBe(16 + 8); // + 4 plinth-board joints × 2 points
  });

  it('8 legs: sleeve holes Ø8×13 in the lower edges, leg + sleeve in the hardware', () => {
    const r = build(rules, { ...input, plinth: 100, upper_zone: 600 });
    const legHoles = (id: string) => r.panels.find((p) => p.id === id)!.drills.filter((d) => d.d === 8 && d.depth === 13).map((d) => [d.side, d.x, d.y, d.depth]);
    expect(legHoles('side-left')).toEqual([[2, 9, 37, 13], [2, 9, 560, 13]]);
    expect(legHoles('side-right')).toEqual([[4, 9, 37, 13], [4, 9, 560, 13]]); // mirrored panel: its lower end is edge 4
    expect(legHoles('plinth')).toEqual([[5, 388, 9, 13], [5, 776, 9, 13]]);
    expect(legHoles('plinth-back')).toEqual([[5, 776, 9, 13], [5, 388, 9, 13]]); // mirrored panel: x measured from the other end
    expect(r.hardware.filter((h) => h.code === '11354' || h.code === '11353').map((h) => [h.code, h.qty])).toEqual([['11354', 8], ['11353', 8]]);
  });

  it('a shelf pin on a hinge-plate hole is caught (plinth 100, 450 top section)', () => {
    expect(codeOf(() => build(rules, { ...input, plinth: 100 }))).toBe('holes-clash');
  });

  it('a plinth too low for two connectors is an error', () => {
    expect(codeOf(() => build(rules, { ...input, plinth: 60 }))).toBe('joint-too-short');
  });
});

describe('grain', () => {
  const input = JSON.parse(readFileSync(new URL('../../samples/v2/wardrobe-2-section.json', import.meta.url), 'utf8'));
  const result = build(rules, { ...input, plinth: 100, upper_zone: 600 });
  const xml = exportViyarProject(result, input.articles, [18], readBands(input.bands)).files[0].xml;
  const detailOf = (id: string) => xml.match(new RegExp(`<detail [^>]*description="${id}"[^>]*>`))![0];

  it('horizontal grain: texture locked along the panel width (plinth)', () => {
    expect(detailOf('plinth')).toMatch(/widthFull="1164" heightFull="100" multiplicity="1" grain="1"/);
  });

  it('vertical grain: locked along the height; horizontal: along the width; any: free', () => {
    expect(detailOf('side-left')).toMatch(/widthFull="2100" heightFull="597" multiplicity="1" grain="1"/);
    expect(detailOf('top')).toMatch(/widthFull="1164" heightFull="597" multiplicity="1" grain="1"/); // left to right
    expect(xml).toMatch(/widthFull="571" heightFull="587" multiplicity="1" grain="1"/); // shelves, left to right
    const back = exportViyarProject(result, input.articles, [3]).files[0].xml;
    expect(back).toMatch(/widthFull="2100" heightFull="1200" multiplicity="1" grain="1"/); // up, like the sides
    const free = { ...result.panels[0], id: 'free', grain: 'any' as const, drills: [], place: undefined };
    const xmlFree = exportViyarProject({ ...result, panels: [free] }, input.articles, [18]).files[0].xml;
    expect(xmlFree).toMatch(/widthFull="597" heightFull="2100" multiplicity="1" grain="0"/);
  });

  it('the rule loader accepts only the three grains', () => {
    const file = (grain: string) =>
      `---\nid: construction.x\nkind: construction\ntitle: t\ninputs: [w]\npanels:\n  - { id: p, role: side, name: P, w: w, h: w, t: 18, grain: ${grain}, edging: [] }\njoints:\n  - { a: p, b: p, length: w }\nexamples:\n  - in: {}\n    error: x\n---\n`;
    expect(parseRuleFile('construction/x.md', file('horizontal')).kind).toBe('construction');
    expect(() => parseRuleFile('construction/x.md', file('diagonal'))).toThrow(/vertical, horizontal or any/);
  });
});

describe('3D view', () => {
  const input = JSON.parse(readFileSync(new URL('../../samples/v2/wardrobe-2-section.json', import.meta.url), 'utf8'));
  const result = build(rules, { ...input, plinth: 100, upper_zone: 600 });
  const scene = scene3d(result);
  const box = (id: string) => scene.boxes.find((b) => b.id === id)!;

  it('turns each placed panel into a box from its place and plane', () => {
    expect(box('side-left')).toMatchObject({ min: [0, 0, 0], size: [18, 2100, 597] }); // side: t × h × w
    expect(box('bottom')).toMatchObject({ min: [18, 100, 0], size: [1164, 18, 597] }); // flat: w × t × h
    expect(box('door-bottom-left')).toMatchObject({ min: [3, 103, -18], size: [595, 1395, 18] }); // front: w × h × t
    expect(scene.unplaced).toEqual([]);
  });

  it('knows which edge each door swings on, from its hinge joint', () => {
    expect(scene.boxes.filter((b) => b.role === 'door').map((b) => [b.id, b.hinge])).toEqual([
      ['door-bottom-left', 'left'], ['door-bottom-right', 'right'], ['door-top-left', 'left'], ['door-top-right', 'right'],
    ]);
  });

  it('puts fittings (legs) under the panel edges they are drilled into', () => {
    const legs = scene.markers.filter((m) => m.connector === 'leg');
    expect(legs).toHaveLength(8);
    expect(legs.every((m) => m.min[1] === -22 && m.size[1] === 22)).toBe(true); // all point down from the floor line
    expect(scene.markers.filter((m) => m.connector === 'wall-bracket').map((m) => [m.min[1], m.min[2]])).toEqual([[2083, 597], [2083, 597]]); // behind the top's back edge, centred on its thickness (2082 + 9 − 8)
    expect(scene.markers[0]).toMatchObject({ connector: 'leg', min: [1, -22, 29], size: [16, 22, 16] }); // side-left, 37 from the front
  });

  it('the page embeds the scene and the viewer, and stays a safe script', () => {
    const html = renderHtml(result);
    expect(html).toContain('<canvas id="v3d">');
    expect(html).toContain('window.SCENE3D = {"boxes":');
    expect(html).toContain('data-doors="open"');
    const evil = renderHtml({ ...result, panels: result.panels.map((p, i) => (i === 0 ? { ...p, id: '</script><b>x' } : p)) });
    expect(evil).not.toContain('"</script><b>x"');
  });

  it('a construction with one door works too (box)', () => {
    const boxInput = JSON.parse(readFileSync(new URL('../../samples/v2/box-600x720x500.json', import.meta.url), 'utf8'));
    const s = scene3d(build(rules, boxInput));
    expect(s.boxes.find((b) => b.role === 'door')!.hinge).toBe('left');
    expect(s.markers).toEqual([]);
  });
});

describe('orientation (face1): every panel drawn as a normal drawing of its side 1', () => {
  const input = JSON.parse(readFileSync(new URL('../../samples/v2/wardrobe-2-section.json', import.meta.url), 'utf8'));
  const r = build(rules, { ...input, plinth: 100, upper_zone: 600 });
  const panel = (id: string) => r.panels.find((p) => p.id === id)!;

  it('mirrors exactly the opposite-handed panels', () => {
    expect(r.panels.filter((p) => p.mirrored).map((p) => p.id)).toEqual(['side-right', 'bottom', 'plinth-back', 'divider']);
    expect(r.notes.some((n) => n.includes('Orientation not checked'))).toBe(false);
  });

  it('the right side is the mirror of the left: same holes, x measured from its other end', () => {
    const left = panel('side-left').drills.filter((d) => d.side === 1 && d.depth === 11).map((d) => d.x).sort((a, b) => a - b);
    const right = panel('side-right').drills.filter((d) => d.side === 1 && d.depth === 11).map((d) => d.x).sort((a, b) => a - b);
    expect(right).toEqual(left.map((x) => 2100 - x).sort((a, b) => a - b)); // bolts: bottom (109), top (2091), plinth (25, 75)
    expect(right).toContain(2075); // plinth bolt 25 mm from the floor end = 2075 from the top end
  });

  it('the divider pins are measured from its upper end', () => {
    const shelf = panel('shelf-l1');
    const pin = panel('divider').drills.filter((d) => d.side === 1 && d.d === 5);
    expect(pin[0].x).toBe(1964 - (shelf.place!.y - 118 - 2.5)); // 1964 high, lower end at 118
  });

  it('a face1 that is not one of the panel’s faces is an error', () => {
    const bad = parseRuleFile(
      'construction/x.md',
      `---
id: construction.x
kind: construction
title: t
inputs: [w]
panels:
  - { id: p, role: side, name: P, w: w, h: w, t: 18, grain: vertical, edging: [], face1: '+y', place: { x: 0, y: 0, z: 0, plane: side } }
  - { id: q, role: bottom, name: Q, w: w, h: w, t: 18, grain: any, edging: [], place: { x: 0, y: 0, z: 0, plane: flat } }
joints:
  - { a: p, b: q, length: w, b_end: left, outer_face: f }
examples:
  - in: {}
    error: x
---
`,
    );
    const set = buildRuleSet([...rules.list.filter((x) => x.kind !== 'construction'), bad]);
    expect(codeOf(() => build(set, { construction: 'construction.x', w: 500, faces: { f: { outer_face_visible: true, outer_face_reachable: true } }, conditions: { reassembly: false, caps_ok: false } }))).toBe('bad-input');
  });
});
