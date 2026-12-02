import type { Drill, Edging, Panel, PanelKind } from './types';

export interface PartsRow {
  name: string;
  qty: number;
  w: number;
  h: number;
  t: number;
  edging: Edging;
  kind: PanelKind;
  grain: 'vertical' | 'any';
  drills: Drill[];
}

/**
 * Groups identical panels (same name, cut size, AND drilling) into cutting-list
 * rows. Drilling is part of the key so two same-size panels with different holes
 * — e.g. the two sides of an asymmetric wardrobe — stay separate parts.
 */
export function groupPanels(panels: Panel[]): PartsRow[] {
  const rows = new Map<string, PartsRow>();
  for (const p of panels) {
    const key = `${p.name}|${p.cut.w}x${p.cut.h}x${p.cut.t}|${JSON.stringify(p.drills)}`;
    const row = rows.get(key);
    if (row) {
      row.qty += 1;
    } else {
      rows.set(key, {
        name: p.name,
        qty: 1,
        w: p.cut.w,
        h: p.cut.h,
        t: p.cut.t,
        edging: p.edging,
        kind: p.kind,
        grain: p.grain,
        drills: p.drills,
      });
    }
  }
  return [...rows.values()];
}
