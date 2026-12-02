/** A vertical section of the cabinet, left→right. Dividers = sections − 1. */
export interface SectionSpec {
  /** Relative width weight; the interior is split between sections by weight. */
  width: number;
  /** Fixed shelf heights, mm from the interior floor (top of the bottom panel). */
  shelfHeights: number[];
  /** Hanging rail in this section (hardware — drawn, not a cut panel). */
  rail: boolean;
}

/** All dimensions in millimeters. */
export interface CabinetParams {
  /** Outer carcass width. */
  width: number;
  /** Outer carcass height. */
  height: number;
  /** Outer carcass depth, including the overlaid back panel. */
  depth: number;
  panelThickness: number;
  backThickness: number;
  /** Ordered left→right; length ≥ 1. Vertical dividers = length − 1. */
  sections: SectionSpec[];
  /** One full-overlay door per section, each hinged on the section's outer edge. */
  doors: boolean;
  /** Gap per door edge, mm. */
  doorGap: number;
  /**
   * Carcass connector for ALL box + divider joints: 'minifix' (Ø15 cam + Ø8
   * bolt — hidden, tightened from inside, so the box can be assembled in a tight
   * niche with no side access) or 'confirmat' (Ø7 through, visible head, needs
   * outer-face access). Shelf pins and hinge cups are unaffected.
   */
  boxConnector: 'minifix' | 'confirmat';
  /**
   * How shelves attach: 'minifix' (fixed shelves — Ø15 cam + Ø8 bolt at each
   * end, tightened from the front; rigid, good for in-place/niche assembly) or
   * 'pins' (adjustable shelves resting on Ø5 shelf-support pins).
   */
  shelfConnector: 'minifix' | 'pins';
  /**
   * ViyarPro catalog article for the board material (e.g. "202847"). Must be a
   * real code or the importer drops the details and mis-files the project.
   */
  materialArticle: string;
  /** ViyarPro catalog article for the 3 mm back material (ДВП/ХДФ). */
  backMaterialArticle: string;
  /** Emit generated joinery drilling (confirmats, shelf pins, hinge cups). */
  drilling: boolean;
}

/**
 * Which edges of a panel receive edge banding, named as installed
 * (viewer standing in front of the cabinet).
 */
export interface Edging {
  front: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
}

export type PanelKind = 'carcass' | 'divider' | 'back' | 'shelf' | 'front';

/** ViyarPro drilling side: 1=front face, 6=back face, 2/3/4/5 = L/T/R/B edge. */
export type DrillSide = 1 | 2 | 3 | 4 | 5 | 6;

/** A single hole in a panel's ViyarPro flat frame (lower-left origin, front up). */
export interface Drill {
  side: DrillSide;
  x: number;
  y: number;
  d: number;
  depth: number;
  /** Through-hole (full thickness); face holes only. */
  through?: boolean;
}

export interface Panel {
  id: string;
  /** Ukrainian part name — feeds the cutting list / exports. */
  name: string;
  kind: PanelKind;
  /** Grain: 'vertical' panels (sides, fronts) must not rotate during cutting. */
  grain: 'vertical' | 'any';
  /** Cut size of the board. */
  cut: { w: number; h: number; t: number };
  /** Scene box size (x, y, z), mm. Closed state; the viewport animates doors. */
  dims: [number, number, number];
  /** Scene box center, mm. */
  position: [number, number, number];
  edging: Edging;
  /** Generated joinery holes for this panel, in its flat frame. */
  drills: Drill[];
  /** For `front` panels: world-X of the hinge pivot (for the viewport). */
  hingeX?: number;
}

export interface Exporter {
  id: string;
  label: string;
  ext: string;
  mime: string;
  serialize(panels: Panel[], params: CabinetParams): string;
}
