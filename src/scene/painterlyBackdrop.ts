/**
 * Painterly Fairytale Winter-Night Backdrop
 * ------------------------------------------------------------
 * Procedurally paints a textured midnight-indigo & cobalt storybook
 * winter night sky, impressionistic snow-dusted pine forest, sweeping
 * ice-blue snow ribbons, glowing icy-silver crescent moon, dual-type
 * sparkling stars (5-point stars + multi-ray diamond flares), and
 * soft fluffy snow-tuft sprites.
 */

export interface PainterlyStar {
  rx: number;
  ry: number;
  size: number;
  twinkleSpeed: number;
  phase: number;
  rotation: number;
  kind: 'fivePoint' | 'flare' | 'snowSparkle';
  rays: number;
}

export interface FluffySnowFlake {
  nx: number;
  ny: number;
  size: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
  layer: 0 | 1 | 2;
  spriteIdx: number;
  /** 0 for always-visible base snow; >0 for staggered extra flakes revealed during intensified snowfall */
  intensityThreshold: number;
}

export interface PainterlyBackdropCache {
  skyCanvas: HTMLCanvasElement;
  forestCanvas: HTMLCanvasElement;
  snowCanvas: HTMLCanvasElement;
  width: number;
  height: number;
  bleedX: number;
  bleedY: number;
  horizonY: number;
  snowBaseY: number;
}

export interface FluffySnowAtlas {
  sprites: HTMLCanvasElement[];
}

/** Deterministic PRNG so painterly strokes stay harmonious across resizes & PNG exports */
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

/** Creates the deterministic sky stars & multi-ray diamond flares matching the reference illustration */
export function createPainterlyStars(): PainterlyStar[] {
  const rand = mulberry32(20261224);
  const stars: PainterlyStar[] = [];

  // 1. Radiant 6- and 8-ray diamond star flares framing the upper & outer sky
  const curatedFlares: Array<{ rx: number; ry: number; size: number; rays: number }> = [
    { rx: 0.14, ry: 0.17, size: 1.35, rays: 8 },
    { rx: 0.08, ry: 0.27, size: 0.95, rays: 6 },
    { rx: 0.26, ry: 0.06, size: 1.05, rays: 6 },
    { rx: 0.41, ry: 0.11, size: 0.9, rays: 6 },
    { rx: 0.64, ry: 0.14, size: 1.1, rays: 8 },
    { rx: 0.77, ry: 0.10, size: 1.4, rays: 8 },
    { rx: 0.87, ry: 0.21, size: 0.95, rays: 6 },
    { rx: 0.69, ry: 0.30, size: 1.15, rays: 8 },
    { rx: 0.86, ry: 0.44, size: 1.25, rays: 8 },
    { rx: 0.12, ry: 0.37, size: 0.85, rays: 6 },
    { rx: 0.07, ry: 0.54, size: 0.8, rays: 6 },
    { rx: 0.92, ry: 0.34, size: 0.85, rays: 6 },
    { rx: 0.44, ry: 0.19, size: 0.85, rays: 6 },
    { rx: 0.22, ry: 0.53, size: 0.75, rays: 6 },
  ];

  for (const f of curatedFlares) {
    stars.push({
      rx: f.rx,
      ry: f.ry,
      size: f.size,
      twinkleSpeed: 0.9 + rand() * 1.4,
      phase: rand() * Math.PI * 2,
      rotation: rand() * Math.PI * 0.5,
      kind: 'flare',
      rays: f.rays,
    });
  }

  // 2. Crisp tiny white 5-point storybook stars scattered organically across the night sky
  for (let i = 0; i < 145; i++) {
    const rx = 0.015 + rand() * 0.97;
    // Slightly denser across the upper 65% and outer frame
    const ry = 0.015 + Math.pow(rand(), 1.12) * 0.72;
    stars.push({
      rx,
      ry,
      size: 1.15 + Math.pow(rand(), 2.1) * 3.1,
      twinkleSpeed: 0.85 + rand() * 2.1,
      phase: rand() * Math.PI * 2,
      rotation: rand() * Math.PI * 2,
      kind: 'fivePoint',
      rays: 5,
    });
  }

  // 3. Delicate small star glints resting along the layered blue snow bands
  for (let i = 0; i < 20; i++) {
    stars.push({
      rx: 0.03 + rand() * 0.94,
      ry: 0.83 + rand() * 0.15,
      size: 1.1 + rand() * 2.1,
      twinkleSpeed: 1.1 + rand() * 1.8,
      phase: rand() * Math.PI * 2,
      rotation: rand() * Math.PI * 2,
      kind: 'snowSparkle',
      rays: 5,
    });
  }

  return stars;
}

/** Creates 3 depth layers of soft, buoyant fluffy snowflakes */
export function createFluffySnow(): FluffySnowFlake[] {
  const rand = mulberry32(991225);
  const flakes: FluffySnowFlake[] = [];

  const baseCount = 118;
  const extraCount = 190;
  const totalCount = baseCount + extraCount;

  for (let i = 0; i < totalCount; i++) {
    const isExtra = i >= baseCount;
    const localIdx = isExtra ? i - baseCount : i;
    const layer = (
      isExtra
        ? localIdx < 78
          ? 0
          : localIdx < 146
            ? 1
            : 2
        : i < 48
          ? 0
          : i < 92
            ? 1
            : 2
    ) as 0 | 1 | 2;

    const size =
      layer === 0
        ? 4.2 + rand() * 3.5
        : layer === 1
          ? 7.4 + rand() * 5.0
          : 12.2 + rand() * 6.8;

    flakes.push({
      nx: rand(),
      ny: rand(),
      size,
      speedY:
        layer === 0
          ? 0.014 + rand() * 0.011
          : layer === 1
            ? 0.025 + rand() * 0.015
            : 0.038 + rand() * 0.018,
      driftAmp: layer === 0 ? 0.012 : layer === 1 ? 0.02 : 0.028,
      driftFreq: 0.35 + rand() * 0.55,
      phase: rand() * Math.PI * 2,
      rotation: rand() * Math.PI * 2,
      rotSpeed: (rand() - 0.5) * 0.45,
      alpha:
        layer === 0
          ? 0.48 + rand() * 0.26
          : layer === 1
            ? 0.68 + rand() * 0.25
            : 0.55 + rand() * 0.28,
      layer,
      spriteIdx: i % 5,
      intensityThreshold: isExtra ? 0.03 + rand() * 0.82 : 0,
    });
  }

  return flakes;
}

/**
 * Pre-renders 5 distinct downy, multi-lobe fluffy snowflake sprites with
 * a soft silver-white outer shimmer so rendering 100+ fluffy flakes runs at 60 FPS.
 */
export function createFluffySnowAtlas(): FluffySnowAtlas {
  const sprites: HTMLCanvasElement[] = [];
  const spriteSize = 64;
  const center = spriteSize * 0.5;

  for (let variant = 0; variant < 5; variant++) {
    const canvas = document.createElement('canvas');
    canvas.width = spriteSize;
    canvas.height = spriteSize;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const rand = mulberry32(4100 + variant * 137);

      // Soft outer frosty-white shimmer aura
      const aura = ctx.createRadialGradient(center, center, 2, center, center, center * 0.94);
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      aura.addColorStop(0.42, 'rgba(220, 240, 255, 0.24)');
      aura.addColorStop(0.75, 'rgba(182, 222, 255, 0.07)');
      aura.addColorStop(1, 'rgba(182, 222, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(center, center, center * 0.94, 0, Math.PI * 2);
      ctx.fill();

      // Cluster of 5-7 downy overlapping cotton-like snow puffs forming an organic fluffy tuft
      const puffCount = 5 + (variant % 3);
      for (let p = 0; p < puffCount; p++) {
        const angle = (Math.PI * 2 * p) / puffCount + (rand() - 0.5) * 0.45;
        const dist = p === 0 ? 0 : 4.2 + rand() * 5.2;
        const px = center + Math.cos(angle) * dist;
        const py = center + Math.sin(angle) * dist;
        const pr = p === 0 ? 11.5 : 7.5 + rand() * 4.5;

        const puffGrad = ctx.createRadialGradient(px - 1, py - 1, 0.6, px, py, pr);
        puffGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        puffGrad.addColorStop(0.48, 'rgba(240, 248, 255, 0.58)');
        puffGrad.addColorStop(0.82, 'rgba(205, 232, 255, 0.16)');
        puffGrad.addColorStop(1, 'rgba(205, 232, 255, 0)');
        ctx.fillStyle = puffGrad;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Whisper-soft bright downy core
      const core = ctx.createRadialGradient(center, center, 0.5, center, center, 7);
      core.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      core.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(center, center, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    sprites.push(canvas);
  }

  return { sprites };
}

/**
 * Ensures we have cached overscanned offscreen canvases for the 3 static depth planes:
 * 1. Sky + dappled brushwork frame (deepest layer)
 * 2. Impressionistic frosted evergreen horizon forest (mid-far layer)
 * 3. Layered cool-blue snow meadow (foreground ground layer)
 * Overscan margins prevent any edge clipping during 3D tilt/mouse parallax.
 */
export function getOrBuildPainterlyBackdrop(
  existing: PainterlyBackdropCache | null,
  width: number,
  height: number,
  horizonY: number,
  snowBaseY: number,
  scale: number
): PainterlyBackdropCache {
  const rw = Math.max(1, Math.round(width));
  const rh = Math.max(1, Math.round(height));
  const rHorizon = Math.round(horizonY);
  const rSnow = Math.round(snowBaseY);
  const bleedX = Math.max(48, Math.ceil(40 * Math.max(1, scale)));
  const bleedY = Math.max(32, Math.ceil(28 * Math.max(1, scale)));

  if (
    existing &&
    existing.width === rw &&
    existing.height === rh &&
    existing.bleedX === bleedX &&
    existing.bleedY === bleedY &&
    Math.abs(existing.horizonY - rHorizon) <= 1 &&
    Math.abs(existing.snowBaseY - rSnow) <= 1
  ) {
    return existing;
  }

  const fullW = rw + bleedX * 2;
  const fullH = rh + bleedY * 2;
  const shiftedHorizonY = horizonY + bleedY;
  const shiftedSnowBaseY = snowBaseY + bleedY;

  const skyCanvas = existing ? existing.skyCanvas : document.createElement('canvas');
  skyCanvas.width = fullW;
  skyCanvas.height = fullH;
  const skyCtx = skyCanvas.getContext('2d');
  if (skyCtx) {
    skyCtx.clearRect(0, 0, fullW, fullH);
    paintSkyLayer(skyCtx, fullW, fullH, shiftedHorizonY, scale, mulberry32(8122026));
  }

  const forestCanvas = existing ? existing.forestCanvas : document.createElement('canvas');
  forestCanvas.width = fullW;
  forestCanvas.height = fullH;
  const forestCtx = forestCanvas.getContext('2d');
  if (forestCtx) {
    forestCtx.clearRect(0, 0, fullW, fullH);
    // Extend forest base slightly beneath snowBaseY so vertical parallax never reveals a seam
    drawPainterlyHorizonForest(
      forestCtx,
      fullW,
      shiftedHorizonY,
      shiftedSnowBaseY + 4 * scale,
      scale,
      mulberry32(8122027)
    );
  }

  const snowCanvas = existing ? existing.snowCanvas : document.createElement('canvas');
  snowCanvas.width = fullW;
  snowCanvas.height = fullH;
  const snowCtx = snowCanvas.getContext('2d');
  if (snowCtx) {
    snowCtx.clearRect(0, 0, fullW, fullH);
    drawLayeredBlueSnowBands(
      snowCtx,
      fullW,
      fullH,
      shiftedHorizonY,
      shiftedSnowBaseY,
      scale,
      mulberry32(8122028)
    );
  }

  return {
    skyCanvas,
    forestCanvas,
    snowCanvas,
    width: rw,
    height: rh,
    bleedX,
    bleedY,
    horizonY: rHorizon,
    snowBaseY: rSnow,
  };
}

/**
 * Renders the full static painterly winter sky, dappled framing brush texture,
 * impressionistic frosted evergreen horizon, and layered sweeping blue snow bands.
 * Used directly for crisp 1080x1920 PNG export (with zero parallax offset).
 */
export function paintStaticPainterlyBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  snowBaseY: number,
  scale: number
): void {
  ctx.save();
  paintSkyLayer(ctx, width, height, horizonY, scale, mulberry32(8122026));
  drawPainterlyHorizonForest(ctx, width, horizonY, snowBaseY, scale, mulberry32(8122027));
  drawLayeredBlueSnowBands(ctx, width, height, horizonY, snowBaseY, scale, mulberry32(8122028));
  ctx.restore();
}

function paintSkyLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  scale: number,
  rand: () => number
): void {
  ctx.save();

  // 1. Deep midnight-indigo base sky
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, '#040a1a');
  baseGrad.addColorStop(0.32, '#071530');
  baseGrad.addColorStop(0.68, '#0b2656');
  baseGrad.addColorStop(1, '#0c2d63');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Luminous cobalt-royal-blue glowing heart behind the center tree & lower sky
  const centerGlow = ctx.createRadialGradient(
    width * 0.48,
    horizonY - height * 0.16,
    Math.min(width, height) * 0.04,
    width * 0.5,
    horizonY - height * 0.12,
    Math.max(width, height) * 0.64
  );
  centerGlow.addColorStop(0, 'rgba(26, 98, 178, 0.88)');
  centerGlow.addColorStop(0.36, 'rgba(18, 72, 144, 0.72)');
  centerGlow.addColorStop(0.7, 'rgba(10, 34, 80, 0.35)');
  centerGlow.addColorStop(1, 'rgba(4, 10, 26, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, width, height);

  // Secondary misty azure glow just above the treeline
  const mistGlow = ctx.createRadialGradient(
    width * 0.5,
    horizonY + 12 * scale,
    10,
    width * 0.5,
    horizonY,
    width * 0.62
  );
  mistGlow.addColorStop(0, 'rgba(34, 114, 196, 0.52)');
  mistGlow.addColorStop(0.55, 'rgba(18, 66, 134, 0.24)');
  mistGlow.addColorStop(1, 'rgba(10, 30, 68, 0)');
  ctx.fillStyle = mistGlow;
  ctx.fillRect(0, 0, width, height);

  // 3. Soft mottled painterly gouache clouds across the sky
  const cloudDabs = Math.min(260, Math.max(130, Math.round((width * height) / 4800)));
  for (let i = 0; i < cloudDabs; i++) {
    const cx = rand() * width;
    const cy = rand() * (horizonY + 34 * scale);
    const rx = (18 + rand() * 52) * Math.max(0.7, scale * 0.85);
    const ry = rx * (0.45 + rand() * 0.45);
    const rot = (rand() - 0.5) * Math.PI;

    const dxCenter = (cx - width * 0.5) / (width * 0.5);
    const dyCenter = (cy - (horizonY - height * 0.18)) / (height * 0.45);
    const distFromHeart = Math.hypot(dxCenter * 0.9, dyCenter);

    if (distFromHeart < 0.88) {
      // Luminous textured cobalt brushwork in the middle
      const alpha = 0.05 + rand() * 0.08;
      ctx.fillStyle =
        rand() > 0.45
          ? `rgba(28, 96, 174, ${alpha.toFixed(3)})`
          : `rgba(14, 52, 112, ${alpha.toFixed(3)})`;
    } else {
      // Deeper velvety midnight indigo near top & outer corners
      const alpha = 0.08 + rand() * 0.12;
      ctx.fillStyle =
        rand() > 0.5
          ? `rgba(7, 20, 48, ${alpha.toFixed(3)})`
          : `rgba(15, 38, 82, ${alpha.toFixed(3)})`;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Signature dappled botanical / brushstroke framing texture around top & outer edges
  const brushCount = Math.min(900, Math.max(460, Math.round((width * height) / 1150)));
  for (let i = 0; i < brushCount; i++) {
    const px = rand() * width;
    const py = rand() * (horizonY + 24 * scale);

    // Compute elliptical framing weight: strong along upper arch & left/right margins, soft/open in center heart
    const nx = (px - width * 0.5) / (width * 0.5);
    const ny = (py - (horizonY - height * 0.24)) / (height * 0.42);
    const radial = Math.hypot(nx * 0.92, ny * 0.98);

    // Skip most strokes inside the glowing cobalt heart (keep occasional wispy texture)
    if (radial < 0.72 && rand() > 0.16) continue;

    const strokeLen = (5 + rand() * 14) * Math.max(0.75, scale * 0.85);
    const strokeWid = strokeLen * (0.28 + rand() * 0.34);
    const angle = (rand() - 0.5) * Math.PI;

    const palettePick = rand();
    let color: string;
    if (radial > 1.05 && palettePick < 0.48) {
      color = `rgba(4, 11, 28, ${(0.32 + rand() * 0.34).toFixed(3)})`;
    } else if (palettePick < 0.78) {
      color = `rgba(16, 46, 98, ${(0.22 + rand() * 0.28).toFixed(3)})`;
    } else {
      color = `rgba(42, 86, 152, ${(0.14 + rand() * 0.22).toFixed(3)})`;
    }

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    // Leaf / brush-dab silhouette
    ctx.moveTo(-strokeLen * 0.55, 0);
    ctx.quadraticCurveTo(0, -strokeWid, strokeLen * 0.55, 0);
    ctx.quadraticCurveTo(0, strokeWid, -strokeLen * 0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawPainterlyHorizonForest(
  ctx: CanvasRenderingContext2D,
  width: number,
  horizonY: number,
  snowBaseY: number,
  scale: number,
  rand: () => number
): void {
  const forestBaseY = snowBaseY - 12 * scale;
  const treeSpacing = Math.max(22, 34 * scale);
  const count = Math.ceil(width / treeSpacing) + 4;

  // Back misty forest layer
  for (let i = -2; i < count; i++) {
    const x = i * treeSpacing + (rand() - 0.5) * treeSpacing * 0.7;
    const edgeBoost = Math.pow(Math.abs(x / width - 0.5) * 2, 1.4);
    const treeH = (44 + rand() * 58 + edgeBoost * 36) * scale;
    const baseY = forestBaseY + (rand() - 0.5) * 10 * scale;

    drawImpressionisticSpruce(ctx, x, baseY, treeH, scale, rand, true);
  }

  // Soft cobalt winter mist softening the back treeline
  const mistBand = ctx.createLinearGradient(0, horizonY - 35 * scale, 0, forestBaseY + 14 * scale);
  mistBand.addColorStop(0, 'rgba(14, 52, 114, 0)');
  mistBand.addColorStop(0.55, 'rgba(18, 64, 134, 0.24)');
  mistBand.addColorStop(1, 'rgba(20, 74, 146, 0.42)');
  ctx.fillStyle = mistBand;
  ctx.fillRect(0, horizonY - 35 * scale, width, forestBaseY - horizonY + 54 * scale);

  // Foreground frosted painterly pines with snowy blue-silver brushwork
  const frontSpacing = Math.max(26, 40 * scale);
  const frontCount = Math.ceil(width / frontSpacing) + 3;
  for (let i = -1; i < frontCount; i++) {
    const x = i * frontSpacing + (rand() - 0.5) * frontSpacing * 0.65;
    const edgeBoost = Math.pow(Math.abs(x / width - 0.5) * 2, 1.5);
    const treeH = (38 + rand() * 50 + edgeBoost * 42) * scale;
    const baseY = forestBaseY + 4 * scale + (rand() - 0.5) * 8 * scale;

    drawImpressionisticSpruce(ctx, x, baseY, treeH, scale, rand, false);
  }
}

function drawImpressionisticSpruce(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  height: number,
  scale: number,
  rand: () => number,
  isBackLayer: boolean
): void {
  const maxW = height * (0.28 + rand() * 0.12);
  const dabs = isBackLayer ? 22 : 34;

  for (let i = 0; i < dabs; i++) {
    const frac = i / dabs; // 0 = top tip, 1 = base
    const y = baseY - height * (1 - frac);
    const spread = maxW * (0.1 + Math.pow(frac, 0.92) * 0.95);
    const x = cx + (rand() - 0.5) * spread * 1.9;
    const w = (4.5 + rand() * 9.5) * Math.max(0.65, scale * 0.85) * (0.55 + frac * 0.65);
    const h = w * (0.36 + rand() * 0.35);
    const tilt = (x > cx ? 1 : -1) * (0.25 + rand() * 0.45);

    const tone = rand();
    if (isBackLayer) {
      ctx.fillStyle =
        tone < 0.6
          ? `rgba(11, 34, 76, ${(0.38 + rand() * 0.25).toFixed(3)})`
          : `rgba(34, 72, 128, ${(0.28 + rand() * 0.24).toFixed(3)})`;
    } else {
      if (tone < 0.42) {
        ctx.fillStyle = `rgba(9, 28, 66, ${(0.52 + rand() * 0.28).toFixed(3)})`;
      } else if (tone < 0.74) {
        ctx.fillStyle = `rgba(42, 82, 138, ${(0.42 + rand() * 0.26).toFixed(3)})`;
      } else {
        // Frosted pale blue-silver snow dabs catching moonlight (like the uploaded artwork)
        ctx.fillStyle = `rgba(148, 178, 218, ${(0.34 + rand() * 0.28).toFixed(3)})`;
      }
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawLayeredBlueSnowBands(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  snowBaseY: number,
  scale: number,
  rand: () => number
): void {
  const snowTopY = Math.min(snowBaseY - 22 * scale, horizonY + 26 * scale);
  const snowSpan = Math.max(80, height - snowTopY);

  // Base cool winter-blue snow ground gradient
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, snowTopY + 8 * scale);
  ctx.bezierCurveTo(
    width * 0.28,
    snowTopY - 8 * scale,
    width * 0.68,
    snowTopY + 12 * scale,
    width,
    snowTopY + 2 * scale
  );
  ctx.lineTo(width, height);
  ctx.closePath();

  const groundGrad = ctx.createLinearGradient(0, snowTopY - 8 * scale, 0, height);
  groundGrad.addColorStop(0, '#185499');
  groundGrad.addColorStop(0.28, '#2967ae');
  groundGrad.addColorStop(0.68, '#1d5296');
  groundGrad.addColorStop(1, '#153f7d');
  ctx.fillStyle = groundGrad;
  ctx.fill();

  // Clip overlapping painterly translucent snow ribbons cleanly to the snow meadow
  ctx.save();
  ctx.clip();

  const ribbonSpecs = [
    { yFrac: 0.04, amp: 14, colorStart: 'rgba(130, 178, 226, 0.56)', colorEnd: 'rgba(66, 124, 190, 0.28)', thick: 0.22 },
    { yFrac: 0.14, amp: -16, colorStart: 'rgba(176, 208, 240, 0.52)', colorEnd: 'rgba(98, 148, 208, 0.22)', thick: 0.18 },
    { yFrac: 0.26, amp: 18, colorStart: 'rgba(34, 88, 158, 0.55)', colorEnd: 'rgba(22, 66, 128, 0.35)', thick: 0.24 },
    { yFrac: 0.40, amp: -12, colorStart: 'rgba(140, 182, 228, 0.44)', colorEnd: 'rgba(72, 124, 188, 0.22)', thick: 0.22 },
    { yFrac: 0.54, amp: 16, colorStart: 'rgba(24, 72, 138, 0.58)', colorEnd: 'rgba(18, 56, 114, 0.4)', thick: 0.26 },
    { yFrac: 0.70, amp: -14, colorStart: 'rgba(124, 168, 220, 0.38)', colorEnd: 'rgba(54, 104, 170, 0.24)', thick: 0.25 },
    { yFrac: 0.84, amp: 12, colorStart: 'rgba(162, 196, 234, 0.34)', colorEnd: 'rgba(42, 90, 158, 0.3)', thick: 0.28 },
  ];

  for (const r of ribbonSpecs) {
    const y0 = snowTopY + r.yFrac * snowSpan;
    const bandH = r.thick * snowSpan;
    const wave = r.amp * scale;

    ctx.beginPath();
    ctx.moveTo(-20, y0);
    ctx.bezierCurveTo(
      width * 0.32,
      y0 - wave,
      width * 0.66,
      y0 + wave * 1.15,
      width + 20,
      y0 - wave * 0.3
    );
    ctx.lineTo(width + 20, y0 + bandH);
    ctx.bezierCurveTo(
      width * 0.62,
      y0 + bandH + wave * 0.7,
      width * 0.3,
      y0 + bandH - wave * 0.5,
      -20,
      y0 + bandH + wave * 0.2
    );
    ctx.closePath();

    const rGrad = ctx.createLinearGradient(0, y0 - Math.abs(wave), width, y0 + bandH);
    rGrad.addColorStop(0, r.colorStart);
    rGrad.addColorStop(0.55, r.colorEnd);
    rGrad.addColorStop(1, r.colorStart);
    ctx.fillStyle = rGrad;
    ctx.fill();

    // Fine luminous silver-blue snow drift edge highlight
    ctx.strokeStyle = `rgba(198, 224, 250, ${(0.18 + rand() * 0.14).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    ctx.beginPath();
    ctx.moveTo(-10, y0);
    ctx.bezierCurveTo(
      width * 0.32,
      y0 - wave,
      width * 0.66,
      y0 + wave * 1.15,
      width + 10,
      y0 - wave * 0.3
    );
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the slender, glowing icy-cyan/silver crescent moon in the style of the reference image
 */
export function drawPainterlyCrescentMoon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  t: number,
  flashBoost = 0
): void {
  // Smooth, slow organic breathing pulse (0..1) + optional brief ice-blue touch flash
  const rawWave = 0.5 + 0.5 * Math.sin(t * 0.5);
  const basePulse = rawWave * rawWave * (3 - 2 * rawWave);
  const flash = Math.max(0, Math.min(1, flashBoost));
  const pulse = Math.min(1.65, basePulse + flash * 0.95);
  const subtleShimmer = 0.5 + 0.5 * Math.sin(t * 0.93 + 0.8);

  ctx.save();

  // 1. Wide pulsing icy-azure lunar corona
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const outerHaloR = Math.max(6, radius * (3.6 + pulse * 2.25 + flash * 1.1));
  const halo = ctx.createRadialGradient(
    x - radius * 0.22,
    y,
    radius * 0.12,
    x - radius * 0.08,
    y,
    outerHaloR
  );
  halo.addColorStop(0, `rgba(205, 246, 255, ${Math.min(0.92, 0.24 + pulse * 0.34).toFixed(3)})`);
  halo.addColorStop(0.28, `rgba(116, 214, 255, ${Math.min(0.75, 0.12 + pulse * 0.22 + flash * 0.16).toFixed(3)})`);
  halo.addColorStop(0.62, `rgba(60, 148, 236, ${Math.min(0.42, 0.04 + pulse * 0.09 + flash * 0.12).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(30, 90, 180, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x - radius * 0.08, y, outerHaloR, 0, Math.PI * 2);
  ctx.fill();

  // 2. Intense inner silver-cyan pulse bloom hugging the crescent
  const innerHaloR = Math.max(4, radius * (1.55 + pulse * 0.95 + flash * 0.55));
  const innerHalo = ctx.createRadialGradient(
    x - radius * 0.32,
    y,
    radius * 0.08,
    x - radius * 0.22,
    y,
    innerHaloR
  );
  innerHalo.addColorStop(0, `rgba(245, 253, 255, ${Math.min(0.98, 0.34 + pulse * 0.44).toFixed(3)})`);
  innerHalo.addColorStop(0.45, `rgba(148, 232, 255, ${Math.min(0.84, 0.18 + pulse * 0.28 + flash * 0.18).toFixed(3)})`);
  innerHalo.addColorStop(1, 'rgba(110, 205, 255, 0)');
  ctx.fillStyle = innerHalo;
  ctx.beginPath();
  ctx.arc(x - radius * 0.22, y, innerHaloR, 0, Math.PI * 2);
  ctx.fill();

  // 2b. Brief crystalline ice-blue ripple ring expanding softly on moon tap
  if (flash > 0.01) {
    const ringR = radius * (1.25 + (1 - flash) * 2.1);
    ctx.strokeStyle = `rgba(186, 245, 255, ${(flash * 0.52).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, radius * 0.085 * flash);
    ctx.beginPath();
    ctx.arc(x - radius * 0.06, y, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Build slender crescent path (rotated subtly like the uploaded illustration)
  ctx.translate(x, y);
  ctx.rotate(-0.18);

  const traceCrescent = () => {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0.24 * Math.PI, 1.76 * Math.PI, false);
    ctx.arc(radius * 0.36, -radius * 0.04, radius * 0.92, 1.67 * Math.PI, 0.33 * Math.PI, true);
    ctx.closePath();
  };

  // 3. Soft pulsing icy-blue outer rim bloom
  ctx.save();
  ctx.shadowColor = `rgba(145, 236, 255, ${(0.72 + pulse * 0.28).toFixed(3)})`;
  ctx.shadowBlur = Math.max(8, radius * (0.48 + pulse * 0.92));
  traceCrescent();
  const rimGrad = ctx.createLinearGradient(-radius, -radius, radius * 0.5, radius);
  rimGrad.addColorStop(0, '#a8efff');
  rimGrad.addColorStop(0.5, '#ffffff');
  rimGrad.addColorStop(1, '#84e3ff');
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.restore();

  // 4. Crisp luminous white inner crescent core with subtle brightening pulse
  ctx.save();
  traceCrescent();
  ctx.clip();
  ctx.beginPath();
  ctx.arc(radius * 0.07, 0, radius * 0.95, 0.26 * Math.PI, 1.74 * Math.PI, false);
  ctx.arc(radius * 0.38, -radius * 0.04, radius * 0.89, 1.65 * Math.PI, 0.35 * Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = `rgba(255, 255, 255, ${(0.88 + pulse * 0.12).toFixed(3)})`;
  ctx.fill();
  ctx.restore();

  // 5. Delicate outer moonlight highlight rim pulsing gently along the sunlit edge
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.strokeStyle = `rgba(235, 252, 255, ${(0.28 + pulse * 0.48 + subtleShimmer * 0.1).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, radius * 0.065);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.98, 0.32 * Math.PI, 1.68 * Math.PI, false);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Renders both signature star types from the uploaded artwork:
 * - Crisp tiny white 5-point stars across sky and snow ribbons
 * - Radiant 6- & 8-ray diamond star flares with long slender glowing beams
 */
export function drawPainterlyStars(
  ctx: CanvasRenderingContext2D,
  stars: PainterlyStar[],
  width: number,
  height: number,
  scale: number,
  t: number,
  skyShiftX = 0,
  skyShiftY = 0,
  snowShiftX = 0,
  snowShiftY = 0,
  filter: 'all' | 'sky' | 'snow' = 'all'
): void {
  const starScale = Math.max(0.75, Math.min(1.5, scale));
  ctx.save();

  for (const s of stars) {
    const isSnowSparkle = s.kind === 'snowSparkle';
    if (filter === 'sky' && isSnowSparkle) continue;
    if (filter === 'snow' && !isSnowSparkle) continue;

    const sx = s.rx * width + (isSnowSparkle ? snowShiftX : skyShiftX);
    const sy = s.ry * height + (isSnowSparkle ? snowShiftY : skyShiftY);
    const twinkle = 0.52 + 0.48 * Math.sin(t * s.twinkleSpeed + s.phase);

    if (s.kind === 'flare') {
      const beamLen = (24 + s.size * 18) * starScale * (0.82 + twinkle * 0.32);
      const alpha = 0.52 + twinkle * 0.48;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.translate(sx, sy);

      // Soft starlight bloom core
      const bloomR = Math.max(3, (7 + s.size * 4.5) * starScale);
      const bloom = ctx.createRadialGradient(0, 0, 0.4, 0, 0, bloomR);
      bloom.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      bloom.addColorStop(0.35, `rgba(204, 236, 255, ${(alpha * 0.45).toFixed(3)})`);
      bloom.addColorStop(1, 'rgba(120, 195, 255, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(0, 0, bloomR, 0, Math.PI * 2);
      ctx.fill();

      // Long slender radiant light rays
      for (let r = 0; r < s.rays; r++) {
        const ang = s.rotation + (Math.PI * 2 * r) / s.rays;
        const isPrimary = r % 2 === 0;
        const len = beamLen * (isPrimary ? 1 : 0.54);
        const rayGrad = ctx.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
        rayGrad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * (isPrimary ? 0.92 : 0.65)).toFixed(3)})`);
        rayGrad.addColorStop(0.32, `rgba(210, 238, 255, ${(alpha * 0.34).toFixed(3)})`);
        rayGrad.addColorStop(1, 'rgba(180, 224, 255, 0)');

        ctx.strokeStyle = rayGrad;
        ctx.lineWidth = (isPrimary ? 1.15 : 0.72) * starScale;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
        ctx.stroke();
      }

      // Pinpoint white diamond core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.2, 1.8 * s.size * starScale * 0.75), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (s.kind === 'fivePoint') {
      const alpha = 0.34 + twinkle * 0.62;
      const r = s.size * starScale;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(s.rotation);
      ctx.fillStyle = `rgba(244, 250, 255, ${alpha.toFixed(3)})`;
      drawTinyFivePointStar(ctx, r);
      ctx.restore();
    } else {
      // Subtle twinkling snow star glints along the lower blue ribbons
      const alpha = 0.25 + twinkle * 0.55;
      const r = s.size * starScale;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(s.rotation);
      ctx.fillStyle = `rgba(236, 248, 255, ${alpha.toFixed(3)})`;
      drawTinyFivePointStar(ctx, r);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawTinyFivePointStar(ctx: CanvasRenderingContext2D, outerR: number): void {
  if (outerR < 1.35) {
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const innerR = outerR * 0.42;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Renders one parallax depth layer of soft, fluffy glowing snow tufts
 */
export function drawFluffySnowLayer(
  ctx: CanvasRenderingContext2D,
  flakes: FluffySnowFlake[],
  atlas: FluffySnowAtlas,
  layer: 0 | 1 | 2,
  width: number,
  height: number,
  scale: number,
  t: number,
  shiftX = 0,
  shiftY = 0,
  snowIntensity = 0
): void {
  const sizeScale = Math.max(0.75, Math.min(1.45, scale * 0.95));
  const wrapW = width + 96;
  const wrapH = height + 72;
  ctx.save();

  for (const flake of flakes) {
    if (flake.layer !== layer) continue;

    let extraOpacity = 1;
    if (flake.intensityThreshold > 0) {
      if (snowIntensity <= flake.intensityThreshold) continue;
      extraOpacity = Math.min(1, (snowIntensity - flake.intensityThreshold) / 0.18);
    }

    const driftBoost = 1 + snowIntensity * 0.45;
    const drift = Math.sin(t * flake.driftFreq + flake.phase) * flake.driftAmp * driftBoost * width;
    const rawX = flake.nx * wrapW + drift + shiftX;
    const rawY = flake.ny * wrapH + shiftY;
    const sx = ((rawX % wrapW) + wrapW) % wrapW - 48;
    const sy = ((rawY % wrapH) + wrapH) % wrapH - 36;

    const shimmer = 0.82 + 0.18 * Math.sin(t * 2.1 + flake.phase);
    const drawSize = flake.size * sizeScale * 2.2;
    const sprite = atlas.sprites[flake.spriteIdx % atlas.sprites.length];

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, flake.alpha * shimmer * extraOpacity));
    ctx.translate(sx, sy);
    ctx.rotate(flake.rotation + t * flake.rotSpeed);
    ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    ctx.restore();
  }

  ctx.restore();
}
