import { BaublePaletteId, BowVariant, CandleState, FigureVariant, NatureVariant } from '../types';

/**
 * Virtual stage dimensions centered on the Christmas tree.
 * The canvas scales and expands the winter background seamlessly beyond
 * this 400 x 720 focal stage on wider or taller viewports.
 */
export const STAGE_W = 400;
export const STAGE_H = 720;
export const TREE_CENTER_X = 200;

export const STAR_POS = { x: 200, y: 95, hitRadius: 34 };

/** Special heirloom gift box under the tree containing the hidden Christmas letter */
export const SPECIAL_GIFT = {
  x: 248,
  y: 590,
  width: 56,
  height: 44,
  hitPadding: 14,
};

/** Exact C-major ascending scale for the 12 candles (bottom to top) */
const CANDLE_SPECS: Array<{ x: number; y: number; freq: number }> = [
  // Bottom tier (C5 - F5)
  { x: 96, y: 492, freq: 523.25 }, // C5
  { x: 164, y: 500, freq: 587.33 }, // D5
  { x: 238, y: 498, freq: 659.25 }, // E5
  { x: 306, y: 490, freq: 698.46 }, // F5
  // Lower-middle tier (G5 - B5)
  { x: 116, y: 414, freq: 783.99 }, // G5
  { x: 201, y: 422, freq: 880.0 }, // A5
  { x: 286, y: 412, freq: 987.77 }, // B5
  // Upper-middle tier (C6 - D6)
  { x: 136, y: 336, freq: 1046.5 }, // C6
  { x: 264, y: 334, freq: 1174.66 }, // D6
  // Upper tier (E6 - F6)
  { x: 158, y: 260, freq: 1318.51 }, // E6
  { x: 242, y: 258, freq: 1396.91 }, // F6
  // Crown tier (G6)
  { x: 200, y: 186, freq: 1567.98 }, // G6
];

export function createInitialCandles(): CandleState[] {
  return CANDLE_SPECS.map((spec, idx) => ({
    id: idx,
    x: spec.x,
    y: spec.y,
    lit: false,
    changedAt: 0,
    phase: idx * 1.37 + 0.5,
    freq: spec.freq,
  }));
}

/**
 * Computes the half-width of the lush reference spruce silhouette at a given virtual Y coordinate.
 * Features a slender tapering crown, wide lower boughs, and a rounded bottom fan skirt (y = 524..562).
 * Returns 0 if outside the vertical span of the tree foliage.
 */
export function getTreeHalfWidthAtY(y: number): number {
  const topY = 112;
  const widestY = 516;
  const bottomY = 562;
  if (y < topY || y > bottomY) return 0;

  if (y <= widestY) {
    const progress = (y - topY) / (widestY - topY);
    // Slender tapering spire at the top flaring gracefully into full lower boughs
    const baseHalfWidth = 7 + Math.pow(progress, 1.14) * 164;
    // Gentle organic tier undulation matching the distinct upturned bough arms
    const tierWave = Math.sin(progress * Math.PI * 16) * (3.5 + progress * 6.5);
    return Math.max(7, baseHalfWidth + tierWave * 0.42);
  }

  // Rounded teardrop/fan evergreen hem from widestY (516) curving cleanly down to bottom tip (562)
  const skirtT = (y - widestY) / (bottomY - widestY); // 0..1
  const rounded = Math.sqrt(Math.max(0, 1 - skirtT * skirtT));
  return Math.max(10, 166 * rounded);
}

/** Checks if a virtual stage point lies comfortably inside the tree foliage silhouette */
export function isInsideTreeSilhouette(x: number, y: number, margin = 8): boolean {
  const topY = 122;
  const bottomY = 556;
  if (y < topY || y > bottomY) return false;
  const halfW = getTreeHalfWidthAtY(y) - margin;
  if (halfW <= 4) return false;
  return Math.abs(x - TREE_CENTER_X) <= halfW;
}

/** Checks if a virtual stage point lies in the snowy area under the tree for gift placement */
export function isInGiftZone(x: number, y: number): boolean {
  return x >= 34 && x <= 366 && y >= 532 && y <= 638;
}

/** Clamps a gift placement coordinate cleanly into the snow beneath the tree */
export function clampGiftPosition(x: number, y: number): { x: number; y: number } {
  let clampedX = Math.max(46, Math.min(354, x));
  const clampedY = Math.max(562, Math.min(626, y));

  // Keep the special heirloom greeting gift clearly visible and clickable
  const dx = clampedX - SPECIAL_GIFT.x;
  const dy = clampedY - SPECIAL_GIFT.y;
  if (Math.abs(dx) < 42 && Math.abs(dy) < 28) {
    clampedX = dx < 0 ? SPECIAL_GIFT.x - 48 : SPECIAL_GIFT.x + 48;
    clampedX = Math.max(46, Math.min(354, clampedX));
  }
  return { x: clampedX, y: clampedY };
}

export interface BaubleSwatch {
  id: BaublePaletteId;
  label: string;
  swatchHex: string;
  colors: Array<{ main: string; accent: string }>;
}

export const BAUBLE_PALETTES: BaubleSwatch[] = [
  {
    id: 'mix',
    label: 'Bunt',
    swatchHex: 'conic-gradient(#c62839, #e5b84b, #1d7a56, #285796, #f4f1ea, #c62839)',
    colors: [
      { main: '#c42230', accent: '#f6d57f' },
      { main: '#d8a43b', accent: '#fff2c2' },
      { main: '#c8202f', accent: '#fffaf2' },
      { main: '#1e6e50', accent: '#e9c874' },
      { main: '#25528d', accent: '#d8e7ff' },
      { main: '#ece8e0', accent: '#d6a447' },
    ],
  },
  {
    id: 'candy',
    label: 'Gestreift',
    swatchHex:
      'repeating-linear-gradient(135deg, #c81e2c 0px, #c81e2c 4px, #fbf8f3 4px, #fbf8f3 8px)',
    colors: [
      { main: '#c81e2c', accent: '#fffaf2' },
      { main: '#b21926', accent: '#fdf4e6' },
    ],
  },
  {
    id: 'ruby',
    label: 'Rubin',
    swatchHex: '#c42230',
    colors: [
      { main: '#c8202e', accent: '#f5d27d' },
      { main: '#9f1a28', accent: '#f0c76b' },
    ],
  },
  {
    id: 'gold',
    label: 'Gold',
    swatchHex: '#dfb046',
    colors: [
      { main: '#d9a438', accent: '#fff4cc' },
      { main: '#c98836', accent: '#fde5a6' },
    ],
  },
  {
    id: 'sapphire',
    label: 'Nachtblau',
    swatchHex: '#285a9c',
    colors: [
      { main: '#25528d', accent: '#dbe9ff' },
      { main: '#1e4273', accent: '#e9c97b' },
    ],
  },
  {
    id: 'emerald',
    label: 'Smaragd',
    swatchHex: '#1f7a57',
    colors: [
      { main: '#1f7453', accent: '#f2d380' },
      { main: '#175a40', accent: '#e5e0cf' },
    ],
  },
  {
    id: 'pearl',
    label: 'Perle',
    swatchHex: '#f1ede5',
    colors: [
      { main: '#efeae2', accent: '#d8a94a' },
      { main: '#dfe6ef', accent: '#ffffff' },
    ],
  },
];

export const CONCRETE_NATURE_VARIANTS: ReadonlyArray<'pinecone' | 'berries' | 'apple' | 'acorn'> = [
  'pinecone',
  'berries',
  'apple',
  'acorn',
];

export const NATURE_OPTIONS: Array<{ id: NatureVariant; label: string }> = [
  { id: 'mix', label: 'Gemischt' },
  { id: 'pinecone', label: 'Zapfen' },
  { id: 'berries', label: 'Beeren' },
  { id: 'apple', label: 'Äpfel' },
  { id: 'acorn', label: 'Eicheln' },
];

export const FIGURE_OPTIONS: Array<{ id: FigureVariant; label: string }> = [
  { id: 'angel', label: 'Engel' },
  { id: 'snowman', label: 'Schneemann' },
  { id: 'bear', label: 'Bärchen' },
  { id: 'gnome', label: 'Wichtel' },
];

export const BOW_OPTIONS: Array<{ id: BowVariant; label: string }> = [
  { id: 'bow', label: 'Schleife' },
  { id: 'star', label: 'Sternchen' },
  { id: 'bell', label: 'Glöckchen' },
  { id: 'heart', label: 'Herzchen' },
  { id: 'candycane', label: 'Zuckerstange' },
];

export const GIFT_STYLES: Array<{
  boxColor: string;
  ribbonColor: string;
  pattern: 'solid' | 'dots' | 'stripes' | 'stars';
}> = [
  { boxColor: '#9e2635', ribbonColor: '#e9c162', pattern: 'solid' },
  { boxColor: '#214d3d', ribbonColor: '#e7bc62', pattern: 'stars' },
  { boxColor: '#274672', ribbonColor: '#e8dfc9', pattern: 'dots' },
  { boxColor: '#b97b38', ribbonColor: '#8d1f2d', pattern: 'stripes' },
  { boxColor: '#d9ccb6', ribbonColor: '#b32837', pattern: 'solid' },
  { boxColor: '#5c2f48', ribbonColor: '#edc975', pattern: 'dots' },
  { boxColor: '#2f6556', ribbonColor: '#d94c4c', pattern: 'stripes' },
];

export const GARLAND_LABELS: Record<number, string> = {
  0: 'Girlande',
  1: 'Goldperlen',
  2: 'Lametta',
  3: 'Lichterglanz',
  4: 'Rote Girlande',
};
