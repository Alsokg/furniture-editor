import sjcl from 'sjcl';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildPanels } from '../../model/buildPanels';
import type { CabinetParams } from '../../model/types';
import { buildBackXml, buildBoardXml, encryptProject } from './index';

const base: CabinetParams = {
  width: 600,
  height: 720,
  depth: 500,
  panelThickness: 18,
  backThickness: 3,
  sections: [{ width: 1, shelfHeights: [342], rail: false }],
  doors: true,
  doorGap: 2,
  boxConnector: 'confirmat',
  shelfConnector: 'pins',
  materialArticle: '202847',
  backMaterialArticle: '9999',
  drilling: true,
};

const PASSWORD = 'c928f7180e21ff8eae69f0b039d5279e90fa68607851d1a3835b8de2b739dba7';
const board = buildBoardXml(buildPanels(base), base);
const backXml = buildBackXml(buildPanels(base), base);

beforeAll(() => {
  sjcl.random.addEntropy(Array.from({ length: 32 }, (_, i) => i * 2654435761), 1024, 'test');
});

describe('board .project', () => {
  it('is a single-sheet viyar-27 project carrying the real article', () => {
    expect(board).toContain('<viyar version="27">');
    expect(board).toContain('<creator id="Bazis2Viyar"');
    expect(board.match(/type="sheet"/g)).toHaveLength(1);
    expect(board).toContain('type="sheet" article="202847"');
    expect(board).not.toContain('description="Back"');
    expect(board.match(/<detail /g)).toHaveLength(5);
  });

  it('door detail is tagged and banded on the 2mm perimeter', () => {
    const door = board.slice(board.indexOf('description="Door"') - 200, board.indexOf('description="Door"') + 400);
    expect(board).toContain('detKind="door"');
    expect(door).toMatch(/<left type="kromka" param="3"/);
  });

  it('emits drilling operations (confirmats, shelf pins, hinge cups)', () => {
    expect(board).toContain('type="drilling"');
    // Ø35 hinge cups on the door back face
    expect(board).toMatch(/type="drilling" side="6"[^/]*d="35"/);
    // Ø7 confirmat through-holes in the side face
    expect(board).toMatch(/type="drilling" side="1"[^/]*d="7"/);
    // Ø5 confirmat pilots in the top/bottom edges
    expect(board).toMatch(/type="drilling" side="2"[^/]*d="5"/);
  });

  it('every drilled coordinate stays within the panel it belongs to', () => {
    // Side detail: widthFull=720, heightFull=497. Confirmat thru at x=711/9, y=50/447.
    const sideBlock = board.slice(board.indexOf('description="Side"'));
    const cut = sideBlock.slice(0, sideBlock.indexOf('</detail>'));
    for (const m of cut.matchAll(/side="1"[^/]*x="([\d.]+)"[^/]*y="([\d.]+)"/g)) {
      expect(Number(m[1])).toBeGreaterThanOrEqual(0);
      expect(Number(m[1])).toBeLessThanOrEqual(720);
      expect(Number(m[2])).toBeLessThanOrEqual(497);
    }
  });

  it('omits drilling when disabled', () => {
    const noDrill = buildBoardXml(buildPanels({ ...base, drilling: false }), { ...base, drilling: false });
    expect(noDrill).not.toContain('type="drilling"');
  });
});

describe('back .project', () => {
  it('is a separate single-part file on the back material', () => {
    expect(backXml).toContain('type="sheet" article="9999"');
    expect(backXml).toContain('description="Back"');
    expect(backXml.match(/<detail /g)).toHaveLength(1);
    expect(backXml).not.toContain('type="drilling"');
  });
});

describe('encryption round-trips', () => {
  it('board file decrypts back to the same XML', () => {
    const enc = encryptProject(board);
    expect(JSON.parse(enc)).toMatchObject({ cipher: 'aes', mode: 'ccm' });
    expect(sjcl.decrypt(PASSWORD, enc)).toBe(board);
  });
});
