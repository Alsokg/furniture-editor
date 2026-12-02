import type { CabinetParams } from './types';

/** Shelves sit this much back from the carcass front edge, mm. */
export const SHELF_SETBACK = 20;

export interface SectionLayout {
  index: number;
  /** Opening bounds between inner faces of the bounding walls (side/divider). */
  x0: number;
  x1: number;
  width: number;
  centerX: number;
  /** Shelf heights, mm from the interior floor. */
  shelfHeights: number[];
  rail: boolean;
}

export interface Layout {
  t: number;
  W: number;
  H: number;
  innerW: number;
  interiorH: number;
  carcassDepth: number;
  shelfDepth: number;
  zCarcass: number;
  /** World-Y of the interior floor (top of the bottom panel). */
  floorY: number;
  sections: SectionLayout[];
  /** Divider center X positions (empty for a single section). */
  dividers: { centerX: number }[];
}

/**
 * Resolves the cabinet parameters into concrete geometry: interior envelope,
 * per-section opening bounds, and divider positions. Both buildPanels and the
 * drilling generator read this, so panel positions and hole positions always
 * agree.
 *
 * Coordinates: X = width (centered at 0), Y = height (0 at the floor),
 * Z = depth (front toward +Z). Carcass panels stop at the overlaid back, so the
 * carcass slab is shifted forward by backThickness/2.
 */
export function computeLayout(p: CabinetParams): Layout {
  const { width: W, height: H, depth: D, panelThickness: t, backThickness: tb } = p;
  const innerW = W - 2 * t;
  const interiorH = H - 2 * t;
  const carcassDepth = D - tb;
  const nSections = Math.max(1, p.sections.length);
  const nDividers = nSections - 1;

  // Total width available to openings, after removing the dividers.
  const openingTotal = innerW - nDividers * t;
  const weightSum = p.sections.reduce((s, sec) => s + Math.max(0.0001, sec.width), 0);

  // Section opening widths as whole mm (cabinet parts are cut to integer mm;
  // fractional sizes also produce invalid over-precise numbers in the export).
  // The last section absorbs the rounding remainder so the total stays exact.
  const widths = p.sections.map((sec) => Math.round((openingTotal * Math.max(0.0001, sec.width)) / weightSum));
  widths[widths.length - 1] += openingTotal - widths.reduce((a, b) => a + b, 0);

  const sections: SectionLayout[] = [];
  const dividers: { centerX: number }[] = [];
  let cursor = -innerW / 2; // left inner face of the left side

  p.sections.forEach((sec, i) => {
    const width = widths[i];
    const x0 = cursor;
    const x1 = cursor + width;
    sections.push({
      index: i,
      x0,
      x1,
      width,
      centerX: (x0 + x1) / 2,
      shelfHeights: sec.shelfHeights,
      rail: sec.rail,
    });
    cursor = x1;
    if (i < p.sections.length - 1) {
      dividers.push({ centerX: cursor + t / 2 });
      cursor += t;
    }
  });

  return {
    t,
    W,
    H,
    innerW,
    interiorH,
    carcassDepth,
    shelfDepth: carcassDepth - SHELF_SETBACK,
    zCarcass: tb / 2,
    floorY: t,
    sections,
    dividers,
  };
}
