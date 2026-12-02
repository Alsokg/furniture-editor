import { groupPanels } from '../model/grouping';
import type { PartsRow } from '../model/grouping';
import type { CabinetParams, Exporter, Panel } from '../model/types';

/**
 * GibLab `.project` XML exporter — a format ViyarPro imports directly
 * (see https://docs.viyar.pro/uk/start/import and the official spec at
 * https://giblab.com/help/format_ru.html, example: /pages/help/Example1.project).
 *
 * Format essentials:
 *  - `<part l w>`: l = length (grain direction when txt="true"), w = width.
 *  - Edge banding: part attributes elt/elb (the two length-edges) and
 *    ell/elr (the two width-edges) reference an EL operation: "@operation#N".
 *  - Materials are `<good typeId="sheet|band">`; sheet goods contain a stock
 *    `<part>` (the full sheet). CS (cutting) and EL (edging) operations tie
 *    detail parts to materials.
 *
 * Materials below are placeholders until the editor grows material selection;
 * ViyarPro's import wizard lets you re-map them on upload.
 */

const STOCK = { l: 2800, w: 2070 };
const BOARD = { name: 'ЛДСП 18мм', unit: 'м2' };
const HDF = { name: 'ХДФ 3мм', unit: 'м2' };
/** Edge band names carry width×thickness — ViyarPro expects the thickness in the name. */
const BAND_THIN = { name: 'ПВХ 22х0.8', w: 22, t: 0.8, unit: 'м' };
const BAND_THICK = { name: 'ПВХ 22х2', w: 22, t: 2, unit: 'м' };

const IDS = {
  product: 100,
  toolCutting: 101,
  sheetBoard: 102,
  sheetHdf: 103,
  toolEdgeThin: 104,
  bandThin: 105,
  toolEdgeThick: 106,
  bandThick: 107,
  csBoard: 200,
  csHdf: 201,
  elThin: 202,
  elThick: 203,
};

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function attrs(pairs: Record<string, string | number | boolean | undefined>): string {
  return Object.entries(pairs)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}="${typeof v === 'string' ? esc(v) : v}"`)
    .join(' ');
}

/**
 * Maps installed-edge banding flags to GibLab edge slots for the chosen
 * part orientation (l = height for vertical-grain parts, l = width otherwise).
 */
function edgeSlots(row: PartsRow): Partial<Record<'elt' | 'elb' | 'ell' | 'elr', number>> {
  const e = row.edging;
  const op = row.kind === 'front' ? IDS.elThick : IDS.elThin;
  if (row.kind === 'front') {
    // Fronts are banded on the full perimeter.
    return { elt: op, elb: op, ell: op, elr: op };
  }
  if (row.grain === 'vertical') {
    // Sides: l runs along the height, so front/back edges are the length-edges.
    return { ...(e.front && { elt: op }), ...(e.back && { elb: op }) };
  }
  // Horizontal panels (top/bottom/shelf): front/back are length-edges, ends are width-edges.
  return {
    ...(e.front && { elt: op }),
    ...(e.back && { elb: op }),
    ...(e.left && { ell: op }),
    ...(e.right && { elr: op }),
  };
}

export function buildGiblabXml(panels: Panel[], params: CabinetParams): string {
  const rows = groupPanels(panels);
  const boardRows = rows.filter((r) => r.kind !== 'back');
  const backRows = rows.filter((r) => r.kind === 'back');

  let nextPartId = 1;
  const withIds = (list: PartsRow[]) => list.map((row) => ({ row, id: nextPartId++ }));
  const boardParts = withIds(boardRows);
  const backParts = withIds(backRows);
  const boardStockId = nextPartId++;
  const hdfStockId = nextPartId++;

  const partTag = ({ row, id }: { row: PartsRow; id: number }) => {
    const l = row.grain === 'vertical' ? row.h : row.w;
    const w = row.grain === 'vertical' ? row.w : row.h;
    const edges = Object.fromEntries(
      Object.entries(edgeSlots(row)).map(([slot, op]) => [slot, `@operation#${op}`]),
    );
    return `\t\t<part ${attrs({ id, l, w, count: row.qty, txt: row.grain === 'vertical', name: row.name, ...edges })} />`;
  };

  const refs = (ids: number[]) => ids.map((id) => `\t\t<part id="${id}" />`).join('\n');

  const bandedBoardIds = boardParts.filter(({ row }) => row.kind !== 'front' && Object.keys(edgeSlots(row)).length > 0).map(({ id }) => id);
  const frontIds = boardParts.filter(({ row }) => row.kind === 'front').map(({ id }) => id);

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<project currency="грн" version="1">',
    `\t<good ${attrs({ id: IDS.product, typeId: 'product', count: 1, name: `Тумба ${params.width}x${params.height}x${params.depth}` })}>`,
    ...boardParts.map(partTag),
    ...backParts.map(partTag),
    '\t</good>',
    `\t<good id="${IDS.toolCutting}" typeId="tool.cutting" />`,
    `\t<good ${attrs({ id: IDS.sheetBoard, typeId: 'sheet', name: BOARD.name, unit: BOARD.unit })}>`,
    `\t\t<part ${attrs({ id: boardStockId, l: STOCK.l, w: STOCK.w, count: 1000 })} />`,
    '\t</good>',
    `\t<operation ${attrs({ id: IDS.csBoard, typeId: 'CS', tool1: IDS.toolCutting, cSizeMode: 0 })}>`,
    refs([...boardParts.map(({ id }) => id), boardStockId]),
    `\t\t<material id="${IDS.sheetBoard}" />`,
    '\t</operation>',
  ];

  if (backParts.length > 0) {
    lines.push(
      `\t<good ${attrs({ id: IDS.sheetHdf, typeId: 'sheet', name: HDF.name, unit: HDF.unit })}>`,
      `\t\t<part ${attrs({ id: hdfStockId, l: STOCK.l, w: STOCK.w, count: 1000 })} />`,
      '\t</good>',
      `\t<operation ${attrs({ id: IDS.csHdf, typeId: 'CS', tool1: IDS.toolCutting, cSizeMode: 0 })}>`,
      refs([...backParts.map(({ id }) => id), hdfStockId]),
      `\t\t<material id="${IDS.sheetHdf}" />`,
      '\t</operation>',
    );
  }

  if (bandedBoardIds.length > 0) {
    lines.push(
      `\t<good id="${IDS.toolEdgeThin}" typeId="tool.edgeline" />`,
      `\t<good ${attrs({ id: IDS.bandThin, typeId: 'band', name: BAND_THIN.name, unit: BAND_THIN.unit, t: BAND_THIN.t, w: BAND_THIN.w })} />`,
      `\t<operation ${attrs({ id: IDS.elThin, typeId: 'EL', tool1: IDS.toolEdgeThin })}>`,
      refs(bandedBoardIds),
      `\t\t<material id="${IDS.bandThin}" />`,
      '\t</operation>',
    );
  }

  if (frontIds.length > 0) {
    lines.push(
      `\t<good id="${IDS.toolEdgeThick}" typeId="tool.edgeline" />`,
      `\t<good ${attrs({ id: IDS.bandThick, typeId: 'band', name: BAND_THICK.name, unit: BAND_THICK.unit, t: BAND_THICK.t, w: BAND_THICK.w })} />`,
      `\t<operation ${attrs({ id: IDS.elThick, typeId: 'EL', tool1: IDS.toolEdgeThick })}>`,
      refs(frontIds),
      `\t\t<material id="${IDS.bandThick}" />`,
      '\t</operation>',
    );
  }

  lines.push('</project>');
  return lines.join('\n');
}

export const giblabExporter: Exporter = {
  id: 'giblab',
  label: 'GibLab / ViyarPro (.project XML)',
  ext: 'project',
  mime: 'application/xml',
  serialize: buildGiblabXml,
};
