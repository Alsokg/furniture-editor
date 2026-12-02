import { Canvas } from '@react-three/fiber';
import { ContactShadows, Edges, Grid, OrbitControls } from '@react-three/drei';
import { useMemo } from 'react';
import { buildPanels } from '../model/buildPanels';
import type { Drill, Panel, PanelKind } from '../model/types';
import { useEditor } from '../store';
import { HOLE_COLORS } from './holeColors';

const FILL: Record<PanelKind, string> = {
  carcass: '#e6dbc4',
  divider: '#e6dbc4',
  shelf: '#e6dbc4',
  back: '#cdbd9c',
  front: '#d3dde3',
};

const EDGE: Record<PanelKind, string> = {
  carcass: '#b3a684',
  divider: '#b3a684',
  shelf: '#b3a684',
  back: '#a1926e',
  front: '#9fb0ba',
};

/**
 * Resolves a panel's ViyarPro flat frame to scene axes: u = widthFull,
 * v = heightFull, n = thickness/face-normal. Derived from the panel itself so
 * it matches whatever buildPanels produced.
 */
function frame(panel: Panel): { u: number; v: number; n: number } {
  const { dims, cut, grain } = panel;
  const n = dims.findIndex((d) => Math.abs(d - cut.t) < 0.5);
  const others = [0, 1, 2].filter((i) => i !== n);
  const uLen = grain === 'vertical' ? cut.h : cut.w;
  const u = others.find((i) => Math.abs(dims[i] - uLen) < 0.5) ?? others[0];
  const v = others.find((i) => i !== u) ?? others[1];
  return { u, v, n };
}

/** Position (offset from panel center) + hole axis for one drill. */
function drillOffset(panel: Panel, hole: Drill): { off: [number, number, number]; axis: number } {
  const { u, v, n } = frame(panel);
  const lenU = panel.dims[u];
  const lenV = panel.dims[v];
  const t = panel.dims[n];
  const off: [number, number, number] = [0, 0, 0];
  let axis: number;
  if (hole.side === 1 || hole.side === 6) {
    off[u] = hole.x - lenU / 2;
    off[v] = hole.y - lenV / 2;
    off[n] = (hole.side === 1 ? 1 : -1) * (t / 2);
    axis = n;
  } else if (hole.side === 2 || hole.side === 4) {
    off[u] = (hole.side === 2 ? -1 : 1) * (lenU / 2);
    off[v] = hole.y - lenV / 2;
    off[n] = hole.x - t / 2;
    axis = u;
  } else {
    off[u] = hole.x - lenU / 2;
    off[v] = (hole.side === 5 ? -1 : 1) * (lenV / 2);
    off[n] = hole.y - t / 2;
    axis = v;
  }
  return { off, axis };
}

const AXIS_ROT: [number, number, number][] = [
  [0, 0, Math.PI / 2], // along X
  [0, 0, 0], // along Y
  [Math.PI / 2, 0, 0], // along Z
];

function holeColor(hole: Drill): string {
  if (hole.d >= 30) return HOLE_COLORS.hinge; // Ø35 cup
  if (hole.d === 15) return HOLE_COLORS.cam; // minifix cam
  if (hole.d === 8) return HOLE_COLORS.minifix; // minifix bolt / cross-hole
  if (hole.through) return HOLE_COLORS.confirmat; // Ø7 through
  if (hole.side >= 2 && hole.side <= 5) return HOLE_COLORS.pilot; // Ø5 end pilot
  if (hole.side === 1 || hole.side === 6) return HOLE_COLORS.shelfPin; // Ø5 face pin
  return HOLE_COLORS.other;
}

/**
 * Colour-coded bores rendered ON TOP (depthTest off) so occluded holes — shelf
 * pins, back-side bores, holes behind the doors — stay visible through panels.
 */
function DrillMarks({ panel }: { panel: Panel }) {
  return (
    <>
      {panel.drills.map((hole, i) => {
        const { off, axis } = drillOffset(panel, hole);
        const pos: [number, number, number] = [...off];
        let h: number;
        if (hole.through) {
          h = panel.dims[axis] + 6;
          pos[axis] = 0;
        } else {
          h = Math.min(Math.max(hole.depth, 9), 22);
        }
        const c = holeColor(hole);
        return (
          <mesh key={i} position={pos} rotation={AXIS_ROT[axis]} renderOrder={10}>
            <cylinderGeometry args={[hole.d / 2, hole.d / 2, h, 20]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.4} roughness={0.6} depthTest={false} depthWrite={false} />
          </mesh>
        );
      })}
    </>
  );
}

/** Panel box + its drills, centered at the origin (place via a parent group). */
function PanelBody({ panel }: { panel: Panel }) {
  return (
    <>
      <mesh>
        <boxGeometry args={panel.dims} />
        <meshStandardMaterial color={FILL[panel.kind]} roughness={0.75} metalness={0.05} />
        <Edges color={EDGE[panel.kind]} />
      </mesh>
      <DrillMarks panel={panel} />
    </>
  );
}

/** Hinged door: pivot group sits on the door's hinge edge at the front plane. */
function Door({ panel, depth, openAngle }: { panel: Panel; depth: number; openAngle: number }) {
  const centerX = panel.position[0];
  const hingeX = panel.hingeX ?? centerX;
  const sign = hingeX <= centerX ? -1 : 1;
  return (
    <group position={[hingeX, panel.position[1], depth / 2]} rotation={[0, (sign * openAngle * Math.PI) / 180, 0]}>
      <group position={[centerX - hingeX, 0, panel.dims[2] / 2]}>
        <PanelBody panel={panel} />
      </group>
    </group>
  );
}

export function Viewport() {
  const params = useEditor((s) => s.params);
  const openAngle = useEditor((s) => s.openAngle);
  const showDoors = useEditor((s) => s.showDoors);
  const panels = useMemo(() => buildPanels(params), [params]);
  const maxDim = Math.max(params.width, params.height, params.depth);

  return (
    <Canvas camera={{ position: [maxDim * 1.4, maxDim * 0.9, maxDim * 1.8], fov: 40, near: 10, far: 40000 }}>
      <color attach="background" args={['#f2efe9']} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[1500, 3000, 2000]} intensity={1.6} />
      <directionalLight position={[-2000, 1200, -1000]} intensity={0.5} />

      {panels.map((p) => {
        if (p.kind === 'front') {
          return showDoors ? <Door key={p.id} panel={p} depth={params.depth} openAngle={openAngle} /> : null;
        }
        return (
          <group key={p.id} position={p.position}>
            <PanelBody panel={p} />
          </group>
        );
      })}

      <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={maxDim * 4} blur={2.5} far={1000} resolution={1024} color="#3a3226" />
      <Grid
        position={[0, -0.5, 0]}
        infiniteGrid
        cellSize={100}
        cellThickness={0.6}
        cellColor="#d5cfc2"
        sectionSize={500}
        sectionThickness={1.1}
        sectionColor="#bcb3a0"
        fadeDistance={maxDim * 12}
      />
      <OrbitControls makeDefault target={[0, params.height / 2, 0]} maxPolarAngle={Math.PI / 2 - 0.02} />
    </Canvas>
  );
}
