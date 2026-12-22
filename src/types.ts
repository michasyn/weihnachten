export type DecorationTool = 'bauble' | 'nature' | 'angel' | 'bow' | 'gift' | null;

export type BaublePaletteId = 'mix' | 'candy' | 'ruby' | 'gold' | 'emerald' | 'sapphire' | 'pearl';

export type ConcreteNatureVariant = 'pinecone' | 'berries' | 'apple' | 'acorn';

export type NatureVariant = 'mix' | ConcreteNatureVariant;

export type FigureVariant = 'angel' | 'snowman' | 'bear' | 'gnome';

export type BowVariant = 'bow' | 'star' | 'bell' | 'heart' | 'candycane';

export type GarlandStyle = 0 | 1 | 2 | 3 | 4;

export type SkyMode = 'light-snow' | 'heavy-snow' | 'aurora';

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
  kind:
    | 'bauble'
    | 'angel'
    | 'snowman'
    | 'bear'
    | 'gnome'
    | 'bow'
    | 'star'
    | 'bell'
    | 'heart'
    | 'candycane'
    | 'pinecone'
    | 'berries'
    | 'apple'
    | 'acorn';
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
  /** Special large animated wiggle gift conjured by Santa */
  isSantaSurprise?: boolean;
  /** Timestamp when the user tapped Santa's wiggle gift to pop open the lid & star rain */
  openedAt?: number;
  /** Playful mini surprise figure peeking out when the lid pops open */
  surpriseToy?: 'gingerbread' | 'teddy';
}

export interface SceneState {
  candles: CandleState[];
  starLit: boolean;
  starChangedAt: number;
  ornaments: PlacedOrnament[];
  gifts: PlacedGift[];
  garlandStyle: GarlandStyle;
  garlandChangedAt: number;
  greetingOpened: boolean;
  skyMode: SkyMode;
  moonFlashAt: number;
}
