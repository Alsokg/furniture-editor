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

export interface ConnectorRule extends RuleBase {
  kind: 'connector';
  holes: HoleSpec[];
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
  );

export type HoleClass = 'face_blind' | 'face_through' | 'end';

export interface PanelSpec {
  id: string;
  role: string;
  name: string;
  w: Expr;
  h: Expr;
  t: Expr;
  grain: 'vertical' | 'any';
  edging: ('front' | 'back' | 'left' | 'right')[];
}

export interface JointSpec {
  /** Panel id of the passed-through panel. */
  a: string;
  /** Panel id of the captured panel. */
  b: string;
  length: Expr;
  /** Which end of panel b the joint is at (for a door: its hinge edge). */
  b_end: 'left' | 'right';
  /** Which input face's conditions decide the connector (for select joints). */
  outer_face?: string;
}

export interface ConstructionRule extends RuleBase {
  kind: 'construction';
  /** Numeric inputs the expressions may use. */
  inputs: string[];
  panels: PanelSpec[];
  joints: JointSpec[];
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
