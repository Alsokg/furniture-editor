import { describe, expect, it } from 'vitest';
import { buildPanels } from './buildPanels';
import { groupPanels } from './grouping';
import type { CabinetParams } from './types';

const single: CabinetParams = {
  width: 600,
  height: 720,
  depth: 500,
  panelThickness: 18,
  backThickness: 3,
  sections: [{ width: 1, shelfHeights: [342], rail: false }],
  doors: true,
  doorGap: 2,
  boxConnector: 'confirmat',
  shelfConnector: 'pins',
  materialArticle: '202847',
  backMaterialArticle: '9999',
  drilling: true,
};

const wardrobe: CabinetParams = {
  width: 1000,
  height: 2000,
  depth: 560,
  panelThickness: 18,
  backThickness: 3,
  sections: [
    { width: 0.85, shelfHeights: [600], rail: true },
    { width: 1.15, shelfHeights: [1550], rail: false },
  ],
  doors: true,
  doorGap: 3,
  boxConnector: 'confirmat',
  shelfConnector: 'pins',
  materialArticle: '202847',
  backMaterialArticle: '',
  drilling: true,
};

const byId = (p: CabinetParams) => {
  const map = new Map(buildPanels(p).map((x) => [x.id, x]));
  return (id: string) => {
    const panel = map.get(id);
    if (!panel) throw new Error(`missing panel ${id}`);
    return panel;
  };
};

describe('single-section cabinet (600×720×500)', () => {
  const get = byId(single);

  it('produces 7 panels, no divider', () => {
    const panels = buildPanels(single);
    expect(panels).toHaveLength(7); // 2 sides, top, bottom, back, 1 shelf, 1 door
    expect(panels.find((p) => p.kind === 'divider')).toBeUndefined();
  });

  it('cut sizes match the classic single-section build', () => {
    expect(get('side-left').cut).toEqual({ w: 497, h: 720, t: 18 });
    expect(get('top').cut).toEqual({ w: 564, h: 497, t: 18 });
    expect(get('bottom').cut).toEqual({ w: 564, h: 497, t: 18 });
    expect(get('back').cut).toEqual({ w: 600, h: 720, t: 3 });
    expect(get('door-0').cut).toEqual({ w: 596, h: 716, t: 18 });
    expect(get('shelf-0-0').cut).toEqual({ w: 564, h: 477, t: 18 });
    expect(get('shelf-0-0').position[1]).toBe(360); // floor(18) + 342
  });

  it('two identical sides collapse to one cutting-list row of qty 2', () => {
    const rows = groupPanels(buildPanels(single));
    expect(rows.find((r) => r.name === 'Side')?.qty).toBe(2);
  });
});

describe('two-section wardrobe (1000×2000×560)', () => {
  const panels = buildPanels(wardrobe);
  const get = byId(wardrobe);

  it('adds a divider and one door per section', () => {
    expect(panels.filter((p) => p.kind === 'divider')).toHaveLength(1);
    expect(get('divider-0').name).toBe('Divider');
    expect(panels.filter((p) => p.kind === 'front')).toHaveLength(2);
  });

  it('right door is wider than the left (right section is bigger)', () => {
    expect(get('door-1').cut.w).toBeGreaterThan(get('door-0').cut.w);
  });

  it('each section gets its shelf at the requested height', () => {
    expect(get('shelf-0-0').position[1]).toBe(18 + 600);
    expect(get('shelf-1-0').position[1]).toBe(18 + 1550);
  });

  it('asymmetric sides do NOT merge — they carry different shelf-pin heights', () => {
    const rows = groupPanels(panels);
    expect(rows.filter((r) => r.name === 'Side')).toHaveLength(2);
  });

  it('divider is drilled: end pilots (2/4) + shelf pins on both faces (1 and 6)', () => {
    const d = get('divider-0').drills;
    expect(d.some((h) => h.side === 4 && h.d === 5)).toBe(true); // top-end pilot
    expect(d.some((h) => h.side === 2 && h.d === 5)).toBe(true); // bottom-end pilot
    expect(d.some((h) => h.side === 1 && h.d === 5)).toBe(true); // left-section pin
    expect(d.some((h) => h.side === 6 && h.d === 5)).toBe(true); // right-section pin
  });

  it('top carries divider through-holes plus the side pilots', () => {
    const d = get('top').drills;
    expect(d.some((h) => h.side === 1 && h.d === 7 && h.through)).toBe(true); // divider joint
    expect(d.some((h) => h.side === 2 && h.d === 5)).toBe(true); // left side pilot
    expect(d.some((h) => h.side === 4 && h.d === 5)).toBe(true); // right side pilot
  });

  it('drilling can be turned off', () => {
    const off = buildPanels({ ...wardrobe, drilling: false });
    expect(off.every((p) => p.drills.length === 0)).toBe(true);
  });
});
