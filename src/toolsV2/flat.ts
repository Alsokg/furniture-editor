import { ToolError } from './errors.ts';
import type { Drill, JointHole, JointRule } from './types.ts';

/**
 * Maps joint-local holes onto each panel's ViyarPro flat frame (origin =
 * lower-left, face 1 up; side 1/6 = faces, 2/3/4/5 = L/T/R/B edges).
 *
 * This is the one place that knows panel frames. Conventions:
 *   - a carcass panel's inner face is written as side 1 (UNVERIFIED against a
 *     real ViyarPro import — see drill-skill/skill.md "unverified face conventions");
 *   - a door's inner (back) face is side 6;
 *   - end holes carry x = position across the thickness, y = along the joint.
 */
export interface FlatInput {
  /** Which end of panel b the joint is at (for a door: its hinge edge). */
  b_end: 'left' | 'right';
  /** Flat width of panel b (along X for top/bottom, across for a door), mm. */
  b_width: number;
  /** Height of panel a (the side) — needed when the joint is at its top end. */
  a_height?: number;
}

type Mapper = (h: JointHole, f: FlatInput) => Drill;

/** Side (panel a) holes, `fromTop` = joint at the side's upper end. */
function sideFace(fromTop: boolean): Mapper {
  return (h, f) => {
    if (h.at !== 'a.inner_face') throw unmapped(h);
    const x = fromTop ? requireHeight(f) - h.v : h.v;
    return drill(1, x, h.u, h);
  };
}

/** Top/bottom (panel b): end holes on edge 2/4, face holes on side 1 near that end. */
const capturedCarcass: Mapper = (h, f) => {
  if (h.at === 'b.end') return drill(f.b_end === 'left' ? 2 : 4, h.v, h.u, h);
  if (h.at === 'b.inner_face') return drill(1, f.b_end === 'left' ? h.v : f.b_width - h.v, h.u, h);
  throw unmapped(h);
};

/** Door (panel b): cups in the back face (side 6), x along the height, y from the hinge edge. */
const door: Mapper = (h, f) => {
  if (h.at !== 'b.inner_face') throw unmapped(h);
  return drill(6, h.u, f.b_end === 'left' ? h.v : f.b_width - h.v, h);
};

const MAPS: Record<string, { a: Mapper; b: Mapper }> = {
  'joint.side-bottom': { a: sideFace(false), b: capturedCarcass },
  'joint.side-top': { a: sideFace(true), b: capturedCarcass },
  'joint.side-door': { a: sideFace(false), b: door },
};

export function flatHoles(joint: JointRule, holes: JointHole[], raw: unknown): Record<string, Drill[]> {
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
  return { side, x, y, d: h.d, depth: h.depth, ...(h.through ? { through: true } : {}) };
}

function requireHeight(f: FlatInput): number {
  if (typeof f.a_height !== 'number' || !(f.a_height > 0)) {
    throw new ToolError('missing-input', 'flat.a_height (the side height) is required for holes at the side\'s top end.', {
      missing: ['flat.a_height'],
    });
  }
  return f.a_height;
}

function unmapped(h: JointHole): ToolError {
  return new ToolError('no-flat-mapping', `No flat-frame mapping for a hole at "${h.at}" in this joint.`, { hole: h.name, at: h.at });
}

function checkFlat(raw: unknown): FlatInput {
  const f = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<FlatInput>;
  if (f.b_end !== 'left' && f.b_end !== 'right') {
    throw new ToolError('missing-input', 'flat.b_end must be "left" or "right".', { missing: ['flat.b_end'] });
  }
  if (typeof f.b_width !== 'number' || !(f.b_width > 0)) {
    throw new ToolError('missing-input', 'flat.b_width must be a positive number (the width of panel b).', { missing: ['flat.b_width'] });
  }
  return { b_end: f.b_end, b_width: f.b_width, ...(f.a_height !== undefined ? { a_height: f.a_height } : {}) };
}
