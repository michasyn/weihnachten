import { createInitialCandles, getTreeHalfWidthAtY, TREE_CENTER_X } from './treeData';

/**
 * High-resolution dual-layer offscreen cache for the finely-needled
 * realistic spruce Christmas tree shaped closely after the reference silhouette:
 * - Slender tapering crown leader under the 3D star
 * - Distinct airy, upward-sweeping curved bough arms with forked sub-twigs
 * - Lush rounded evergreen fan skirt completely concealing the trunk
 * - Dual layers (`nightCanvas` & `litCanvas`) for smooth dark-night -> vibrant-green candle lighting
 */
export interface RealisticTreeCache {
  nightCanvas: HTMLCanvasElement;
  litCanvas: HTMLCanvasElement;
  /** 1:1 stage-resolution alpha occupancy mask derived directly from the rendered spruce needles */
  foliageMask: Uint8Array;
  originX: number;
  originY: number;
  width: number;
  height: number;
}

interface SprucePalette {
  coreDarkRgb: [number, number, number];
  coreMidRgb: [number, number, number];
  coreSoftRgb: [number, number, number];
  trunkDarkRgb: [number, number, number];
  trunkMidRgb: [number, number, number];
  trunkLightRgb: [number, number, number];
  stem: string;
  shadowNeedle: string;
  deepNeedle: string;
  midNeedle: string;
  brightNeedle: string;
  tipNeedle: string;
}

const NIGHT_PALETTE: SprucePalette = {
  coreDarkRgb: [6, 32, 15],
  coreMidRgb: [12, 50, 23],
  coreSoftRgb: [20, 68, 31],
  trunkDarkRgb: [32, 20, 13],
  trunkMidRgb: [56, 35, 21],
  trunkLightRgb: [82, 53, 32],
  stem: '#102116',
  shadowNeedle: '#04160e',
  deepNeedle: '#082618',
  midNeedle: '#103b25',
  brightNeedle: '#1c5638',
  tipNeedle: '#347755',
};

const LIT_PALETTE: SprucePalette = {
  coreDarkRgb: [10, 44, 12],
  coreMidRgb: [18, 68, 18],
  coreSoftRgb: [30, 90, 26],
  trunkDarkRgb: [46, 26, 13],
  trunkMidRgb: [80, 47, 23],
  trunkLightRgb: [118, 71, 35],
  stem: '#241e0e',
  shadowNeedle: '#0b2d0b',
  deepNeedle: '#154c12',
  midNeedle: '#27741e',
  brightNeedle: '#4ea32e',
  tipNeedle: '#88cf4e',
};

const TREE_BOX_X = 8;
const TREE_BOX_Y = 98;
const TREE_BOX_W = 384;
const TREE_BOX_H = 486;
const SUPERSAMPLE = 2.5;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedTree: RealisticTreeCache | null = null;

function buildFoliageMask(sourceCanvas: HTMLCanvasElement): Uint8Array {
  const mask = new Uint8Array(TREE_BOX_W * TREE_BOX_H);
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return mask;

  try {
    const srcW = sourceCanvas.width;
    const srcH = sourceCanvas.height;
    const data = ctx.getImageData(0, 0, srcW, srcH).data;

    for (let ly = 0; ly < TREE_BOX_H; ly++) {
      const sy0 = Math.max(0, Math.floor(ly * SUPERSAMPLE));
      const sy1 = Math.min(srcH - 1, Math.ceil((ly + 1) * SUPERSAMPLE) - 1);
      const rowOffset = ly * TREE_BOX_W;

      for (let lx = 0; lx < TREE_BOX_W; lx++) {
        const sx0 = Math.max(0, Math.floor(lx * SUPERSAMPLE));
        const sx1 = Math.min(srcW - 1, Math.ceil((lx + 1) * SUPERSAMPLE) - 1);
        let maxAlpha = 0;

        for (let sy = sy0; sy <= sy1; sy++) {
          const base = sy * srcW;
          for (let sx = sx0; sx <= sx1; sx++) {
            const a = data[(base + sx) * 4 + 3];
            if (a > maxAlpha) maxAlpha = a;
          }
        }
        mask[rowOffset + lx] = maxAlpha;
      }
    }
  } catch {
    // Keep empty mask if image data readout is ever unavailable
  }

  return mask;
}

export function getRealisticTreeCache(): RealisticTreeCache {
  if (cachedTree) return cachedTree;

  const nightCanvas = buildTreeLayer(NIGHT_PALETTE);
  const litCanvas = buildTreeLayer(LIT_PALETTE);
  const foliageMask = buildFoliageMask(nightCanvas);

  cachedTree = {
    nightCanvas,
    litCanvas,
    foliageMask,
    originX: TREE_BOX_X,
    originY: TREE_BOX_Y,
    width: TREE_BOX_W,
    height: TREE_BOX_H,
  };
  return cachedTree;
}

const DEFAULT_BRANCH_TOLERANCE = 14;

/** Precomputed integer search offsets sorted by ascending Euclidean distance for fast concentric snapping */
const SNAP_OFFSETS: Array<{ dx: number; dy: number; dist: number }> = (() => {
  const offsets: Array<{ dx: number; dy: number; dist: number }> = [];
  const maxR = 20;
  for (let dy = -maxR; dy <= maxR; dy++) {
    for (let dx = -maxR; dx <= maxR; dx++) {
      const distSq = dx * dx + dy * dy;
      if (distSq > 0 && distSq <= maxR * maxR) {
        offsets.push({ dx, dy, dist: Math.sqrt(distSq) });
      }
    }
  }
  offsets.sort((a, b) => a.dist - b.dist);
  return offsets;
})();

function sampleFoliageAlpha(cache: RealisticTreeCache, stageX: number, stageY: number): number {
  const lx = Math.round(stageX) - cache.originX;
  const ly = Math.round(stageY) - cache.originY;
  if (lx < 0 || lx >= cache.width || ly < 0 || ly >= cache.height) return 0;
  return cache.foliageMask[ly * cache.width + lx];
}

export interface TreeDecorationHit {
  x: number;
  y: number;
  snapped: boolean;
}

/**
 * Checks whether a virtual stage coordinate hits any actual rendered spruce branch or protruding tip.
 * - Direct hits on pine needles place the ornament exactly where tapped.
 * - Near-misses within `toleranceRadius` gently snap the ornament onto the nearest branch needles.
 * - Taps clearly outside the branches return `null`.
 */
export function resolveTreeDecorationPoint(
  x: number,
  y: number,
  toleranceRadius = DEFAULT_BRANCH_TOLERANCE
): TreeDecorationHit | null {
  const cache = getRealisticTreeCache();

  // Fast bounding-box rejection (also prevents placing ornaments above the spire tip)
  if (
    x < cache.originX - toleranceRadius ||
    x > cache.originX + cache.width + toleranceRadius ||
    y < 108 ||
    y > cache.originY + cache.height + toleranceRadius
  ) {
    return null;
  }

  // 1. Direct branch hit (including tiny 1px needle gaps inside a twig)
  if (
    sampleFoliageAlpha(cache, x, y) >= 38 ||
    sampleFoliageAlpha(cache, x - 1, y) >= 58 ||
    sampleFoliageAlpha(cache, x + 1, y) >= 58 ||
    sampleFoliageAlpha(cache, x, y - 1) >= 58 ||
    sampleFoliageAlpha(cache, x, y + 1) >= 58
  ) {
    return { x, y, snapped: false };
  }

  // 2. Finger-tolerance concentric search: gently pull near-misses onto the nearest branch tip
  const clampedTol = Math.min(20, Math.max(1, toleranceRadius));
  for (let i = 0; i < SNAP_OFFSETS.length; i++) {
    const off = SNAP_OFFSETS[i];
    if (off.dist > clampedTol) break;

    const hitX = x + off.dx;
    const hitY = y + off.dy;
    if (hitY < 108) continue;

    if (sampleFoliageAlpha(cache, hitX, hitY) >= 52) {
      // Gently tuck 2.5 stage units inward along the snap vector if solid needles exist there,
      // so ornaments visually hug the twig instead of balancing on a 1px outer needle tip
      const ux = off.dx / off.dist;
      const uy = off.dy / off.dist;
      const tuckX = hitX + ux * 2.5;
      const tuckY = hitY + uy * 2.5;

      if (tuckY >= 108 && sampleFoliageAlpha(cache, tuckX, tuckY) >= 78) {
        return { x: tuckX, y: tuckY, snapped: true };
      }
      return { x: hitX, y: hitY, snapped: true };
    }
  }

  return null;
}

interface MajorArmSpec {
  /** Side: -1 = left, 1 = right */
  side: -1 | 1;
  /** Origin Y near the inner spine */
  yStart: number;
  /** Reach outward from center X */
  reachX: number;
  /** Upward sweep at tip (negative = sweeps up, positive = dips gently down) */
  tipDy: number;
  /** Curvature bow (positive = sags gracefully in middle then swoops up like a real spruce arm!) */
  sag: number;
  /** Secondary twig count branching off the arm */
  twigs: number;
  /** Needle fullness multiplier */
  scale: number;
}

/**
 * Hand-sculpted silhouette arms carefully traced from the reference spruce tree:
 * slender spire at top, 9-10 lively asymmetric upward-curving arms per side with
 * crisp open sky notches between them, flaring cleanly into the wide bottom tier.
 */
const OUTER_ARMS: MajorArmSpec[] = [
  // Crown tight upward shoots hugging the spire tip
  { side: -1, yStart: 158, reachX: 28, tipDy: -22, sag: 5, twigs: 1, scale: 0.72 },
  { side: 1, yStart: 162, reachX: 29, tipDy: -22, sag: 5, twigs: 1, scale: 0.72 },

  // Tier 2 (upper slender cone)
  { side: -1, yStart: 192, reachX: 48, tipDy: -22, sag: 8, twigs: 2, scale: 0.78 },
  { side: 1, yStart: 198, reachX: 52, tipDy: -20, sag: 9, twigs: 2, scale: 0.8 },

  // Tier 3 (graceful protruding arms)
  { side: -1, yStart: 232, reachX: 70, tipDy: -20, sag: 12, twigs: 2, scale: 0.84 },
  { side: 1, yStart: 238, reachX: 74, tipDy: -18, sag: 12, twigs: 2, scale: 0.85 },

  // Tier 4
  { side: -1, yStart: 274, reachX: 90, tipDy: -16, sag: 14, twigs: 3, scale: 0.88 },
  { side: 1, yStart: 282, reachX: 96, tipDy: -18, sag: 15, twigs: 3, scale: 0.9 },

  // Tier 5 (airy indentation then strong mid-tree outward arm)
  { side: -1, yStart: 318, reachX: 108, tipDy: -16, sag: 16, twigs: 3, scale: 0.92 },
  { side: 1, yStart: 326, reachX: 112, tipDy: -14, sag: 16, twigs: 3, scale: 0.92 },

  // Tier 6
  { side: -1, yStart: 364, reachX: 128, tipDy: -16, sag: 19, twigs: 3, scale: 0.96 },
  { side: 1, yStart: 372, reachX: 126, tipDy: -15, sag: 18, twigs: 3, scale: 0.96 },

  // Tier 7 (prominent upturned lower-mid wings)
  { side: -1, yStart: 410, reachX: 144, tipDy: -15, sag: 20, twigs: 3, scale: 1.0 },
  { side: 1, yStart: 416, reachX: 146, tipDy: -14, sag: 20, twigs: 3, scale: 1.0 },

  // Tier 8 (wide lower sweep)
  { side: -1, yStart: 454, reachX: 162, tipDy: -12, sag: 22, twigs: 4, scale: 1.04 },
  { side: 1, yStart: 460, reachX: 158, tipDy: -12, sag: 22, twigs: 4, scale: 1.04 },

  // Tier 9 (widest signature bottom wings curving subtly upward at very tips!)
  { side: -1, yStart: 496, reachX: 174, tipDy: -4, sag: 24, twigs: 4, scale: 1.08 },
  { side: 1, yStart: 500, reachX: 176, tipDy: -6, sag: 24, twigs: 4, scale: 1.08 },

  // Lower-outer rounded shoulder arms curving gently outward-downward into the rounded skirt
  { side: -1, yStart: 516, reachX: 156, tipDy: 14, sag: 18, twigs: 3, scale: 1.02 },
  { side: 1, yStart: 518, reachX: 158, tipDy: 14, sag: 18, twigs: 3, scale: 1.02 },
];

function buildTreeLayer(palette: SprucePalette): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(TREE_BOX_W * SUPERSAMPLE);
  canvas.height = Math.round(TREE_BOX_H * SUPERSAMPLE);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.scale(SUPERSAMPLE, SUPERSAMPLE);
  ctx.translate(-TREE_BOX_X, -TREE_BOX_Y);

  const rand = mulberry32(25122026);

  // 1. Painterly shadow-bough core composed of layered, semi-transparent tilted ellipses
  //    echoing the impressionistic winter-forest brushwork (replaces the flat dark triangle)
  drawPainterlyShadowBoughs(ctx, palette, rand);

  // 2. Back shadow pass of all major outer upward-curving arms (creates lush 3D depth)
  for (const arm of OUTER_ARMS) {
    drawCurvedMajorArm(ctx, arm, palette, rand, true);
  }

  // 3. Rounded bottom fan skirt (completely concealing the trunk, dipping to a soft pointed spruce hem!)
  const skirtFronds = [
    { startX: -88, startY: 510, endX: -128, endY: 546, sag: 12, scale: 0.98 },
    { startX: -68, startY: 516, endX: -98, endY: 554, sag: 10, scale: 0.96 },
    { startX: -48, startY: 520, endX: -66, endY: 558, sag: 8, scale: 0.95 },
    { startX: -26, startY: 522, endX: -36, endY: 562, sag: 6, scale: 0.95 },
    { startX: 0, startY: 518, endX: 0, endY: 568, sag: 0, scale: 1.0 }, // Center bottom tip
    { startX: 26, startY: 522, endX: 36, endY: 562, sag: 6, scale: 0.95 },
    { startX: 48, startY: 520, endX: 66, endY: 558, sag: 8, scale: 0.95 },
    { startX: 68, startY: 516, endX: 98, endY: 554, sag: 10, scale: 0.96 },
    { startX: 88, startY: 510, endX: 128, endY: 546, sag: 12, scale: 0.98 },
  ];

  for (const sf of skirtFronds) {
    const x0 = TREE_CENTER_X + sf.startX;
    const y0 = sf.startY;
    const x2 = TREE_CENTER_X + sf.endX;
    const y2 = sf.endY;
    const cx = (x0 + x2) * 0.5;
    const cy = (y0 + y2) * 0.5 + sf.sag;
    drawCurvedSpruceBough(ctx, x0, y0 + 3, cx, cy + 3, x2, y2 + 2, palette, rand, sf.scale, true);
    drawCurvedSpruceBough(ctx, x0, y0, cx, cy, x2, y2, palette, rand, sf.scale, false);
  }

  // 4. Primary sunlit/vibrant pass of all sculpted upward-sweeping outer arms (bottom to top)
  for (let i = OUTER_ARMS.length - 1; i >= 0; i--) {
    drawCurvedMajorArm(ctx, OUTER_ARMS[i], palette, rand, false);
  }

  // 5. Lush overlapping interior forward-facing spruce fronds filling the body with natural needle depth
  const innerRows = 16;
  for (let r = innerRows - 1; r >= 0; r--) {
    const prog = r / (innerRows - 1);
    const rowY = 162 + prog * 366;
    const innerSpan = getTreeHalfWidthAtY(rowY) * 0.62;
    const tufts = Math.max(2, Math.round(2 + prog * 5));

    for (let j = 0; j < tufts; j++) {
      const u = tufts === 1 ? 0 : (j / (tufts - 1)) * 2 - 1;
      const x0 = TREE_CENTER_X + u * innerSpan * 0.62 + (rand() - 0.5) * 10;
      const y0 = rowY + (rand() - 0.5) * 8;
      const reach = (20 + prog * 26 + rand() * 10) * (0.85 + Math.abs(u) * 0.2);
      const side = u === 0 ? (rand() < 0.5 ? -1 : 1) : Math.sign(u);

      // Gentle upward-arching interior tufts so needle grain matches the outer boughs
      const x2 = x0 + side * reach * (0.55 + Math.abs(u) * 0.45);
      const y2 = y0 + (6 - prog * 4) + (rand() - 0.5) * 14;
      const cx = (x0 + x2) * 0.5;
      const cy = Math.max(y0, y2) + 7 + prog * 5;

      drawCurvedSpruceBough(
        ctx,
        x0,
        y0 + 3,
        cx,
        cy + 3,
        x2,
        y2 + 3,
        palette,
        rand,
        0.74 + prog * 0.24,
        true
      );
      drawCurvedSpruceBough(
        ctx,
        x0,
        y0,
        cx,
        cy,
        x2,
        y2,
        palette,
        rand,
        0.78 + prog * 0.26,
        false
      );
    }
  }

  // 6. Dedicated cozy spruce pads directly beneath each of the 12 unchanged candle positions
  //    so every brass candle holder rests visibly on dense pine needles
  const candles = createInitialCandles();
  for (const c of candles) {
    const side = c.x < TREE_CENTER_X ? -1 : c.x > TREE_CENTER_X ? 1 : 0;
    const x0 = c.x - side * 16;
    const y0 = c.y + 4;
    const x2 = c.x + (side === 0 ? 14 : side * 18);
    const y2 = c.y + 1;
    const cx = c.x;
    const cy = c.y + 9;
    drawCurvedSpruceBough(ctx, x0, y0 + 2, cx, cy + 2, x2, y2 + 2, palette, rand, 0.82, true);
    drawCurvedSpruceBough(ctx, x0, y0, cx, cy, x2, y2, palette, rand, 0.85, false);
    if (side === 0) {
      drawCurvedSpruceBough(ctx, c.x + 14, y0, c.x, cy, c.x - 16, y2, palette, rand, 0.82, false);
    }
  }

  // 7. Crisp slender vertical spruce spire leader rising right up into the star socket
  drawCurvedSpruceBough(
    ctx,
    TREE_CENTER_X,
    158,
    TREE_CENTER_X,
    134,
    TREE_CENTER_X,
    110,
    palette,
    rand,
    0.84,
    false
  );
  // Twin delicate upward-hugging crown twigs flanking the vertical spire (as in reference!)
  drawCurvedSpruceBough(
    ctx,
    TREE_CENTER_X - 2,
    160,
    TREE_CENTER_X - 11,
    144,
    TREE_CENTER_X - 17,
    126,
    palette,
    rand,
    0.72,
    false
  );
  drawCurvedSpruceBough(
    ctx,
    TREE_CENTER_X + 2,
    160,
    TREE_CENTER_X + 11,
    144,
    TREE_CENTER_X + 17,
    126,
    palette,
    rand,
    0.72,
    false
  );

  ctx.restore();
  return canvas;
}

/**
 * Paints the interior recessed shadow foliage using overlapping, semi-transparent
 * painterly ellipses in the same impressionistic style as the winter horizon forest.
 * Keeps the restrained dark evergreen palette and airy feel while dissolving any hard edges.
 */
function drawPainterlyShadowBoughs(
  ctx: CanvasRenderingContext2D,
  palette: SprucePalette,
  rand: () => number
): void {
  const rgba = (rgb: [number, number, number], a: number) =>
    `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(3)})`;

  const topY = 146;
  const bottomY = 532;
  const spanY = bottomY - topY;

  // Pass A: Deeper, broader recessed shadow-bough ellipses forming organic core volume
  const backDabs = 160;
  for (let i = 0; i < backDabs; i++) {
    // Slightly denser toward the wider lower tiers (power curve keeps crown slender & airy)
    const frac = Math.pow(i / (backDabs - 1), 0.78);
    const y = topY + frac * spanY + (rand() - 0.5) * 14;
    const maxSpread = getTreeHalfWidthAtY(y) * (0.44 + rand() * 0.16);
    const dx = (rand() * 2 - 1) * maxSpread;
    const x = TREE_CENTER_X + dx;

    const rx = (8.5 + rand() * 14.5) * (0.4 + frac * 0.78);
    const ry = rx * (0.34 + rand() * 0.3);
    const side = dx >= 0 ? 1 : -1;
    const tilt = side * (0.14 + rand() * 0.38) * (rand() < 0.18 ? -0.45 : 1);

    const tone = rand();
    const alpha = tone < 0.55 ? 0.72 + rand() * 0.22 : 0.62 + rand() * 0.24;
    ctx.fillStyle = tone < 0.55 ? rgba(palette.coreDarkRgb, alpha) : rgba(palette.coreMidRgb, alpha);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pass B: Slightly smaller dappled dark-green shadow-bough strokes sweeping gently outward
  //         so the tree interior feels textured and painterly without adding heavy density
  const midDabs = 185;
  for (let i = 0; i < midDabs; i++) {
    const frac = Math.pow(i / (midDabs - 1), 0.82);
    const y = topY + 6 + frac * (spanY - 8) + (rand() - 0.5) * 12;
    const maxSpread = getTreeHalfWidthAtY(y) * (0.5 + rand() * 0.14);
    const dx = (rand() * 2 - 1) * maxSpread;
    const x = TREE_CENTER_X + dx;

    const rx = (6.0 + rand() * 11.0) * (0.38 + frac * 0.72);
    const ry = rx * (0.3 + rand() * 0.32);
    const side = dx >= 0 ? 1 : -1;
    const tilt = side * (0.18 + rand() * 0.42);

    const tone = rand();
    if (tone < 0.38) {
      ctx.fillStyle = rgba(palette.coreDarkRgb, 0.64 + rand() * 0.24);
    } else if (tone < 0.76) {
      ctx.fillStyle = rgba(palette.coreMidRgb, 0.56 + rand() * 0.24);
    } else {
      ctx.fillStyle = rgba(palette.coreSoftRgb, 0.46 + rand() * 0.22);
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pass C: Balanced painterly brown bark ellipses tapering down the center spine
  //         to suggest a natural spruce trunk peeking gently between the boughs
  const trunkTopY = 164;
  const trunkBottomY = 530;
  const trunkSpanY = trunkBottomY - trunkTopY;
  const trunkDabs = 78;

  for (let i = 0; i < trunkDabs; i++) {
    const frac = i / (trunkDabs - 1); // 0 = upper trunk, 1 = natural lower base
    const y = trunkTopY + frac * trunkSpanY + (rand() - 0.5) * 8.5;
    const halfTrunkW = 3.0 + Math.pow(frac, 1.02) * 12.8;
    const dx = (rand() * 2 - 1) * halfTrunkW * 0.68;
    const x = TREE_CENTER_X + dx;

    // Vertically elongated painterly bark strokes
    const rx = (2.9 + rand() * 3.8) * (0.55 + frac * 0.97);
    const ry = (7.2 + rand() * 9.2) * (0.66 + frac * 0.68);
    const tilt = (rand() - 0.5) * 0.21;

    const tone = rand();
    if (tone < 0.42) {
      ctx.fillStyle = rgba(palette.trunkDarkRgb, 0.67 + rand() * 0.22);
    } else if (tone < 0.8) {
      ctx.fillStyle = rgba(palette.trunkMidRgb, 0.57 + rand() * 0.23);
    } else {
      ctx.fillStyle = rgba(palette.trunkLightRgb, 0.4 + rand() * 0.22);
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Paints one sculpted upward-curving major spruce bough arm plus its natural forked sub-twigs
 */
function drawCurvedMajorArm(
  ctx: CanvasRenderingContext2D,
  arm: MajorArmSpec,
  palette: SprucePalette,
  rand: () => number,
  isShadowPass: boolean
): void {
  const jitterY = isShadowPass ? 5 : 0;
  const x0 = TREE_CENTER_X + arm.side * 6;
  const y0 = arm.yStart + jitterY;
  const x2 = TREE_CENTER_X + arm.side * (arm.reachX + (isShadowPass ? -4 : 0));
  const y2 = arm.yStart + arm.tipDy + jitterY;

  // Control point dips softly in the middle so the arm swoops gracefully UPWARD toward its tip
  const cx = x0 + (x2 - x0) * 0.56;
  const cy = Math.max(y0, y2) + arm.sag;

  drawCurvedSpruceBough(ctx, x0, y0, cx, cy, x2, y2, palette, rand, arm.scale, isShadowPass);

  // Forked lateral spruce sub-twigs creating the airy, organic multi-tip silhouette of the reference
  for (let k = 0; k < arm.twigs; k++) {
    const u = 0.34 + (k / Math.max(1, arm.twigs)) * 0.44;
    const inv = 1 - u;
    const bx = inv * inv * x0 + 2 * inv * u * cx + u * u * x2;
    const by = inv * inv * y0 + 2 * inv * u * cy + u * u * y2;

    // Tangent direction along the main bough curve
    const tx = 2 * inv * (cx - x0) + 2 * u * (x2 - cx);
    const ty = 2 * inv * (cy - y0) + 2 * u * (y2 - cy);
    const baseAngle = Math.atan2(ty, tx);

    // Alternate slight upward & outward-lower fork angles
    const forkDir = k % 2 === 0 ? -1 : 1;
    const twigAngle = baseAngle + forkDir * arm.side * (0.36 + (rand() - 0.5) * 0.14);
    const twigLen = (18 + arm.reachX * 0.16) * (1 - u * 0.32);

    const ex = bx + Math.cos(twigAngle) * twigLen;
    const ey = by + Math.sin(twigAngle) * twigLen - 3; // slight upward lift at twig tip
    const tcx = (bx + ex) * 0.5;
    const tcy = (by + ey) * 0.5 + 4;

    drawCurvedSpruceBough(
      ctx,
      bx,
      by,
      tcx,
      tcy,
      ex,
      ey,
      palette,
      rand,
      arm.scale * 0.84,
      isShadowPass
    );
  }
}

/**
 * Paints a finely-needled spruce bough along a smooth quadratic Bézier curve (x0,y0 -> cx,cy -> x2,y2)
 * with dense directional pine needles and crisp bright sunlit tips.
 */
function drawCurvedSpruceBough(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  palette: SprucePalette,
  rand: () => number,
  densityScale: number,
  isShadowPass: boolean
): void {
  const approxLen =
    Math.hypot(cx - x0, cy - y0) + Math.hypot(x2 - cx, y2 - cy);
  if (approxLen < 4) return;

  ctx.save();
  ctx.lineCap = 'round';

  // Subtle dark woody spine hidden within the needles
  ctx.strokeStyle = palette.stem;
  ctx.lineWidth = Math.max(1.0, 1.55 * densityScale);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();

  const steps = Math.max(9, Math.round(approxLen * 0.62));
  const needleBaseLen = 6.2 + densityScale * 3.4;

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const inv = 1 - u;
    const px = inv * inv * x0 + 2 * inv * u * cx + u * u * x2;
    const py = inv * inv * y0 + 2 * inv * u * cy + u * u * y2;

    const tx = 2 * inv * (cx - x0) + 2 * u * (x2 - cx);
    const ty = 2 * inv * (cy - y0) + 2 * u * (y2 - cy);
    const tangentAngle = Math.atan2(ty, tx);

    // Taper smoothly at the base and into a crisp pointed evergreen tip
    const taper = u < 0.14 ? 0.62 + u * 2.6 : 1 - Math.pow(u, 2.0) * 0.52;
    const nLen = needleBaseLen * taper * (0.82 + rand() * 0.34);

    for (const side of [-1, 1]) {
      // Spruce needles sweep forward along the shoot at ~30°–55°
      const splay = side * (0.52 + (1 - u) * 0.34 + (rand() - 0.5) * 0.16);
      const nAng = tangentAngle + splay;
      const nx = px + Math.cos(nAng) * nLen;
      const ny = py + Math.sin(nAng) * nLen;

      if (isShadowPass) {
        ctx.strokeStyle = rand() > 0.45 ? palette.shadowNeedle : palette.deepNeedle;
        ctx.lineWidth = 1.3;
      } else {
        const pick = rand() + u * 0.48;
        if (pick > 1.08) {
          ctx.strokeStyle = palette.tipNeedle;
          ctx.lineWidth = 0.88;
        } else if (pick > 0.72) {
          ctx.strokeStyle = palette.brightNeedle;
          ctx.lineWidth = 1.02;
        } else if (pick > 0.32) {
          ctx.strokeStyle = palette.midNeedle;
          ctx.lineWidth = 1.12;
        } else {
          ctx.strokeStyle = palette.deepNeedle;
          ctx.lineWidth = 1.18;
        }
      }

      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
    }
  }

  // Feathery bright needle rosette fanning cleanly at the branch tip
  if (!isShadowPass) {
    const tipAngle = Math.atan2(y2 - cy, x2 - cx);
    for (let k = -2; k <= 2; k++) {
      const a = tipAngle + k * 0.27 + (rand() - 0.5) * 0.08;
      const len = (5.0 + rand() * 3.2) * densityScale;
      ctx.strokeStyle = Math.abs(k) <= 1 ? palette.tipNeedle : palette.brightNeedle;
      ctx.lineWidth = 0.88;
      ctx.beginPath();
      ctx.moveTo(x2 - Math.cos(tipAngle) * 1.5, y2 - Math.sin(tipAngle) * 1.5);
      ctx.lineTo(x2 + Math.cos(a) * len, y2 + Math.sin(a) * len);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws the realistic finely-needled spruce tree blending seamlessly from deep
 * nocturnal pine green into vibrant emerald spruce green as candles are lit.
 */
export function drawRealisticSpruceTree(
  ctx: CanvasRenderingContext2D,
  warmth: number
): void {
  const cache = getRealisticTreeCache();
  ctx.save();

  // Base nocturnal evergreen spruce
  ctx.drawImage(
    cache.nightCanvas,
    cache.originX,
    cache.originY,
    cache.width,
    cache.height
  );

  // Smoothly illuminate into vibrant sunlit emerald green as candles & star turn on
  if (warmth > 0.005) {
    const litAlpha = Math.max(0, Math.min(1, Math.pow(warmth, 0.76)));
    ctx.globalAlpha = litAlpha;
    ctx.drawImage(
      cache.litCanvas,
      cache.originX,
      cache.originY,
      cache.width,
      cache.height
    );
  }

  ctx.restore();
}

let cachedCharredTree: HTMLCanvasElement | null = null;

function buildCharredTreeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(TREE_BOX_W * SUPERSAMPLE);
  canvas.height = Math.round(TREE_BOX_H * SUPERSAMPLE);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.scale(SUPERSAMPLE, SUPERSAMPLE);
  ctx.translate(-TREE_BOX_X, -TREE_BOX_Y);

  const rand = mulberry32(99122026);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Charred central wooden spruce trunk tapering cleanly from snow base up to bare spire tip
  const trunkGrad = ctx.createLinearGradient(TREE_CENTER_X - 11, 118, TREE_CENTER_X + 11, 565);
  trunkGrad.addColorStop(0, '#2a272a');
  trunkGrad.addColorStop(0.42, '#141215');
  trunkGrad.addColorStop(0.75, '#0b0a0d');
  trunkGrad.addColorStop(1, '#1e1b20');
  ctx.fillStyle = trunkGrad;
  ctx.beginPath();
  ctx.moveTo(TREE_CENTER_X - 1.4, 114);
  ctx.lineTo(TREE_CENTER_X + 1.4, 114);
  ctx.quadraticCurveTo(TREE_CENTER_X + 5.5, 340, TREE_CENTER_X + 10.5, 566);
  ctx.quadraticCurveTo(TREE_CENTER_X, 571, TREE_CENTER_X - 10.5, 566);
  ctx.quadraticCurveTo(TREE_CENTER_X - 5.5, 340, TREE_CENTER_X - 1.4, 114);
  ctx.closePath();
  ctx.fill();

  // Subtle silvery-ash moonlight highlight along left trunk edge so it reads against midnight sky
  ctx.strokeStyle = 'rgba(138, 152, 178, 0.34)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(TREE_CENTER_X - 1.3, 120);
  ctx.quadraticCurveTo(TREE_CENTER_X - 5.1, 340, TREE_CENTER_X - 9.2, 560);
  ctx.stroke();

  // 2. Helper for drawing a gnarled bare charred branch with forked twigs & ashy moonlit rim
  const drawBareLimb = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x2: number,
    y2: number,
    baseWidth: number,
    twigCount: number,
    side: -1 | 1
  ) => {
    // Moonlight ash rim slightly above/offset so every bare twig stands out starkly against night sky
    ctx.strokeStyle = 'rgba(142, 156, 180, 0.28)';
    ctx.lineWidth = Math.max(1.0, baseWidth * 0.65);
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 0.75);
    ctx.quadraticCurveTo(cx, cy - 0.75, x2, y2 - 0.75);
    ctx.stroke();

    // Tapering dark charcoal core limb drawn in 4 smooth segments for organic thickness taper
    const segs = 4;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs;
      const u1 = (s + 1) / segs;
      const inv0 = 1 - u0;
      const inv1 = 1 - u1;
      const sx0 = inv0 * inv0 * x0 + 2 * inv0 * u0 * cx + u0 * u0 * x2;
      const sy0 = inv0 * inv0 * y0 + 2 * inv0 * u0 * cy + u0 * u0 * y2;
      const sx1 = inv1 * inv1 * x0 + 2 * inv1 * u1 * cx + u1 * u1 * x2;
      const sy1 = inv1 * inv1 * y0 + 2 * inv1 * u1 * cy + u1 * u1 * y2;

      ctx.strokeStyle = s === segs - 1 ? '#231f24' : '#110f13';
      ctx.lineWidth = Math.max(1.05, baseWidth * (1 - u0 * 0.72));
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sx1, sy1);
      ctx.stroke();
    }

    // Bare forked charred side twigs (no needles!)
    for (let k = 0; k < twigCount; k++) {
      const u = 0.28 + (k / Math.max(1, twigCount)) * 0.56 + (rand() - 0.5) * 0.06;
      const inv = 1 - u;
      const bx = inv * inv * x0 + 2 * inv * u * cx + u * u * x2;
      const by = inv * inv * y0 + 2 * inv * u * cy + u * u * y2;
      const tx = 2 * inv * (cx - x0) + 2 * u * (x2 - cx);
      const ty = 2 * inv * (cy - y0) + 2 * u * (y2 - cy);
      const baseAngle = Math.atan2(ty, tx);

      for (const dir of [-1, 1]) {
        if (rand() < 0.22) continue;
        const angle = baseAngle + dir * (0.42 + rand() * 0.34);
        const len = (11 + rand() * 14) * (1 - u * 0.38);
        const ex = bx + Math.cos(angle) * len;
        const ey = by + Math.sin(angle) * len;
        const mx = (bx + ex) * 0.5;
        const my = (by + ey) * 0.5 + (dir > 0 ? 2 : -1.5);

        ctx.strokeStyle = 'rgba(136, 150, 175, 0.22)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(bx, by - 0.5);
        ctx.quadraticCurveTo(mx, my - 0.5, ex, ey - 0.5);
        ctx.stroke();

        ctx.strokeStyle = '#171419';
        ctx.lineWidth = Math.max(0.85, baseWidth * 0.36 * (1 - u * 0.35));
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();

        // Delicate snapped-off tiny sub-fork at tip
        if (rand() < 0.55) {
          const subAngle = angle + side * (rand() < 0.5 ? 0.55 : -0.5);
          const subLen = 5 + rand() * 5.5;
          ctx.lineWidth = 0.72;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx + Math.cos(subAngle) * subLen, my + Math.sin(subAngle) * subLen);
          ctx.stroke();
        }
      }
    }
  };

  // 3. Draw all major bare charred bough arms using exact OUTER_ARMS geometry (slightly shrunk & gnarled from burning)
  for (let i = 0; i < OUTER_ARMS.length; i++) {
    const arm = OUTER_ARMS[i];
    const progress = (arm.yStart - 150) / 380;
    const baseW = 2.0 + Math.max(0, Math.min(1, progress)) * 3.4;
    const x0 = TREE_CENTER_X + arm.side * (2 + progress * 4);
    const y0 = arm.yStart;
    const x2 = TREE_CENTER_X + arm.side * (arm.reachX * (0.86 + rand() * 0.08));
    const y2 = arm.yStart + arm.tipDy + 4 + (rand() - 0.5) * 6;
    const cx = (x0 + x2) * 0.5;
    const cy = Math.max(y0, y2) + arm.sag * 0.75;

    drawBareLimb(x0, y0, cx, cy, x2, y2, baseW, arm.twigs + 1, arm.side);
  }

  // 4. A few shorter forward/angled charred twigs hugging the trunk for 3D skeletal fullness
  for (let r = 0; r < 11; r++) {
    const prog = r / 10;
    const y0 = 174 + prog * 342;
    const side: -1 | 1 = r % 2 === 0 ? -1 : 1;
    const reach = (18 + prog * 48) * (0.7 + rand() * 0.35);
    const x0 = TREE_CENTER_X + side * 2;
    const x2 = x0 + side * reach;
    const y2 = y0 + 10 + (rand() - 0.5) * 10;
    drawBareLimb(x0, y0, (x0 + x2) * 0.5, y0 + 12, x2, y2, 1.8 + prog * 1.4, 2, side);
  }

  // 5. Bare crooked crown twigs at top leader
  drawBareLimb(TREE_CENTER_X, 138, TREE_CENTER_X - 7, 132, TREE_CENTER_X - 14, 123, 1.5, 1, -1);
  drawBareLimb(TREE_CENTER_X, 142, TREE_CENTER_X + 8, 135, TREE_CENTER_X + 15, 127, 1.5, 1, 1);

  ctx.restore();
  return canvas;
}

/**
 * Draws the lazily cached charred bare-branch skeleton of the burned Christmas tree.
 */
export function drawCharredBareTree(ctx: CanvasRenderingContext2D): void {
  if (!cachedCharredTree) {
    cachedCharredTree = buildCharredTreeCanvas();
  }
  ctx.drawImage(cachedCharredTree, TREE_BOX_X, TREE_BOX_Y, TREE_BOX_W, TREE_BOX_H);
}

