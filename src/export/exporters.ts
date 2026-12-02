import type { CabinetParams, Exporter, Panel } from '../model/types';
import { viyarCsvBack, viyarCsvBoard } from './viyarCsv';
import { viyarProjectBack, viyarProjectBoard, viyarProjectBoardEnc } from './viyarProject';

/**
 * Export formats are intentionally pluggable — add an `Exporter` here and a
 * download button appears; nothing outside this folder needs to change.
 *
 * Primary path: encrypted `.project` (`./viyarProject`) — the one-shot format,
 * confirmed importing once the sheet carries a real ViyarPro article. One
 * sheet material per file (ViyarPro's rule) → a board file (with generated
 * drilling) + a back file. Requires a real material article in the sidebar.
 *
 * Fallback: ViyarPro CSV parts-import (`./viyarCsv`) — loads inside the ДСП
 * constructor, no drilling, material picked in the UI.
 *
 * Parked (kept for reference, not in the UI): GibLab `.project` (`./giblab`).
 */

export const jsonExporter: Exporter = {
  id: 'json',
  label: 'JSON (full model)',
  ext: 'json',
  mime: 'application/json',
  serialize(panels, params) {
    return JSON.stringify({ generator: 'furniture-editor@0.1.0', params, panels }, null, 2);
  },
};

export const exporters: Exporter[] = [
  viyarProjectBoard,
  viyarProjectBack,
  viyarProjectBoardEnc,
  viyarCsvBoard,
  viyarCsvBack,
  jsonExporter,
];

export function runExport(exporter: Exporter, panels: Panel[], params: CabinetParams) {
  const blob = new Blob([exporter.serialize(panels, params)], { type: exporter.mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cabinet-${params.width}x${params.height}x${params.depth}-${exporter.id}.${exporter.ext}`;
  a.click();
  URL.revokeObjectURL(url);
}
