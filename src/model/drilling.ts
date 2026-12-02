import type { Drill } from './types';
import type { Layout, SectionLayout } from './layout';
import { SHELF_SETBACK } from './layout';

export type ShelfConnector = 'minifix' | 'pins';

/**
 * Geometry-driven joinery drilling. Every hole is expressed in its panel's
 * ViyarPro flat frame (origin = lower-left, front face up):
 *   side 1=front face, 6=back face, 2=left, 3=top, 4=right, 5=bottom edge.
 * Face holes carry (x,y) on the face; edge holes carry (along-edge, thickness).
 * See .claude/skills/cabinet-connectors for the rules behind the numbers.
 *
 * Joint convention (confirmats):
 *   - side ↔ top/bottom: screw THROUGH the side face → pilot in the top/bottom END.
 *   - divider ↔ top/bottom: screw THROUGH the top/bottom face → pilot in the divider END.
 */

const JOINT_INSET = 37; // first connector from each end (32 mm system)
const JOINT_SPACING = 256; // target on-center for casework
const CONFIRMAT_THRU_D = 7;
const CONFIRMAT_END_D = 5;
const CONFIRMAT_END_DEPTH = 34;
// Minifix 15 (Häfele): Ø15 cam + Ø8 bolt — hidden, for the visible outer box.
const MINIFIX_CAM_D = 15;
const MINIFIX_CAM_DEPTH = 13.5;
const MINIFIX_CAM_AXIS = 34; // cam centre from the joint edge
const MINIFIX_BOLT_D = 8;
const MINIFIX_BOLT_DEPTH = 11; // bolt anchor into the side face
const MINIFIX_CROSS_DEPTH = 34; // cross-hole into the panel end (bolt → cam)

export type BoxConnector = 'minifix' | 'confirmat';
const SHELF_PIN_D = 5;
const SHELF_PIN_DEPTH = 12;
const SHELF_PIN_INSET = 37;
const HINGE_CUP_D = 35;
const HINGE_CUP_DEPTH = 12.5;
const HINGE_CUP_EDGE_OFFSET = 22.5;
const HINGE_END_INSET = 100;
const MIN_WALL = 3; // material left under any blind bore

function distribute(span: number, inset: number, n: number): number[] {
  if (n <= 1) return [span / 2];
  const eff = Math.min(inset, span / 2);
  const step = (span - 2 * eff) / (n - 1);
  return Array.from({ length: n }, (_, i) => eff + i * step);
}

function connectorCount(span: number, inset: number, target: number): number {
  return Math.max(2, Math.ceil((span - 2 * inset) / target) + 1);
}

/** Confirmat positions along a span (the cabinet depth for box joints). */
function jointPositions(span: number): number[] {
  return distribute(span, JOINT_INSET, connectorCount(span, JOINT_INSET, JOINT_SPACING));
}

function insetPair(span: number, inset: number): number[] {
  return [inset, span - inset];
}

function blindDepth(want: number, thickness: number): number {
  return Math.max(1, Math.min(want, thickness - MIN_WALL));
}

function hingeCount(doorHeight: number): number {
  if (doorHeight <= 900) return 2;
  if (doorHeight <= 1600) return 3;
  if (doorHeight <= 2000) return 4;
  return 5;
}

function hingePositions(doorHeight: number): number[] {
  const pts = distribute(doorHeight, HINGE_END_INSET, hingeCount(doorHeight));
  const overlaps = pts.some((v, i) => i > 0 && v - pts[i - 1] < HINGE_CUP_D);
  return overlaps ? [doorHeight / 2] : pts;
}

/** Carcass-depth positions of the 2 shelf connectors (front & back). */
function shelfAnchorDepths(carcassDepth: number): number[] {
  return [SHELF_SETBACK + SHELF_PIN_INSET, carcassDepth - SHELF_PIN_INSET];
}

/** Shelf attach holes in a bounding wall's face at height `shelfH` (wall flat-X). */
function shelfWallHoles(shelfX: number, face: 1 | 6, carcassDepth: number, t: number, shelf: ShelfConnector): Drill[] {
  if (shelf === 'minifix') {
    // Ø8 bolt anchors that the shelf's cam grabs (aligned with the shelf cross-holes).
    return shelfAnchorDepths(carcassDepth).map((y) => ({ side: face, x: shelfX, y, d: MINIFIX_BOLT_D, depth: blindDepth(MINIFIX_BOLT_DEPTH, t) }));
  }
  // Ø5 support pins for an adjustable shelf.
  return insetPair(carcassDepth, SHELF_PIN_INSET).map((y) => ({ side: face, x: shelfX, y, d: SHELF_PIN_D, depth: blindDepth(SHELF_PIN_DEPTH, t) }));
}

/** Side panel: box-joint holes into top+bottom + shelf attach holes for its section. */
export function drillSide(layout: Layout, section: SectionLayout, connector: BoxConnector, shelf: ShelfConnector): Drill[] {
  const { t, H, carcassDepth } = layout;
  const drills: Drill[] = [];
  for (const y of jointPositions(carcassDepth)) {
    for (const x of [H - t / 2, t / 2]) {
      // minifix: Ø8 bolt anchor in the (inner) side face; confirmat: Ø7 through.
      if (connector === 'minifix') {
        drills.push({ side: 1, x, y, d: MINIFIX_BOLT_D, depth: blindDepth(MINIFIX_BOLT_DEPTH, t) });
      } else {
        drills.push({ side: 1, x, y, d: CONFIRMAT_THRU_D, depth: t, through: true });
      }
    }
  }
  for (const shelfH of section.shelfHeights) {
    drills.push(...shelfWallHoles(t + shelfH, 1, carcassDepth, t, shelf));
  }
  return drills;
}

/**
 * Top or bottom panel: Ø5 pilots in the left/right ENDS (for the side joints)
 * plus Ø7 face through-holes at every divider (for the divider joints).
 */
export function drillTopBottom(layout: Layout, connector: BoxConnector): Drill[] {
  const { t, innerW, carcassDepth } = layout;
  const drills: Drill[] = [];
  for (const y of jointPositions(carcassDepth)) {
    // Left (side 2) and right (side 4) ends meet the two sides.
    if (connector === 'minifix') {
      // Ø8 cross-hole in the end + Ø15 cam on the (hidden) face, 34 mm in.
      drills.push({ side: 2, x: t / 2, y, d: MINIFIX_BOLT_D, depth: MINIFIX_CROSS_DEPTH });
      drills.push({ side: 1, x: MINIFIX_CAM_AXIS, y, d: MINIFIX_CAM_D, depth: blindDepth(MINIFIX_CAM_DEPTH, t) });
      drills.push({ side: 4, x: t / 2, y, d: MINIFIX_BOLT_D, depth: MINIFIX_CROSS_DEPTH });
      drills.push({ side: 1, x: innerW - MINIFIX_CAM_AXIS, y, d: MINIFIX_CAM_D, depth: blindDepth(MINIFIX_CAM_DEPTH, t) });
    } else {
      drills.push({ side: 2, x: t / 2, y, d: CONFIRMAT_END_D, depth: CONFIRMAT_END_DEPTH });
      drills.push({ side: 4, x: t / 2, y, d: CONFIRMAT_END_D, depth: CONFIRMAT_END_DEPTH });
    }
    // Divider joints follow the same connector: minifix → Ø8 bolt anchor in the
    // top/bottom face; confirmat → Ø7 through into the divider end.
    for (const div of layout.dividers) {
      const x = div.centerX + innerW / 2;
      if (connector === 'minifix') {
        drills.push({ side: 1, x, y, d: MINIFIX_BOLT_D, depth: blindDepth(MINIFIX_BOLT_DEPTH, t) });
      } else {
        drills.push({ side: 1, x, y, d: CONFIRMAT_THRU_D, depth: t, through: true });
      }
    }
  }
  return drills;
}

/**
 * Vertical divider: Ø5 pilots in its top+bottom ends (the top/bottom screws
 * land here) + shelf pins on each face for the two neighbouring sections.
 */
export function drillDivider(
  layout: Layout,
  left: SectionLayout,
  right: SectionLayout,
  connector: BoxConnector,
  shelf: ShelfConnector,
): Drill[] {
  const { t, interiorH, carcassDepth } = layout;
  const drills: Drill[] = [];
  for (const y of jointPositions(carcassDepth)) {
    // top end = flat X = interiorH (side 4); bottom end = flat X = 0 (side 2).
    if (connector === 'minifix') {
      drills.push({ side: 4, x: t / 2, y, d: MINIFIX_BOLT_D, depth: MINIFIX_CROSS_DEPTH }); // top cross-hole
      drills.push({ side: 1, x: interiorH - MINIFIX_CAM_AXIS, y, d: MINIFIX_CAM_D, depth: blindDepth(MINIFIX_CAM_DEPTH, t) });
      drills.push({ side: 2, x: t / 2, y, d: MINIFIX_BOLT_D, depth: MINIFIX_CROSS_DEPTH }); // bottom cross-hole
      drills.push({ side: 1, x: MINIFIX_CAM_AXIS, y, d: MINIFIX_CAM_D, depth: blindDepth(MINIFIX_CAM_DEPTH, t) });
    } else {
      drills.push({ side: 4, x: t / 2, y, d: CONFIRMAT_END_D, depth: CONFIRMAT_END_DEPTH });
      drills.push({ side: 2, x: t / 2, y, d: CONFIRMAT_END_D, depth: CONFIRMAT_END_DEPTH });
    }
  }
  // flat X = shelf height from the interior floor (divider spans y ∈ [floor, floor+interiorH])
  const addShelf = (shelfH: number, face: 1 | 6) => {
    if (shelfH >= 0 && shelfH <= interiorH) drills.push(...shelfWallHoles(shelfH, face, carcassDepth, t, shelf));
  };
  for (const h of left.shelfHeights) addShelf(h, 1); // left-section shelves on this face
  for (const h of right.shelfHeights) addShelf(h, 6); // right-section shelves on the other face
  return drills;
}

/**
 * Fixed shelf's own holes (minifix only): Ø15 cam + Ø8 cross-hole at each end,
 * aligned in depth with the wall anchors (shelf is set back SHELF_SETBACK from
 * the front, so its local depth = wall depth − SHELF_SETBACK). Adjustable
 * (pins) shelves have no holes — they rest on the wall pins.
 */
export function drillShelf(width: number, carcassDepth: number, t: number, shelf: ShelfConnector): Drill[] {
  if (shelf !== 'minifix') return [];
  const drills: Drill[] = [];
  for (const d of shelfAnchorDepths(carcassDepth)) {
    const y = d - SHELF_SETBACK; // shelf-local depth
    drills.push({ side: 2, x: t / 2, y, d: MINIFIX_BOLT_D, depth: MINIFIX_CROSS_DEPTH }); // left-end cross
    drills.push({ side: 1, x: MINIFIX_CAM_AXIS, y, d: MINIFIX_CAM_D, depth: blindDepth(MINIFIX_CAM_DEPTH, t) });
    drills.push({ side: 4, x: t / 2, y, d: MINIFIX_BOLT_D, depth: MINIFIX_CROSS_DEPTH }); // right-end cross
    drills.push({ side: 1, x: width - MINIFIX_CAM_AXIS, y, d: MINIFIX_CAM_D, depth: blindDepth(MINIFIX_CAM_DEPTH, t) });
  }
  return drills;
}

/** Door: Ø35 hinge cups on the back face, along the hinge edge. */
export function drillDoor(doorH: number, doorW: number, hinge: 'left' | 'right', thickness: number): Drill[] {
  const yCup = hinge === 'left' ? HINGE_CUP_EDGE_OFFSET : doorW - HINGE_CUP_EDGE_OFFSET;
  return hingePositions(doorH).map((x) => ({
    side: 6 as const,
    x,
    y: yCup,
    d: HINGE_CUP_D,
    depth: blindDepth(HINGE_CUP_DEPTH, thickness),
  }));
}
