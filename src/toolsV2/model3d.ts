import type { BuiltPanel, BuildResult } from './construction.ts';

/**
 * The 3D scene of a build result, for the HTML viewer (view3d.js). Pure
 * geometry from each panel's `place` — no rendering here, so it is testable.
 *
 * Frame (mm), same as `place`: x right from the carcass's left outer face, y up
 * from the floor, z back from the carcass front edge (doors have z < 0).
 */
export interface Box3 {
  id: string;
  role: string;
  /** Corner nearest (left, floor, front). */
  min: [number, number, number];
  size: [number, number, number];
  /** Doors only: the edge they swing on, from their hinge joint. */
  hinge?: 'left' | 'right';
}

export interface Scene3 {
  boxes: Box3[];
  /** Fittings (e.g. legs), drawn as small blocks sticking out of the panel edge. */
  markers: (Box3 & { connector: string })[];
  /** Panels without a `place` — not drawn. */
  unplaced: string[];
}

/** Marker block for a fitting: square cross-section × length out of the edge (mm). */
const MARKER = { width: 16, length: 22 };

/** A panel's box in the assembly. */
export function panelBox(p: BuiltPanel): Box3 {
  const { x, y, z, plane } = p.place!;
  const { w, h, t } = p.cut;
  const size: [number, number, number] = plane === 'side' ? [t, h, w] : plane === 'flat' ? [w, t, h] : [w, h, t];
  return { id: p.id, role: p.role, min: [x, y, z], size };
}

export function scene3d(result: BuildResult): Scene3 {
  const placed = result.panels.filter((p) => p.place);
  const byId = new Map(placed.map((p) => [p.id, p]));
  const boxes = placed.map((p) => {
    const box = panelBox(p);
    if (p.role === 'door') {
      // The door's hinge joint names the side it hangs on; hinge on the edge nearest that side.
      const j = result.joints.find((jt) => jt.b === p.id && byId.has(jt.a));
      if (j) {
        const side = panelBox(byId.get(j.a)!);
        const sideMid = side.min[0] + side.size[0] / 2;
        const doorMid = box.min[0] + box.size[0] / 2;
        box.hinge = sideMid < doorMid ? 'left' : 'right';
      }
    }
    return box;
  });

  const markers: Scene3['markers'] = [];
  for (const f of result.fittings ?? []) {
    const p = byId.get(f.panel);
    if (!p) continue;
    for (const u of f.points) markers.push({ ...fittingMarker(p, f.side, u), connector: f.connector });
  }
  return { boxes, markers, unplaced: result.panels.filter((p) => !p.place).map((p) => p.id) };
}

/**
 * Where a fitting at position `u` along flat edge `side` sits in 3D, and which
 * way the edge faces. Flat frame (flat.ts): x along a vertical-grain panel's
 * height, otherwise its width; edge 2 = x 0, 4 = x max, 5 = y 0, 3 = y max.
 */
function fittingMarker(p: BuiltPanel, side: 2 | 3 | 4 | 5, u: number): Box3 {
  const vertical = p.grain === 'vertical';
  const X = vertical ? p.cut.h : p.cut.w;
  const Y = vertical ? p.cut.w : p.cut.h;
  // Point on the edge and outward direction, in flat coordinates.
  const [xf, yf, dxf, dyf] = side === 2 ? [0, u, -1, 0] : side === 4 ? [X, u, 1, 0] : side === 5 ? [u, 0, 0, -1] : [u, Y, 0, 1];
  // Flat → panel local (along w, along h).
  const toLocal = (a: number, b: number): [number, number] => (vertical ? [b, a] : [a, b]);
  const [lw, lh] = toLocal(xf, yf);
  const [dw, dh] = toLocal(dxf, dyf);
  // Local → assembly axes.
  const { x, y, z, plane } = p.place!;
  const t = p.cut.t;
  const pos: [number, number, number] =
    plane === 'side' ? [x + t / 2, y + lh, z + lw] : plane === 'flat' ? [x + lw, y + t / 2, z + lh] : [x + lw, y + lh, z + t / 2];
  const dir: [number, number, number] = plane === 'side' ? [0, dh, dw] : plane === 'flat' ? [dw, 0, dh] : [dw, dh, 0];
  // Block: MARKER.length along `dir`, MARKER.width across, starting at the edge.
  const min: [number, number, number] = [0, 0, 0];
  const size: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    if (dir[i] !== 0) {
      size[i] = MARKER.length;
      min[i] = dir[i] > 0 ? pos[i] : pos[i] - MARKER.length;
    } else {
      size[i] = MARKER.width;
      min[i] = pos[i] - MARKER.width / 2;
    }
  }
  return { id: `${p.id}@${u}`, role: 'fitting', min, size };
}
