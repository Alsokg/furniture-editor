import { useMemo } from 'react';
import { buildPanels } from '../model/buildPanels';
import { groupPanels } from '../model/grouping';
import type { Edging } from '../model/types';
import { useEditor } from '../store';

function edgingLabel(e: Edging): string {
  const active = (['front', 'back', 'left', 'right'] as const).filter((k) => e[k]);
  if (active.length === 4) return 'perimeter';
  if (active.length === 0) return '—';
  return active.join(', ');
}

export function PartsList() {
  const params = useEditor((s) => s.params);
  const rows = useMemo(() => groupPanels(buildPanels(params)), [params]);

  return (
    <div className="parts-list">
      <h2>Cutting list</h2>
      <table>
        <thead>
          <tr>
            <th>Part</th>
            <th>Qty</th>
            <th>W, mm</th>
            <th>H, mm</th>
            <th>T, mm</th>
            <th>Edging</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.name}-${r.w}x${r.h}x${r.t}-${i}`}>
              <td>{r.name}</td>
              <td>{r.qty}</td>
              <td>{Math.round(r.w)}</td>
              <td>{Math.round(r.h)}</td>
              <td>{r.t}</td>
              <td>{edgingLabel(r.edging)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
