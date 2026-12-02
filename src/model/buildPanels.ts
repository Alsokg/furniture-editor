import { drillDivider, drillDoor, drillShelf, drillSide, drillTopBottom } from './drilling';
import { computeLayout, SHELF_SETBACK } from './layout';
import type { CabinetParams, Drill, Edging, Panel } from './types';

export { SHELF_SETBACK };

const NO_EDGING: Edging = { front: false, back: false, left: false, right: false };
const FRONT_EDGE: Edging = { ...NO_EDGING, front: true };
const ALL_EDGES: Edging = { front: true, back: true, left: true, right: true };

/**
 * Derives the full panel set of an N-section cabinet from its parameters.
 * Geometry comes from computeLayout (shared with the drilling generator, so
 * panel and hole positions never diverge). Drilling is attached per panel when
 * `params.drilling` is on.
 *
 * Construction: sides run full height; top/bottom are captured between them;
 * each divider is captured between top and bottom; the back overlays the rear;
 * each section gets fixed shelves at its declared heights and one full-overlay
 * door hinged on its outer edge.
 */
export function buildPanels(p: CabinetParams): Panel[] {
  const L = computeLayout(p);
  const { t, W, H, innerW, interiorH, carcassDepth, shelfDepth, zCarcass, floorY } = L;
  const tb = p.backThickness;
  const drillOn = p.drilling;
  const panels: Panel[] = [];
  const nothing: Drill[] = [];

  // Sides — full height. Each carries drilling for its adjacent section.
  const first = L.sections[0];
  const last = L.sections[L.sections.length - 1];
  for (const [side, section] of [['left', first], ['right', last]] as const) {
    const x = (side === 'left' ? -1 : 1) * (W - t) / 2;
    panels.push({
      id: `side-${side}`,
      name: 'Side',
      kind: 'carcass',
      grain: 'vertical',
      cut: { w: carcassDepth, h: H, t },
      dims: [t, H, carcassDepth],
      position: [x, H / 2, zCarcass],
      edging: { ...FRONT_EDGE },
      drills: drillOn ? drillSide(L, section, p.boxConnector, p.shelfConnector) : nothing,
    });
  }

  // Top and bottom — between the sides.
  for (const [id, name, y] of [['top', 'Top', H - t / 2], ['bottom', 'Bottom', t / 2]] as const) {
    panels.push({
      id,
      name,
      kind: 'carcass',
      grain: 'any',
      cut: { w: innerW, h: carcassDepth, t },
      dims: [innerW, t, carcassDepth],
      position: [0, y, zCarcass],
      edging: { ...FRONT_EDGE },
      drills: drillOn ? drillTopBottom(L, p.boxConnector) : nothing,
    });
  }

  // Vertical dividers — captured between top and bottom.
  L.dividers.forEach((div, i) => {
    panels.push({
      id: `divider-${i}`,
      name: 'Divider',
      kind: 'divider',
      grain: 'vertical',
      cut: { w: carcassDepth, h: interiorH, t },
      dims: [t, interiorH, carcassDepth],
      position: [div.centerX, floorY + interiorH / 2, zCarcass],
      edging: { ...FRONT_EDGE },
      drills: drillOn ? drillDivider(L, L.sections[i], L.sections[i + 1], p.boxConnector, p.shelfConnector) : nothing,
    });
  });

  // Fixed shelves — per section, captured in the opening (pins live in the walls).
  L.sections.forEach((section, si) => {
    section.shelfHeights.forEach((shelfH, i) => {
      panels.push({
        id: `shelf-${si}-${i}`,
        name: 'Shelf',
        kind: 'shelf',
        grain: 'any',
        cut: { w: section.width, h: shelfDepth, t },
        dims: [section.width, t, shelfDepth],
        position: [section.centerX, floorY + shelfH, zCarcass - SHELF_SETBACK / 2],
        edging: { ...FRONT_EDGE },
        drills: drillOn ? drillShelf(section.width, carcassDepth, t, p.shelfConnector) : nothing,
      });
    });
  });

  // Back — overlaid on the rear, full W × H.
  panels.push({
    id: 'back',
    name: 'Back',
    kind: 'back',
    grain: 'any',
    cut: { w: W, h: H, t: tb },
    dims: [W, H, tb],
    position: [0, H / 2, -(p.depth - tb) / 2],
    edging: { ...NO_EDGING },
    drills: nothing,
  });

  // Doors — one full-overlay front per section, meeting at the divider centers.
  if (p.doors) {
    const g = p.doorGap;
    const boundaries = [-W / 2, ...L.dividers.map((d) => d.centerX), W / 2];
    L.sections.forEach((_, i) => {
      const leftB = boundaries[i];
      const rightB = boundaries[i + 1];
      const hinge: 'left' | 'right' = i === 0 ? 'left' : i === L.sections.length - 1 ? 'right' : 'left';
      const doorW = rightB - leftB - 2 * g;
      const doorH = H - 2 * g;
      const centerX = (leftB + rightB) / 2;
      const hingeX = hinge === 'left' ? leftB + g : rightB - g;
      panels.push({
        id: `door-${i}`,
        name: 'Door',
        kind: 'front',
        grain: 'vertical',
        cut: { w: doorW, h: doorH, t },
        dims: [doorW, doorH, t],
        position: [centerX, H / 2, p.depth / 2 + t / 2],
        edging: { ...ALL_EDGES },
        drills: drillOn ? drillDoor(doorH, doorW, hinge, t) : nothing,
        hingeX,
      });
    });
  }

  return panels;
}
