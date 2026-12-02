import { describe, expect, it } from 'vitest';
import { buildPanels } from '../model/buildPanels';
import type { CabinetParams } from '../model/types';
import { buildGiblabXml } from './giblab';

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

const xml = buildGiblabXml(buildPanels(base), base);

describe('GibLab .project export', () => {
  it('is a versioned project with a product good', () => {
    expect(xml).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    expect(xml).toContain('<project currency="грн" version="1">');
    expect(xml).toContain('typeId="product"');
    expect(xml.match(/<\/project>/g)).toHaveLength(1);
  });

  it('sides: grain locked vertically, l=height, front edge banded along length', () => {
    const side = xml.split('\n').find((l) => l.includes('name="Side"'));
    expect(side).toContain('l="720"');
    expect(side).toContain('w="497"');
    expect(side).toContain('count="2"');
    expect(side).toContain('txt="true"');
    expect(side).toMatch(/elt="@operation#\d+"/);
    expect(side).not.toContain('elb=');
  });

  it('top/bottom: rotatable, front edge banded', () => {
    const top = xml.split('\n').find((l) => l.includes('name="Top"'));
    expect(top).toContain('l="564"');
    expect(top).toContain('w="497"');
    expect(top).toContain('txt="false"');
    expect(top).toMatch(/elt="@operation#\d+"/);
  });

  it('front: banded on the full perimeter with the thick band', () => {
    const front = xml.split('\n').find((l) => l.includes('name="Door"'));
    for (const slot of ['elt', 'elb', 'ell', 'elr']) {
      expect(front).toMatch(new RegExp(`${slot}="@operation#203"`));
    }
  });

  it('back goes to its own sheet material and cutting operation, unbanded', () => {
    const back = xml.split('\n').find((l) => l.includes('name="Back"'));
    expect(back).toContain('l="600"');
    expect(back).toContain('w="720"');
    expect(back).not.toContain('el');
    expect(xml).toContain('name="ХДФ 3мм"');
    // two CS operations: board + HDF
    expect(xml.match(/typeId="CS"/g)).toHaveLength(2);
  });

  it('declares stock sheets and band materials with thickness in the name', () => {
    expect(xml.match(/l="2800" w="2070"/g)).toHaveLength(2);
    expect(xml).toContain('name="ПВХ 22х0.8"');
    expect(xml).toContain('name="ПВХ 22х2"');
    expect(xml.match(/typeId="EL"/g)).toHaveLength(2);
  });

  it('contains no leaked undefined/NaN and references only declared operations', () => {
    expect(xml).not.toMatch(/undefined|NaN/);
    const refs = [...xml.matchAll(/@operation#(\d+)/g)].map((m) => m[1]);
    const declared = [...xml.matchAll(/<operation id="(\d+)"/g)].map((m) => m[1]);
    for (const r of refs) expect(declared).toContain(r);
  });

  it('door disabled → no thick-band EL operation', () => {
    const noDoorParams = { ...base, doors: false };
    const noDoor = buildGiblabXml(buildPanels(noDoorParams), noDoorParams);
    expect(noDoor).not.toContain('ПВХ 22х2');
    expect(noDoor.match(/typeId="EL"/g)).toHaveLength(1);
  });
});
