import { create } from 'zustand';
import type { CabinetParams, SectionSpec } from './model/types';

/** Default project: a 2 m, 2-section wardrobe. */
const WARDROBE: CabinetParams = {
  width: 1000,
  height: 2000,
  depth: 560,
  panelThickness: 18,
  backThickness: 3,
  sections: [
    // Left — shelf column: evenly spaced shelves + rail.
    { width: 0.85, shelfHeights: [600, 1050, 1500], rail: true },
    // Right — big: one high shelf, open below for a mop / vacuum.
    { width: 1.15, shelfHeights: [1550], rail: false },
  ],
  doors: true,
  doorGap: 3,
  boxConnector: 'minifix', // hidden Ø15/Ø8 on the whole carcass (knock-down for a niche)
  shelfConnector: 'minifix', // fixed shelves on minifix (rigid, front-tightened)
  // A real 18 mm ЛДСП (matches panelThickness so ViyarPro shows 18, not 19).
  // Swap for your own decor's article from viyar.ua/ua/catalog/dsp_18_mm.
  materialArticle: '18073',
  backMaterialArticle: '',
  drilling: true,
};

interface EditorState {
  params: CabinetParams;
  /** Door opening angle in degrees — view state only, never exported. */
  openAngle: number;
  /** Hide doors in the 3D view to inspect the carcass drilling — view only. */
  showDoors: boolean;
  setParams: (patch: Partial<CabinetParams>) => void;
  setSection: (index: number, patch: Partial<SectionSpec>) => void;
  addSection: () => void;
  removeSection: (index: number) => void;
  setOpenAngle: (deg: number) => void;
  setShowDoors: (v: boolean) => void;
}

export const useEditor = create<EditorState>((set) => ({
  params: WARDROBE,
  openAngle: 0,
  showDoors: true,
  setParams: (patch) => set((s) => ({ params: { ...s.params, ...patch } })),
  setSection: (index, patch) =>
    set((s) => ({
      params: {
        ...s.params,
        sections: s.params.sections.map((sec, i) => (i === index ? { ...sec, ...patch } : sec)),
      },
    })),
  addSection: () =>
    set((s) => ({
      params: { ...s.params, sections: [...s.params.sections, { width: 1, shelfHeights: [], rail: false }] },
    })),
  removeSection: (index) =>
    set((s) => ({
      params: {
        ...s.params,
        sections:
          s.params.sections.length > 1 ? s.params.sections.filter((_, i) => i !== index) : s.params.sections,
      },
    })),
  setOpenAngle: (deg) => set({ openAngle: deg }),
  setShowDoors: (v) => set({ showDoors: v }),
}));
