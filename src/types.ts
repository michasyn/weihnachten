export type DecorationTool = 'bauble' | 'nature' | 'angel' | 'bow' | 'gift' | null;

export type BaublePaletteId = 'mix' | 'candy' | 'ruby' | 'gold' | 'emerald' | 'sapphire' | 'pearl';

export type NatureVariant = 'pinecone' | 'berries' | 'apple' | 'acorn';

export type GarlandStyle = 0 | 1 | 2 | 3;

export interface CandleState {
  id: number;
  /** Normalized virtual stage coordinates (stage is 400 x 720 centered at x=200) */
  x: number;
  y: number;
  lit: boolean;
  /** Animation timestamp when state changed */
  changedAt: number;
  /** Unique flicker phase offset */
  phase: number;
  /** Frequency in Hz for the ascending C-major scale */
  freq: number;
}

export interface PlacedOrnament {
  id: string;
  kind: 'bauble' | 'angel' | 'bow' | 'pinecone' | 'berries' | 'apple' | 'acorn';
  x: number;
  y: number;
  color: string;
  accentColor: string;
  scale: number;
  placedAt: number;
  /** Subtle swing direction (-1 or 1) */
  swingDir: number;
  /** Subtle resting tilt angle for organic natural accents */
  tilt?: number;
  /** Bauble decorative pattern */
  pattern?: 'solid' | 'stripe' | 'swirl' | 'star' | 'frost';
}

export interface PlacedGift {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  boxColor: string;
  ribbonColor: string;
  pattern: 'solid' | 'dots' | 'stripes' | 'stars';
  placedAt: number;
}

export type UndoEntry =
  | { type: 'ornament'; id: string }
  | { type: 'gift'; id: string }
  | { type: 'garland'; previousStyle: GarlandStyle };

export interface SceneState {
  candles: CandleState[];
  starLit: boolean;
  starChangedAt: number;
  ornaments: PlacedOrnament[];
  gifts: PlacedGift[];
  garlandStyle: GarlandStyle;
  garlandChangedAt: number;
  greetingOpened: boolean;
  heavySnow: boolean;
  moonFlashAt: number;
}
