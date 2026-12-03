import { ToolError } from './errors.ts';
import type { Drill, JointHole, JointRule } from './types.ts';

/**
 * Maps joint-local holes onto each panel's ViyarPro flat frame (origin =
 * lower-left, face 1 up; side 1/6 = faces, 2/3/4/5 = L/T/R/B edges).
 *
 * This is the one place that knows panel frames. Conventions:
 *   - a carcass panel's inner face is written as side 1; side-6 holes use the
 *     same x/y as side 1, seen through the board (both confirmed by a test
 *     import into ViyarPro, 2026-12-03 — see docs/viyarpro-project-format.md);
 *   - a divider's side 1 is its left face (toward the left section), side 6 its right face;
 *   - a door's inner (back) face is side 6;
 *   - vertical panels (side, divider): x runs up the height from the lower end, y back from the front edge;
 *   - top / bottom: x runs left → right from the left end, y back from the front edge;
 *   - end holes carry x = position across the thickness, y = along the joint.
 *
 * These frames are canonical per panel kind; for opposite-handed panels they are
 * the mirror image of a drawing of side 1, and build (orientPanel in
 * construction.ts) measures those panels' x from the other end using `face1`.
 */
export interface FlatInput {
  /** Which end of panel b the joint is at (for a door: its hinge edge). */
  b_end?: 'left' | 'right';
  /** Flat width of panel b (along X for top/bottom, across for a door), mm. */
  b_width?: number;
  /** Height of panel b — needed for a divider's holes near its upper end. */
  b_height?: number;
  /** Height of panel a (the side) — needed when the joint is at its top end. */
  a_height?: number;
  /**
   * Where the joint sits on panel a, along a's flat x, for joints away from a's ends:
   *   - top/bottom ↔ divider: x of the divider's left face (side 1) on the top/bottom;
   *   - side/divider ↔ shelf: height of the shelf's lower face above a's lower end;
   *   - side ↔ bottom on a plinth: height of the bottom's lower face above the side's lower end;
   *   - side ↔ plinth: y of the plinth's back face, back from the side's front edge;
   *   - side ↔ door: height of the door's lower edge above the side's lower end.
   */
  a_at?: number;
  /** Which face of panel a gets the face holes: inner (side 1, default) or outer (side 6). */
  a_face?: 'inner' | 'outer';
}

type Mapper = (h: JointHole, f: FlatInput) => Drill;

/**
 * Side (panel a) holes, `fromTop` = joint at the side's upper end. A bottom
 * raised off the side's lower end (on a plinth) gives its height as `a_at`.
 */
function sideFace(fromTop: boolean): Mapper {
  return (h, f) => {
    if (h.at !== 'a.inner_face') throw unmapped(h);
    const x = fromTop ? need(f, 'a_height', "the side height, for holes at the side's top end") - h.v : (f.a_at ?? 0) + h.v;
    return drill(1, x, h.u, h);
  };
}

/**
 * Side (panel a) with a plinth board between the sides at the front: the joint
 * runs up the side from the floor (x = u); `a_at` is the y on the side of the
 * plinth's back (inner) face, so the holes sit `v` in front of it.
 */
const plinthSide: Mapper = (h, f) => {
  if (h.at !== 'a.inner_face') throw unmapped(h);
  return drill(1, h.u, need(f, 'a_at', "the y of the plinth's back face on the side") - h.v, h);
};

/** Side with the back plinth board: its inner face is its front face, at y = `a_at`; holes sit `v` behind it. */
const plinthBackSide: Mapper = (h, f) => {
  if (h.at !== 'a.inner_face') throw unmapped(h);
  return drill(1, h.u, need(f, 'a_at', "the y of the back plinth board's front face on the side") + h.v, h);
};

/** Top/bottom (panel b): end holes on edge 2/4, face holes on side 1 near that end. */
const capturedCarcass: Mapper = (h, f) => {
  const end = needEnd(f);
  const width = need(f, 'b_width', 'the width of panel b');
  if (h.at === 'b.end') return drill(end === 'left' ? 2 : 4, h.v, h.u, h);
  if (h.at === 'b.inner_face') return drill(1, end === 'left' ? h.v : width - h.v, h.u, h);
  throw unmapped(h);
};

/** Top/bottom (panel a) with a divider standing on it: holes `v` to the right of the divider's left face. */
const underDivider: Mapper = (h, f) => {
  if (h.at !== 'a.inner_face') throw unmapped(h);
  return drill(1, need(f, 'a_at', "the x of the divider's left face on panel a") + h.v, h.u, h);
};

/** Divider (panel b): its lower end (edge 2) stands on the bottom, its upper end (edge 4) meets the top. */
function dividerEnd(upper: boolean): Mapper {
  return (h, f) => {
    if (h.at === 'b.end') return drill(upper ? 4 : 2, h.v, h.u, h);
    if (h.at === 'b.inner_face') {
      return drill(1, upper ? need(f, 'b_height', 'the divider height, for holes near its upper end') - h.v : h.v, h.u, h);
    }
    throw unmapped(h);
  };
}

/** Wall (side or divider) carrying a shelf: holes `v` below the shelf's lower face. */
const shelfWall: Mapper = (h, f) => {
  if (h.at !== 'a.inner_face') throw unmapped(h);
  return drill(f.a_face === 'outer' ? 6 : 1, need(f, 'a_at', "the height of the shelf's lower face on panel a") - h.v, h.u, h);
};

/** Side (panel a) carrying a door: hinge-plate holes at the door's lower edge (`a_at`) + u, `v` back from the front edge. */
const doorSide: Mapper = (h, f) => {
  if (h.at !== 'a.inner_face') throw unmapped(h);
  return drill(1, need(f, 'a_at', "the height of the door's lower edge on the side") + h.u, h.v, h);
};

/** Door (panel b): cups in the back face (side 6), x along the height, y from the hinge edge. */
const door: Mapper = (h, f) => {
  if (h.at !== 'b.inner_face') throw unmapped(h);
  const end = needEnd(f);
  return drill(6, h.u, end === 'left' ? h.v : need(f, 'b_width', 'the door width') - h.v, h);
};

/** Panel with no holes of its own in this joint (e.g. a shelf resting on pins). */
const none: Mapper = (h) => {
  throw unmapped(h);
};

const MAPS: Record<string, { a: Mapper; b: Mapper }> = {
  'joint.side-bottom': { a: sideFace(false), b: capturedCarcass },
  'joint.side-top': { a: sideFace(true), b: capturedCarcass },
  'joint.side-door': { a: doorSide, b: door },
  'joint.bottom-divider': { a: underDivider, b: dividerEnd(false) },
  'joint.top-divider': { a: underDivider, b: dividerEnd(true) },
  'joint.side-shelf': { a: shelfWall, b: none },
  'joint.side-plinth': { a: plinthSide, b: capturedCarcass },
  'joint.side-plinth-back': { a: plinthBackSide, b: capturedCarcass },
  'joint.divider-shelf': { a: shelfWall, b: none },
};

export function flatHoles(joint: JointRule, holes: JointHole[], raw: unknown): Record<string, Drill[]> {
  // A hole-less connector (e.g. screws driven straight in) has nothing to map.
  if (!holes.length) return { [joint.a]: [], [joint.b]: [] };
  const map = MAPS[joint.id];
  if (!map) throw new ToolError('no-flat-mapping', `Flat-frame mapping is not defined for ${joint.id} yet.`, { joint: joint.id });
  const f = checkFlat(raw);
  const out: Record<string, Drill[]> = { [joint.a]: [], [joint.b]: [] };
  for (const h of holes) {
    const isA = h.at.startsWith('a.');
    out[isA ? joint.a : joint.b].push((isA ? map.a : map.b)(h, f));
  }
  return out;
}

function drill(side: Drill['side'], x: number, y: number, h: JointHole): Drill {
  return { side, x: Math.round(x * 1000) / 1000, y, d: h.d, depth: h.depth, ...(h.through ? { through: true } : {}) };
}

type NumField = 'b_width' | 'b_height' | 'a_height' | 'a_at';

function need(f: FlatInput, field: NumField, what: string): number {
  const v = f[field];
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new ToolError('missing-input', `flat.${field} (${what}) is required for this joint.`, { missing: [`flat.${field}`] });
  }
  return v;
}

function needEnd(f: FlatInput): 'left' | 'right' {
  if (f.b_end !== 'left' && f.b_end !== 'right') {
    throw new ToolError('missing-input', 'flat.b_end must be "left" or "right".', { missing: ['flat.b_end'] });
  }
  return f.b_end;
}

function unmapped(h: JointHole): ToolError {
  return new ToolError('no-flat-mapping', `No flat-frame mapping for a hole at "${h.at}" in this joint.`, { hole: h.name, at: h.at });
}

function checkFlat(raw: unknown): FlatInput {
  if (typeof raw !== 'object' || raw === null) throw new ToolError('missing-input', '"flat" must be an object.', { missing: ['flat'] });
  const f = raw as Record<string, unknown>;
  if (f.b_end !== undefined && f.b_end !== 'left' && f.b_end !== 'right') {
    throw new ToolError('bad-input', 'flat.b_end must be "left" or "right".', { field: 'flat.b_end' });
  }
  if (f.a_face !== undefined && f.a_face !== 'inner' && f.a_face !== 'outer') {
    throw new ToolError('bad-input', 'flat.a_face must be "inner" or "outer".', { field: 'flat.a_face' });
  }
  for (const key of ['b_width', 'b_height', 'a_height'] as const) {
    if (f[key] !== undefined && !(typeof f[key] === 'number' && f[key] > 0)) {
      throw new ToolError('bad-input', `flat.${key} must be a positive number.`, { field: `flat.${key}` });
    }
  }
  if (f.a_at !== undefined && !(typeof f.a_at === 'number' && Number.isFinite(f.a_at) && f.a_at >= 0)) {
    throw new ToolError('bad-input', 'flat.a_at must be a number ≥ 0.', { field: 'flat.a_at' });
  }
  return f as FlatInput;
}
