import sjcl from 'sjcl';
import { groupPanels } from '../../model/grouping';
import type { PartsRow } from '../../model/grouping';
import type { CabinetParams, Drill, Exporter, Panel } from '../../model/types';
import { writeXml } from './xml';
import type { XmlNode } from './xml';

/**
 * ViyarPro `.project` exporter — the one-shot encrypted format. Confirmed
 * working once the sheet material carries a REAL ViyarPro catalog article
 * (params.materialArticle); an empty/fake code makes the importer drop all
 * details and mis-file the project. Format reverse-engineered from the
 * Bazis2Viyar converter — see docs/viyarpro-project-format.md.
 *
 * ViyarPro's format holds exactly one sheet material per file, so the cabinet
 * exports as a board file (18 mm carcass/shelf/door) + a back file (3 mm ХДФ).
 * The board file also carries generated joinery drilling.
 */

// The Bazis2Viyar interop key (== ViyarPro's apiKeys.bazis); the importer
// decrypts SJCL files with it. Not a user secret.
const PASSWORD = 'c928f7180e21ff8eae69f0b039d5279e90fa68607851d1a3835b8de2b739dba7';
// The file is written as UTF-8, so the declaration must say UTF-8 — otherwise a
// byte-level reader (the plaintext import path) decodes the Cyrillic part names
// as windows-1251 and shows mojibake ("Бічна" → "Р'С–С‡Р½°").
const XML_DECL = '<?xml version="1.0" encoding="utf-8" ?>';

const BAND_THIN = { id: 2, name: 'PVC edge 22x0.5', height: 22, thickness: 0.5 };
const BAND_THICK = { id: 3, name: 'PVC edge 22x2', height: 22, thickness: 2 };

function edge(type: string, param: number | ''): XmlNode {
  return { '-type': type, '-param': param, '-drop': '0' };
}
const noEdge = (): XmlNode => edge('', '');

function drillOps(drills: Drill[], t: number): XmlNode | null {
  if (drills.length === 0) return null;
  return {
    operation: drills.map((d, i) => ({
      '-id': i + 1,
      '-type': 'drilling',
      '-side': d.side,
      '-x': round1(d.x),
      '-y': round1(d.y),
      '-xo': round1(d.x),
      '-yo': round1(d.y),
      '-xl': '0',
      '-yl': '0',
      '-d': d.d,
      '-depth': d.through ? t + 5 : d.depth,
    })),
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function project(materials: XmlNode[], details: XmlNode[]): XmlNode {
  return {
    project: {
      '-currency': '',
      '-version': '1',
      '-costOperation': '0',
      '-costMaterial': '0',
      '-cost': '0',
      '-date': '',
      '-orderDate': '',
      '-productFilter': false,
      viyar: {
        '-version': 27,
        order: { '-delivery': '', '-uuid': '' },
        creator: { '-id': 'Bazis2Viyar', '-version': '5.10', '-bazisVersion': '2274' },
        constructor: { '-id': 'dsp', '-site': '' },
        materials: { material: materials },
        details: { detail: details },
      },
    },
  };
}

/** Board file: carcass + dividers + shelves + doors, one sheet material, with drilling. */
export function buildBoardXml(panels: Panel[], params: CabinetParams): string {
  const rows = groupPanels(panels).filter((r) => r.kind !== 'back');

  const materials: XmlNode[] = [
    { '-id': 1, '-type': 'sheet', '-article': params.materialArticle, '-name': `Board ${params.panelThickness}mm`, '-width': 3000, '-height': 3000, '-thickness': params.panelThickness },
    { '-id': BAND_THIN.id, '-type': 'band', '-article': '', '-name': BAND_THIN.name, '-height': BAND_THIN.height, '-thickness': BAND_THIN.thickness },
    { '-id': BAND_THICK.id, '-type': 'band', '-article': '', '-name': BAND_THICK.name, '-height': BAND_THICK.height, '-thickness': BAND_THICK.thickness },
  ];

  let id = 0;
  const details = rows.map((row) => {
    id++;
    const detail = boardDetail(id, row);
    const ops = params.drilling ? drillOps(row.drills, params.panelThickness) : null;
    if (ops) detail.operations = ops;
    return detail;
  });

  return writeXml(project(materials, details), XML_DECL);
}

function boardDetail(id: number, row: PartsRow): XmlNode {
  const vertical = row.grain === 'vertical';
  const isFront = row.kind === 'front';
  const bandId = isFront ? BAND_THICK.id : BAND_THIN.id;
  const e = row.edging;
  return {
    '-id': id,
    '-material': 1,
    '-barcode': '',
    '-amount': row.qty,
    '-widthFull': Math.round(vertical ? row.h : row.w),
    '-heightFull': Math.round(vertical ? row.w : row.h),
    '-multiplicity': 1,
    '-grain': vertical ? 1 : 0,
    ...(isFront ? { '-detKind': 'door' } : {}),
    '-description': row.name,
    '-marker': '0',
    '-decoratedSide': 'front',
    edges: {
      left: isFront || e.left ? edge('kromka', bandId) : noEdge(),
      top: isFront || e.front ? edge('kromka', bandId) : noEdge(),
      right: isFront || e.right ? edge('kromka', bandId) : noEdge(),
      bottom: isFront || e.back ? edge('kromka', bandId) : noEdge(),
    },
  };
}

/** Back file: the single 3 mm ХДФ panel, its own material, no edges/drilling. */
export function buildBackXml(panels: Panel[], params: CabinetParams): string {
  const back = groupPanels(panels).find((r) => r.kind === 'back');
  if (!back) return writeXml(project([], []), XML_DECL);

  const materials: XmlNode[] = [
    { '-id': 1, '-type': 'sheet', '-article': params.backMaterialArticle, '-name': `HDF ${params.backThickness}mm`, '-width': 3000, '-height': 3000, '-thickness': params.backThickness },
  ];
  const detail: XmlNode = {
    '-id': 1,
    '-material': 1,
    '-barcode': '',
    '-amount': back.qty,
    '-widthFull': Math.round(back.w),
    '-heightFull': Math.round(back.h),
    '-multiplicity': 1,
    '-grain': 0,
    '-description': back.name,
    '-marker': '0',
    '-decoratedSide': 'front',
    edges: { left: noEdge(), top: noEdge(), right: noEdge(), bottom: noEdge() },
  };
  return writeXml(project(materials, [detail]), XML_DECL);
}

/**
 * Encrypts as the converter does: sjcl.encrypt(PASSWORD, xml). Seeds the RNG
 * explicitly so export never throws "generator isn't seeded".
 */
export function encryptProject(xml: string): string {
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    sjcl.random.addEntropy(Array.from(c.getRandomValues(new Uint32Array(8))), 1024, 'crypto');
  }
  return sjcl.encrypt(PASSWORD, xml) as unknown as string;
}

function makeExporter(
  id: string,
  label: string,
  build: (p: Panel[], c: CabinetParams) => string,
  encrypt: boolean,
): Exporter {
  return {
    id,
    label,
    ext: 'project',
    mime: encrypt ? 'application/octet-stream' : 'application/xml',
    serialize: (panels, params) => (encrypt ? encryptProject(build(panels, params)) : build(panels, params)),
  };
}

// Plaintext is the default: ViyarPro's client crashes on SJCL files when its
// `sjcl` lib isn't loaded ("sjcl is not defined"); an unencrypted .project skips
// that path and reaches the same backend. Encrypted stays as a fallback.
export const viyarProjectBoard = makeExporter('viyar-project-board', 'ViyarPro .project — плита + свердління', buildBoardXml, false);
export const viyarProjectBack = makeExporter('viyar-project-back', 'ViyarPro .project — задня ХДФ', buildBackXml, false);
export const viyarProjectBoardEnc = makeExporter('viyar-project-board-enc', 'ViyarPro .project — плита (encrypted)', buildBoardXml, true);
