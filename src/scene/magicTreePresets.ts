import { GarlandStyle, PlacedGift, PlacedOrnament } from '../types';
import { clampGiftPosition, getTreeHalfWidthAtY, GIFT_STYLES, TREE_CENTER_X } from './treeData';

export interface MagicTreeDecorResult {
  themeIndex: 0 | 1 | 2 | 3 | 4 | 5;
  styleLabel: string;
  ornaments: PlacedOrnament[];
  gifts: PlacedGift[];
  garlandStyle: GarlandStyle;
}

interface SlotSpec {
  y: number;
  /** Fraction of tree half-width at y (-0.78..+0.78) */
  xFrac: number;
  role: 'primary' | 'secondary' | 'accent' | 'special';
}

/**
 * Carefully balanced ornamental layout across all spruce tiers,
 * avoiding direct collisions with the 12 fixed candle positions.
 */
const CANOPY_SLOTS: SlotSpec[] = [
  // Upper crown
  { y: 158, xFrac: -0.22, role: 'primary' },
  { y: 164, xFrac: 0.28, role: 'accent' },
  { y: 204, xFrac: -0.42, role: 'secondary' },
  { y: 212, xFrac: 0.08, role: 'special' },
  { y: 214, xFrac: 0.46, role: 'primary' },
  // Upper-mid tier
  { y: 248, xFrac: -0.58, role: 'primary' },
  { y: 256, xFrac: -0.14, role: 'accent' },
  { y: 266, xFrac: 0.3, role: 'secondary' },
  { y: 288, xFrac: -0.36, role: 'special' },
  { y: 294, xFrac: 0.58, role: 'primary' },
  // Center tier
  { y: 316, xFrac: 0.06, role: 'primary' },
  { y: 330, xFrac: -0.64, role: 'secondary' },
  { y: 348, xFrac: -0.24, role: 'primary' },
  { y: 354, xFrac: 0.34, role: 'accent' },
  { y: 368, xFrac: 0.68, role: 'secondary' },
  // Lower-mid tier
  { y: 392, xFrac: -0.52, role: 'accent' },
  { y: 398, xFrac: -0.06, role: 'special' },
  { y: 404, xFrac: 0.44, role: 'primary' },
  { y: 432, xFrac: -0.72, role: 'primary' },
  { y: 438, xFrac: -0.32, role: 'secondary' },
  { y: 444, xFrac: 0.16, role: 'primary' },
  { y: 448, xFrac: 0.64, role: 'accent' },
  // Lower skirt tier
  { y: 478, xFrac: -0.56, role: 'secondary' },
  { y: 484, xFrac: -0.16, role: 'primary' },
  { y: 486, xFrac: 0.32, role: 'secondary' },
  { y: 492, xFrac: 0.72, role: 'primary' },
  { y: 522, xFrac: -0.44, role: 'accent' },
  { y: 526, xFrac: 0.04, role: 'primary' },
  { y: 524, xFrac: 0.48, role: 'secondary' },
];

const GIFT_SLOTS: Array<{ x: number; y: number; w: number; h: number }> = [
  { x: 96, y: 604, w: 38, h: 30 },
  { x: 142, y: 616, w: 34, h: 28 },
  { x: 184, y: 606, w: 40, h: 34 },
  { x: 318, y: 608, w: 38, h: 31 },
];

export const MAGIC_TREE_THEME_COUNT = 6;

/**
 * Generates a curated, harmonious full-tree Christmas decoration preset
 * with twinkling staggered entrance timestamps.
 */
export function buildMagicTreeDecorations(now: number, presetIndex: number): MagicTreeDecorResult {
  const theme = ((presetIndex % MAGIC_TREE_THEME_COUNT) + MAGIC_TREE_THEME_COUNT) % MAGIC_TREE_THEME_COUNT;

  const ornaments: PlacedOrnament[] = [];
  const gifts: PlacedGift[] = [];

  let styleLabel = 'Klassisch Rot-Gold';
  let garlandStyle: GarlandStyle = 1;
  let giftStyleIndices = [0, 1, 3, 4];

  if (theme === 0) {
    styleLabel = 'Klassisch Rot-Gold';
    garlandStyle = 1;
    giftStyleIndices = [0, 4, 1, 3];
  } else if (theme === 1) {
    styleLabel = 'Glitzer & Lametta';
    garlandStyle = 2;
    giftStyleIndices = [0, 3, 5, 4];
  } else if (theme === 2) {
    styleLabel = 'Wald & Natur';
    garlandStyle = 3;
    giftStyleIndices = [1, 3, 6, 4];
  } else if (theme === 3) {
    styleLabel = 'Winterzauber';
    garlandStyle = 3;
    giftStyleIndices = [2, 4, 5, 2];
  } else if (theme === 4) {
    styleLabel = 'Zuckerstangen & Glöckchen';
    garlandStyle = 4;
    giftStyleIndices = [0, 4, 3, 0];
  } else {
    styleLabel = 'Wichtel & Bärchen';
    garlandStyle = 1;
    giftStyleIndices = [1, 4, 0, 6];
  }

  let specialSlotCounter = 0;
  let accentSlotCounter = 0;
  let secondarySlotCounter = 0;

  CANOPY_SLOTS.forEach((slot, idx) => {
    const halfW = Math.max(12, getTreeHalfWidthAtY(slot.y) - 14);
    const jitterX = Math.sin(idx * 2.1 + theme * 1.7) * 5;
    const jitterY = Math.cos(idx * 1.6 + theme) * 4;
    const x = TREE_CENTER_X + slot.xFrac * halfW + jitterX;
    const y = slot.y + jitterY;

    let kind: PlacedOrnament['kind'] = 'bauble';
    let color = '#c8202e';
    let accentColor = '#f5d27d';
    let pattern: PlacedOrnament['pattern'] = 'solid';
    let tilt: number | undefined;

    if (theme === 0) {
      // Klassisch Rot-Gold: ruby & gold baubles + velvet bows + golden pearls
      if (slot.role === 'accent' || slot.role === 'special') {
        kind = idx % 3 === 0 ? 'bow' : 'bauble';
        if (kind === 'bow') {
          color = '#b91f31';
          accentColor = '#f1cb6f';
          pattern = undefined;
        } else {
          color = '#d9a438';
          accentColor = '#fff4cc';
          pattern = idx % 2 === 0 ? 'star' : 'swirl';
        }
      } else if (slot.role === 'secondary') {
        kind = 'bauble';
        color = '#d9a438';
        accentColor = '#fff4cc';
        pattern = idx % 2 === 0 ? 'swirl' : 'solid';
      } else {
        kind = 'bauble';
        color = idx % 2 === 0 ? '#c8202e' : '#b21926';
        accentColor = idx % 3 === 0 ? '#fffaf2' : '#f5d27d';
        pattern = idx % 3 === 0 ? 'stripe' : 'star';
      }
    } else if (theme === 1) {
      // Glitzer & Lametta: warm gold, pearl & crimson baubles + 2 golden angels + lush Lametta
      if (slot.role === 'special' && idx < 18) {
        kind = 'angel';
        color = '#fff4dc';
        accentColor = '#f2cc70';
        pattern = undefined;
      } else if (slot.role === 'accent') {
        kind = idx % 2 === 0 ? 'bow' : 'bauble';
        color = kind === 'bow' ? '#b82132' : '#efeae2';
        accentColor = '#f1cb6f';
        pattern = kind === 'bow' ? undefined : 'frost';
      } else if (slot.role === 'secondary') {
        kind = 'bauble';
        color = '#efeae2';
        accentColor = '#d8a94a';
        pattern = 'star';
      } else {
        kind = 'bauble';
        color = idx % 2 === 0 ? '#d9a438' : '#c42230';
        accentColor = '#fff4cc';
        pattern = idx % 2 === 0 ? 'swirl' : 'solid';
      }
    } else if (theme === 2) {
      // Wald & Natur: pinecones, red winter berries, glossy apples, acorns & warm gold baubles
      if (slot.role === 'primary') {
        const natOrder: Array<'pinecone' | 'berries' | 'apple' | 'acorn'> = [
          'pinecone',
          'apple',
          'berries',
          'acorn',
        ];
        kind = natOrder[idx % natOrder.length];
        if (kind === 'pinecone') {
          color = '#7a4526';
          accentColor = '#d7ad82';
          tilt = (idx % 2 === 0 ? -1 : 1) * 0.12;
        } else if (kind === 'berries') {
          color = '#d91f2f';
          accentColor = '#f8d2c6';
          tilt = (idx % 2 === 0 ? 1 : -1) * 0.14;
        } else if (kind === 'apple') {
          color = '#d41f2d';
          accentColor = '#409e48';
          tilt = (idx % 2 === 0 ? -1 : 1) * 0.08;
        } else {
          color = '#b36b2c';
          accentColor = '#5e3920';
          tilt = (idx % 2 === 0 ? 1 : -1) * 0.12;
        }
        pattern = undefined;
      } else if (slot.role === 'accent' || slot.role === 'special') {
        kind = idx % 2 === 0 ? 'berries' : 'pinecone';
        color = kind === 'berries' ? '#d91f2f' : '#7a4526';
        accentColor = kind === 'berries' ? '#f8d2c6' : '#d7ad82';
        tilt = (idx % 2 === 0 ? -1 : 1) * 0.12;
        pattern = undefined;
      } else {
        kind = 'bauble';
        color = idx % 2 === 0 ? '#d9a438' : '#1f7453';
        accentColor = '#fff2c4';
        pattern = idx % 2 === 0 ? 'star' : 'solid';
      }
    } else if (theme === 3) {
      // Winterzauber: sapphire midnight-blue, pearl & silver-gold baubles + angels + fairy lights
      if (slot.role === 'special' && idx < 18) {
        kind = 'angel';
        color = '#fff4dc';
        accentColor = '#f2cc70';
        pattern = undefined;
      } else if (slot.role === 'accent') {
        kind = 'bauble';
        color = '#dfe6ef';
        accentColor = '#ffffff';
        pattern = 'frost';
      } else if (slot.role === 'secondary') {
        kind = 'bauble';
        color = '#efeae2';
        accentColor = '#d8a94a';
        pattern = 'star';
      } else {
        kind = 'bauble';
        color = idx % 2 === 0 ? '#25528d' : '#1e4273';
        accentColor = '#dbe9ff';
        pattern = idx % 2 === 0 ? 'frost' : 'swirl';
      }
    } else if (theme === 4) {
      // Zuckerstangen & Glöckchen: plush red metallic tinsel garland + candy canes, bells, hearts, stars & candy-stripe baubles
      if (slot.role === 'special') {
        kind = 'bell';
        color = '#f2c75a';
        accentColor = '#cf1e31';
        tilt = (specialSlotCounter % 2 === 0 ? -1 : 1) * 0.08;
        pattern = undefined;
        specialSlotCounter++;
      } else if (slot.role === 'accent') {
        if (accentSlotCounter % 2 === 0) {
          kind = 'candycane';
          color = '#d81b2c';
          accentColor = '#fffaf3';
          tilt = (accentSlotCounter % 4 === 0 ? -1 : 1) * 0.14;
        } else {
          kind = 'heart';
          color = '#cf1e31';
          accentColor = '#f2cf74';
          tilt = (accentSlotCounter % 4 === 1 ? 1 : -1) * 0.09;
        }
        pattern = undefined;
        accentSlotCounter++;
      } else if (slot.role === 'secondary') {
        const charmOrder: Array<'star' | 'candycane' | 'bell' | 'heart'> = [
          'star',
          'candycane',
          'star',
          'bell',
          'heart',
          'star',
          'candycane',
          'star',
        ];
        kind = charmOrder[secondarySlotCounter % charmOrder.length];
        if (kind === 'star') {
          const isSilver = secondarySlotCounter % 3 === 0;
          color = isSilver ? '#e8eef6' : '#f4cf6a';
          accentColor = isSilver ? '#ffffff' : '#fff2be';
          tilt = (secondarySlotCounter % 2 === 0 ? -1 : 1) * 0.1;
        } else if (kind === 'candycane') {
          color = '#d81b2c';
          accentColor = '#fffaf3';
          tilt = (secondarySlotCounter % 2 === 0 ? 1 : -1) * 0.15;
        } else if (kind === 'bell') {
          color = '#f2c75a';
          accentColor = '#cf1e31';
          tilt = -0.07;
        } else {
          color = '#cf1e31';
          accentColor = '#f2cf74';
          tilt = 0.08;
        }
        pattern = undefined;
        secondarySlotCounter++;
      } else {
        kind = 'bauble';
        if (idx % 3 === 0) {
          color = '#c81e2c';
          accentColor = '#fffaf2';
          pattern = 'stripe';
        } else if (idx % 3 === 1) {
          color = '#d9a438';
          accentColor = '#fff4cc';
          pattern = 'star';
        } else {
          color = '#efeae2';
          accentColor = '#c81e2c';
          pattern = 'swirl';
        }
      }
    } else {
      // Wichtel & Bärchen: storybook tree with gnomes, teddy bears, snowmen, charms & golden pearl garland
      if (slot.role === 'special') {
        const heroOrder: Array<'snowman' | 'gnome' | 'bear'> = ['snowman', 'gnome', 'bear'];
        kind = heroOrder[specialSlotCounter % heroOrder.length];
        if (kind === 'snowman') {
          color = '#f4f9fc';
          accentColor = '#e62336';
          tilt = -0.05;
        } else if (kind === 'gnome') {
          color = '#d11423';
          accentColor = '#ffffff';
          tilt = 0.06;
        } else {
          color = '#b57537';
          accentColor = '#f3cd92';
          tilt = -0.06;
        }
        pattern = undefined;
        specialSlotCounter++;
      } else if (slot.role === 'accent') {
        const accentOrder: Array<'star' | 'bear' | 'snowman' | 'heart' | 'gnome' | 'bell'> = [
          'star',
          'bear',
          'snowman',
          'heart',
          'gnome',
          'bell',
        ];
        kind = accentOrder[accentSlotCounter % accentOrder.length];
        if (kind === 'bear') {
          color = '#b57537';
          accentColor = '#f3cd92';
          tilt = 0.06;
        } else if (kind === 'snowman') {
          color = '#f4f9fc';
          accentColor = '#e62336';
          tilt = -0.06;
        } else if (kind === 'gnome') {
          color = '#d11423';
          accentColor = '#ffffff';
          tilt = 0.07;
        } else if (kind === 'heart') {
          color = '#cf1e31';
          accentColor = '#f2cf74';
          tilt = -0.08;
        } else if (kind === 'bell') {
          color = '#f2c75a';
          accentColor = '#cf1e31';
          tilt = 0.08;
        } else {
          color = '#f4cf6a';
          accentColor = '#fff2be';
          tilt = 0.09;
        }
        pattern = undefined;
        accentSlotCounter++;
      } else if (slot.role === 'secondary') {
        const charmOrder: Array<'star' | 'heart' | 'bell' | 'candycane'> = [
          'star',
          'heart',
          'bell',
          'candycane',
        ];
        kind = charmOrder[secondarySlotCounter % charmOrder.length];
        if (kind === 'star') {
          const isSilver = secondarySlotCounter % 4 === 0;
          color = isSilver ? '#e8eef6' : '#f4cf6a';
          accentColor = isSilver ? '#ffffff' : '#fff2be';
          tilt = -0.09;
        } else if (kind === 'heart') {
          color = '#cf1e31';
          accentColor = '#f2cf74';
          tilt = 0.08;
        } else if (kind === 'bell') {
          color = '#f2c75a';
          accentColor = '#cf1e31';
          tilt = -0.07;
        } else {
          color = '#d81b2c';
          accentColor = '#fffaf3';
          tilt = 0.13;
        }
        pattern = undefined;
        secondarySlotCounter++;
      } else {
        kind = 'bauble';
        const paletteMod = idx % 4;
        if (paletteMod === 0) {
          color = '#c8202e';
          accentColor = '#f5d27d';
          pattern = 'star';
        } else if (paletteMod === 1) {
          color = '#d9a438';
          accentColor = '#fff4cc';
          pattern = 'swirl';
        } else if (paletteMod === 2) {
          color = '#1f7453';
          accentColor = '#f5d27d';
          pattern = 'star';
        } else {
          color = '#efeae2';
          accentColor = '#d8a94a';
          pattern = 'frost';
        }
      }
    }

    ornaments.push({
      id: `magic-${theme}-${idx}-${now}`,
      kind,
      x,
      y,
      color,
      accentColor,
      scale: 0.94 + ((idx * 7) % 5) * 0.04,
      placedAt: now + idx * 24,
      swingDir: idx % 2 === 0 ? 1 : -1,
      tilt,
      pattern,
    });
  });

  GIFT_SLOTS.forEach((slot, idx) => {
    const clamped = clampGiftPosition(slot.x, slot.y);
    const style = GIFT_STYLES[giftStyleIndices[idx % giftStyleIndices.length]];
    gifts.push({
      id: `magic-gift-${theme}-${idx}-${now}`,
      x: clamped.x,
      y: clamped.y,
      width: slot.w,
      height: slot.h,
      boxColor: style.boxColor,
      ribbonColor: style.ribbonColor,
      pattern: style.pattern,
      placedAt: now + 260 + idx * 75,
    });
  });

  return {
    themeIndex: theme as 0 | 1 | 2 | 3 | 4 | 5,
    styleLabel,
    ornaments,
    gifts,
    garlandStyle,
  };
}
