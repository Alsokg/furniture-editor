import { describe, expect, it } from 'vitest';
import { buildPanels } from '../model/buildPanels';
import type { CabinetParams } from '../model/types';
import { viyarCsvBack, viyarCsvBoard } from './viyarCsv';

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
  backMaterialArticle: '',
  drilling: true,
};

const panels = buildPanels(base);
const board = viyarCsvBoard.serialize(panels, base);
const back = viyarCsvBack.serialize(panels, base);

describe('ViyarPro CSV export («Формат форми замовлення послуг ВиЯр»)', () => {
  it('starts with a BOM and the documented header', () => {
    expect(board.charCodeAt(0)).toBe(0xfeff);
    expect(board).toContain('Довжина,Ширина,К-сть,В,Н,Л,П,Текстура,Назва,Кратність зрощення');
  });

  it('sides: texture locked, 0.5mm front band reduces width to the saw size', () => {
    // finished 720×497, В=1 (0.5mm) → saw width 496.5
    expect(board).toContain('720,496.5,2,1,0,0,0,+,Side,');
  });

  it('top/bottom/shelf: rotatable, front band along length', () => {
    expect(board).toContain('564,496.5,1,1,0,0,0,-,Top,');
    expect(board).toContain('564,496.5,1,1,0,0,0,-,Bottom,');
    expect(board).toContain('564,476.5,1,1,0,0,0,-,Shelf,');
  });

  it('front: 2mm band on the perimeter, saw size shrinks 4mm per axis', () => {
    // finished 716×596 → saw 712×592
    expect(board).toContain('712,592,1,2,2,2,2,+,Door,');
  });

  it('board file excludes the back; back file carries it unbanded', () => {
    expect(board).not.toContain('Back');
    expect(back).toContain('600,720,1,0,0,0,0,-,Back,');
    expect(back.trim().split('\r\n')).toHaveLength(2); // header + 1 row
  });

  it('uses CRLF and a trailing multiplicity comma like the official example', () => {
    expect(board).toContain(',Door,\r\n');
  });
});
