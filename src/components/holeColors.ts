/** Drill-marker colours by purpose, shared by the viewport and the legend. */
export const HOLE_COLORS = {
  hinge: '#ff7a18', // Ø35 hinge cup
  cam: '#a259ff', // Ø15 minifix cam
  minifix: '#ff4da6', // Ø8 minifix bolt / cross-hole
  confirmat: '#2f7bff', // Ø7 confirmat through-hole
  pilot: '#12b5b5', // Ø5 confirmat pilot (panel end)
  shelfPin: '#33cc44', // Ø5 shelf pin
  other: '#c030c0',
};

/** Legend rows, in display order. */
export const HOLE_LEGEND: { color: string; label: string }[] = [
  { color: HOLE_COLORS.cam, label: 'Minifix cam Ø15' },
  { color: HOLE_COLORS.minifix, label: 'Minifix bolt Ø8' },
  { color: HOLE_COLORS.confirmat, label: 'Confirmat Ø7 (through)' },
  { color: HOLE_COLORS.pilot, label: 'Confirmat pilot Ø5 (end)' },
  { color: HOLE_COLORS.shelfPin, label: 'Shelf pin Ø5' },
  { color: HOLE_COLORS.hinge, label: 'Hinge cup Ø35' },
];
