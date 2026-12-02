import { groupPanels } from '../model/grouping';
import type { PartsRow } from '../model/grouping';
import type { Exporter, PanelKind } from '../model/types';

/**
 * ViyarPro's native CSV parts import — «Формат форми замовлення послуг ВиЯр».
 * Official spec with example: https://vp.viyar.ua/service/doc/?cid=dsp&s=details-import
 * (ViyarPro → Обробка ДСП/ДВП/МДФ → Деталі → «Імпорт з текстового файлу»).
 *
 * Columns: Довжина,Ширина,К-сть,В,Н,Л,П,Текстура,Назва,Кратність зрощення
 *  - Sizes are SAW sizes: finished size minus the band thickness on each edge.
 *  - Edge index per side: 0 = none, 1 = 0.5 mm band, 2 = 2 mm band
 *    (or whatever band is picked from the list in the import UI).
 *  - В/Н (top/bottom) edges run along Довжина and reduce Ширина;
 *    Л/П (left/right) edges run along Ширина and reduce Довжина.
 *  - Texture: '+' locks grain along Довжина, '-' allows rotation.
 *  - One sheet material per import — hence one file per material below.
 */

type EdgeIndex = 0 | 1 | 2;
const EDGE_T: Record<EdgeIndex, number> = { 0: 0, 1: 0.5, 2: 2 };
const HEADER = 'Довжина,Ширина,К-сть,В,Н,Л,П,Текстура,Назва,Кратність зрощення';

function toLine(row: PartsRow): string {
  const vertical = row.grain === 'vertical';
  const finishedL = vertical ? row.h : row.w;
  const finishedW = vertical ? row.w : row.h;

  let top: EdgeIndex = 0;
  let bottom: EdgeIndex = 0;
  let left: EdgeIndex = 0;
  let right: EdgeIndex = 0;
  if (row.kind === 'front') {
    // Fronts carry the 2 mm band on the full perimeter.
    top = bottom = left = right = 2;
  } else {
    // The installed front edge lies along the detail length → slot В.
    if (row.edging.front) top = 1;
    if (row.edging.back) bottom = 1;
    if (!vertical) {
      if (row.edging.left) left = 1;
      if (row.edging.right) right = 1;
    }
  }

  const length = finishedL - EDGE_T[left] - EDGE_T[right];
  const width = finishedW - EDGE_T[top] - EDGE_T[bottom];
  return [length, width, row.qty, top, bottom, left, right, vertical ? '+' : '-', row.name, ''].join(',');
}

function makeViyarCsvExporter(id: string, label: string, kinds: PanelKind[]): Exporter {
  return {
    id,
    label,
    ext: 'csv',
    mime: 'text/csv',
    serialize(panels) {
      const lines = groupPanels(panels)
        .filter((r) => kinds.includes(r.kind))
        .map(toLine);
      // BOM keeps Cyrillic readable when the file is opened in Excel.
      return '﻿' + [HEADER, ...lines].join('\r\n') + '\r\n';
    },
  };
}

/** Carcass + shelves + fronts — import with the 18 mm board material selected. */
export const viyarCsvBoard = makeViyarCsvExporter('viyar-dsp', 'ViyarPro CSV — плита 18мм', [
  'carcass',
  'shelf',
  'front',
]);

/** Back panel — import separately with the 3 mm ДВП/ХДФ material selected (edges ignored). */
export const viyarCsvBack = makeViyarCsvExporter('viyar-back', 'ViyarPro CSV — задня ХДФ', ['back']);
