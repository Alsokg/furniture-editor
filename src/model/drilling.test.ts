import { describe, expect, it } from 'vitest';
import { buildPanels } from './buildPanels';
import type { CabinetParams, Panel } from './types';

const base: CabinetParams = {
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
  backMaterialArticle: '',
  drilling: true,
};

const pick = (p: CabinetParams, id: string): Panel => {
  const panel = buildPanels(p).find((x) => x.id === id);
  if (!panel) throw new Error(`missing ${id}`);
  return panel;
};
const confirmats = (panel: Panel) => panel.drills.filter((h) => h.d === 7);

describe('adaptive confirmat count (skill §5)', () => {
  it('confirmats per joint scale with carcass depth', () => {
    const shallow = confirmats(pick({ ...base, depth: 320 }, 'side-left')).length;
    const deep = confirmats(pick({ ...base, depth: 900 }, 'side-left')).length;
    expect(shallow).toBeGreaterThanOrEqual(4); // ≥ 2 per joint × 2 joints
    expect(deep).toBeGreaterThan(shallow);
  });

  it('side through-holes align with the top pilots along depth', () => {
    const sideYs = [...new Set(confirmats(pick(base, 'side-left')).map((h) => h.y))].sort((a, b) => a - b);
    const topYs = [...new Set(pick(base, 'top').drills.filter((h) => h.side === 2).map((h) => h.y))].sort((a, b) => a - b);
    expect(sideYs).toEqual(topYs);
  });
});

describe('edge-case hardening (from adversarial review)', () => {
  it('blind bores never punch through a thin (10mm) panel — F1/F2', () => {
    const p = { ...base, panelThickness: 10 };
    const blind = [
      ...pick(p, 'side-left').drills.filter((h) => h.d === 5),
      ...pick(p, 'door-0').drills,
    ];
    expect(blind.length).toBeGreaterThan(0);
    for (const h of blind) expect(h.depth).toBeLessThanOrEqual(10 - 3);
  });

  it('a short door gets non-overlapping hinge cups — F3', () => {
    for (const height of [200, 230, 260]) {
      const cups = pick({ ...base, height }, 'door-0').drills;
      for (let i = 1; i < cups.length; i++) {
        expect(cups[i].x - cups[i - 1].x).toBeGreaterThanOrEqual(35);
      }
    }
  });

  it('shallow carcass keeps confirmat positions in-bounds', () => {
    const p = { ...base, depth: 150 };
    const ys = confirmats(pick(p, 'side-left')).map((h) => h.y);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(150 - base.backThickness);
  });
});

describe('minifix outer box (Ø15 cam + Ø8 bolt)', () => {
  const mfx: CabinetParams = { ...base, boxConnector: 'minifix' };

  it('sides get Ø8 bolt anchors and NO Ø7 through-holes', () => {
    const side = pick(mfx, 'side-left');
    expect(side.drills.some((h) => h.d === 8 && h.side === 1)).toBe(true);
    expect(side.drills.some((h) => h.through)).toBe(false);
  });

  it('top gets Ø15 cams + Ø8 cross-holes, no Ø5 side pilots', () => {
    const top = pick(mfx, 'top');
    expect(top.drills.some((h) => h.d === 15 && h.side === 1)).toBe(true); // cam on the face
    expect(top.drills.some((h) => h.d === 8 && (h.side === 2 || h.side === 4))).toBe(true); // cross-hole
    expect(top.drills.some((h) => h.d === 5 && (h.side === 2 || h.side === 4))).toBe(false); // no confirmat pilot
  });

  it('every minifix Ø is ViyarPro-legal and the cams stay in-bounds', () => {
    const dims = buildPanels(mfx);
    const all = dims.flatMap((p) => p.drills);
    const faceBlind = [2, 5, 6, 8, 10, 12, 15, 18, 20, 35];
    const endFace = [4.5, 5, 6, 8, 10, 11, 12, 13, 14];
    for (const h of all) {
      if (h.through) expect([4, 5, 7, 8, 10]).toContain(h.d);
      else if (h.side === 1 || h.side === 6) expect(faceBlind).toContain(h.d);
      else expect(endFace).toContain(h.d);
    }
    const top = pick(mfx, 'top');
    for (const cam of top.drills.filter((h) => h.d === 15)) {
      expect(cam.x).toBeGreaterThan(0);
      expect(cam.x).toBeLessThan(mfx.width);
    }
  });

  it('divider follows the box connector (full knock-down carcass)', () => {
    const twoSection = (bc: CabinetParams['boxConnector']): CabinetParams => ({
      ...mfx,
      boxConnector: bc,
      width: 1000,
      sections: [
        { width: 1, shelfHeights: [], rail: false },
        { width: 1, shelfHeights: [], rail: false },
      ],
    });
    const mfxDiv = buildPanels(twoSection('minifix')).find((p) => p.kind === 'divider');
    expect(mfxDiv?.drills.some((h) => h.d === 15)).toBe(true); // cam
    expect(mfxDiv?.drills.some((h) => h.d === 8 && (h.side === 2 || h.side === 4))).toBe(true); // cross-hole
    expect(mfxDiv?.drills.some((h) => h.through)).toBe(false);

    const cfmDiv = buildPanels(twoSection('confirmat')).find((p) => p.kind === 'divider');
    expect(cfmDiv?.drills.some((h) => h.d === 5 && (h.side === 2 || h.side === 4))).toBe(true); // confirmat pilot
  });
});

describe('minifix shelves (fixed)', () => {
  it('fixed shelf gets Ø15 cams + Ø8 cross-holes; the side gets Ø8 anchors, no Ø5 pins', () => {
    const mfx: CabinetParams = { ...base, shelfConnector: 'minifix' };
    const shelf = buildPanels(mfx).find((p) => p.kind === 'shelf');
    expect(shelf?.drills.some((h) => h.d === 15)).toBe(true); // cam
    expect(shelf?.drills.some((h) => h.d === 8 && (h.side === 2 || h.side === 4))).toBe(true); // cross-hole
    const side = pick(mfx, 'side-left');
    expect(side.drills.some((h) => h.d === 5)).toBe(false); // no adjustable pins
    expect(side.drills.some((h) => h.d === 8 && h.side === 1)).toBe(true); // Ø8 shelf anchors
  });

  it('adjustable (pins) shelves leave the shelf itself undrilled', () => {
    const shelf = buildPanels({ ...base, shelfConnector: 'pins' }).find((p) => p.kind === 'shelf');
    expect(shelf?.drills.length).toBe(0);
  });
});
