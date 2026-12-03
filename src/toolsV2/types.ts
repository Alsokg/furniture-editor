/**
 * toolsV2 — deterministic joinery tools driven by rule files (`rules/`).
 * One rule file = one rule. See rules/README.md for the format.
 */

export type RuleKind = 'joint' | 'connector' | 'placement' | 'select' | 'constraint' | 'construction';

/** A number, or a simple arithmetic expression over named inputs (`t_b / 2`, `width - 2 * t`). */
export type Expr = number | string;

/** Where a hole is, in joint-local terms. See rules/README.md. */
export type HoleSite = 'a.inner_face' | 'b.end' | 'b.inner_face';

export interface Example {
  name?: string;
  in: Record<string, unknown>;
  out?: unknown;
  error?: string;
}

interface RuleBase {
  id: string;
  kind: RuleKind;
  title: string;
  examples: Example[];
  /** Markdown body — the human explanation. */
  body: string;
  /** Source file path (for messages). */
  file: string;
}

export interface JointRule extends RuleBase {
  kind: 'joint';
  /** Passed-through panel role (its inner face gets the face holes). */
  a: string;
  /** Captured panel role (its end butts against a's inner face). */
  b: string;
  /** Allowed connector names (`minifix` → rule `connector.minifix`). */
  connectors: string[];
  /** Select rule; optional only when the joint allows a single connector. */
  select?: string;
  placement: string;
  constraints: string[];
}

export interface HoleSpec {
  name: string;
  at: HoleSite;
  v: Expr;
  d: Expr;
  depth: Expr;
  through: boolean;
  u_offset: Expr;
}

/** A purchased item one connection point of a connector uses. */
export interface HardwareSpec {
  /** What it is — for ViyarPro items, the catalog title. */
  name: string;
  /** ViyarPro / viyar.ua catalog code (product_code). Absent until a product is chosen. */
  code?: string;
  /** How many per connection point. */
  per_point: number;
}

export interface ConnectorRule extends RuleBase {
  kind: 'connector';
  holes: HoleSpec[];
  /** Items to buy, per connection point. Empty when the connector needs none. */
  hardware: HardwareSpec[];
}

export interface PlacementRule extends RuleBase {
  kind: 'placement';
  /** First and last point, from each end. */
  inset: number;
  /** Minimum distance between neighbouring points. */
  min_spacing: number;
  /** Count by spacing: enough points to stay ≤ max_step apart, at least min_count. */
  max_step?: number;
  min_count?: number;
  /** Count by length table: first entry whose `up_to` ≥ length (or has no `up_to`). */
  counts?: { up_to?: number; count: number }[];
}

export interface SelectStep {
  when: Record<string, boolean>;
  use?: string;
  error?: string;
  message?: string;
  note?: string;
}

export interface SelectRule extends RuleBase {
  kind: 'select';
  inputs: string[];
  computed: string[];
  steps: SelectStep[];
}

export type ConstraintRule = RuleBase &
  (
    | { kind: 'constraint'; check: 'allowed_diameters'; allowed: Record<HoleClass, number[]> }
    | { kind: 'constraint'; check: 'min_wall'; min_wall: number }
    /** Pairwise, checked by `build` across all holes of a face: edge-to-edge gap ≥ min_spacing. */
    | { kind: 'constraint'; check: 'min_spacing'; min_spacing: number; exempt_d: number[] }
  );

export type HoleClass = 'face_blind' | 'face_through' | 'end';

export type Grain = 'vertical' | 'horizontal' | 'any';

export type Face = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

export interface PanelSpec {
  id: string;
  role: string;
  name: string;
  w: Expr;
  h: Expr;
  t: Expr;
  /**
   * Texture direction: `vertical` = along `h` (sides, doors), `horizontal` = along
   * `w` (a plinth board), `any` = free, the panel may be turned to save board.
   */
  grain: Grain;
  edging: ('front' | 'back' | 'left' | 'right')[];
  /** Where the panel sits in the assembly — for drawings only, never for drilling. */
  place?: PanelPlace<Expr>;
  /** Optional panel: built only when this evaluates > 0 (e.g. `plinth`); its joints are skipped otherwise. */
  when?: Expr;
  /**
   * Which way the panel's side 1 (its inner face, where flat.ts puts face holes)
   * faces in the assembly: +x right, -x left, +y up, -y down, +z back, -z front.
   * With `place`, build uses it to keep every panel's flat frame a normal
   * drawing of side 1 (see orientPanel in construction.ts).
   */
  face1?: Face;
}

/**
 * A panel's position in the assembly: its corner nearest (left, floor, front),
 * x from the carcass's left outer face, y up from the floor, z back from the
 * carcass front edge (a door in front has z = −t). `plane` says how the cut
 * sizes lie: `side` = w along z, h along y (sides, dividers); `flat` = w along x,
 * h along z (top, bottom, shelves); `front` = w along x, h along y (back, doors).
 */
export interface PanelPlace<N> {
  x: N;
  y: N;
  z: N;
  plane: 'side' | 'flat' | 'front';
}

export interface JointSpec {
  /** Panel id of the passed-through panel. */
  a: string;
  /** Panel id of the captured panel. */
  b: string;
  length: Expr;
  /** Which end of panel b the joint is at (for a door: its hinge edge). Not needed by every joint. */
  b_end?: 'left' | 'right';
  /** Which input face's conditions decide the connector (for select joints). */
  outer_face?: string;
  /** Where on panel a the joint sits, for joints away from a's ends (divider, shelf). See flat.ts. */
  at?: Expr;
  /** Which face of panel a gets the face holes: its inner face (side 1, default) or outer face (side 6). */
  a_face?: 'inner' | 'outer';
}

/**
 * Hardware on a single panel, not a joint between two (e.g. leg sleeves in a
 * panel's lower edge): a connector whose holes are all `b.end`, placed at each
 * `at` position along one edge of the panel's ViyarPro flat frame.
 */
export interface FittingSpec {
  panel: string;
  /** Connector name (`leg` → rule `connector.leg`). */
  connector: string;
  /** Flat-frame edge: 2 = left (x = 0), 4 = right, 5 = bottom (y = 0), 3 = top. */
  side: 2 | 3 | 4 | 5;
  /** Positions along that edge, mm. */
  at: Expr[];
  /** Optional: placed only when this evaluates > 0 (e.g. `plinth` — legs only on a plinth). */
  when?: Expr;
}

export interface ConstructionRule extends RuleBase {
  kind: 'construction';
  /** Numeric inputs the expressions may use. */
  inputs: string[];
  panels: PanelSpec[];
  joints: JointSpec[];
  fittings: FittingSpec[];
}

export type Rule = JointRule | ConnectorRule | PlacementRule | SelectRule | ConstraintRule | ConstructionRule;

export interface RuleSet {
  byId: Map<string, Rule>;
  list: Rule[];
}

/** A connector hole with its expressions evaluated. */
export interface ResolvedHole {
  name: string;
  at: HoleSite;
  v: number;
  d: number;
  depth: number;
  through: boolean;
  u_offset: number;
}

/** One hole of a joint, placed at a connection point. */
export interface JointHole extends ResolvedHole {
  /** Index of the connection point (0 = nearest the reference edge). */
  point: number;
  /** Distance along the joint from its reference edge. */
  u: number;
  /** Role of the panel the hole is in. */
  panel: string;
}

/** ViyarPro drilling side: 1 = front face, 6 = back face, 2/3/4/5 = left/top/right/bottom edge. */
export type DrillSide = 1 | 2 | 3 | 4 | 5 | 6;

/** One hole in a panel's ViyarPro flat frame (origin lower-left, face 1 up). */
export interface Drill {
  side: DrillSide;
  x: number;
  y: number;
  d: number;
  depth: number;
  /** Through-hole (full thickness); face holes only. */
  through?: boolean;
}

/** Which edges of a panel get edge banding, named as installed (viewer in front). */
export interface Edging {
  front: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
}
