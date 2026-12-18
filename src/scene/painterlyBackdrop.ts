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

  const baseCount = 84;
  const extraCount = 126;
  const totalCount = baseCount + extraCount;

  for (let i = 0; i < totalCount; i++) {
    const isExtra = i >= baseCount;
    const localIdx = isExtra ? i - baseCount : i;
    const layer = (
      isExtra
        ? localIdx < 50
          ? 0
          : localIdx < 96
            ? 1
            : 2
        : i < 34
          ? 0
          : i < 66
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

interface MoonSpriteCache {
  corona: HTMLCanvasElement;
  innerBloom: HTMLCanvasElement;
  crescent: HTMLCanvasElement;
}

interface StarSpriteCache {
  flare6: HTMLCanvasElement;
  flare8: HTMLCanvasElement;
  fivePoint: HTMLCanvasElement[];
}

let cachedMoonSprites: MoonSpriteCache | null = null;
let cachedStarSprites: StarSpriteCache | null = null;

function getMoonSprites(): MoonSpriteCache {
  if (cachedMoonSprites) return cachedMoonSprites;

  // 1. Wide icy-azure lunar corona sprite (reused via cheap drawImage instead of per-frame gradients)
  const corona = document.createElement('canvas');
  corona.width = 128;
  corona.height = 128;
  const cCtx = corona.getContext('2d');
  if (cCtx) {
    const g = cCtx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(205, 246, 255, 0.92)');
    g.addColorStop(0.28, 'rgba(116, 214, 255, 0.56)');
    g.addColorStop(0.62, 'rgba(60, 148, 236, 0.22)');
    g.addColorStop(1, 'rgba(30, 90, 180, 0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(0, 0, 128, 128);
  }

  // 2. Intense silver-cyan inner bloom sprite
  const innerBloom = document.createElement('canvas');
  innerBloom.width = 128;
  innerBloom.height = 128;
  const bCtx = innerBloom.getContext('2d');
  if (bCtx) {
    const g = bCtx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(245, 253, 255, 0.96)');
    g.addColorStop(0.45, 'rgba(148, 232, 255, 0.58)');
    g.addColorStop(1, 'rgba(110, 205, 255, 0)');
    bCtx.fillStyle = g;
    bCtx.fillRect(0, 0, 128, 128);
  }

  // 3. Pre-baked crisp crescent moon with soft icy rim glow (eliminates expensive per-frame shadowBlur!)
  const crescent = document.createElement('canvas');
  crescent.width = 160;
  crescent.height = 160;
  const mCtx = crescent.getContext('2d');
  if (mCtx) {
    const r = 42;
    mCtx.save();
    mCtx.translate(80, 80);
    mCtx.rotate(-0.18);

    const traceCrescent = () => {
      mCtx.beginPath();
      mCtx.arc(0, 0, r, 0.24 * Math.PI, 1.76 * Math.PI, false);
      mCtx.arc(r * 0.36, -r * 0.04, r * 0.92, 1.67 * Math.PI, 0.33 * Math.PI, true);
      mCtx.closePath();
    };

    // Bake the icy outer glow ONCE into the offscreen sprite
    mCtx.save();
    mCtx.shadowColor = 'rgba(145, 236, 255, 0.9)';
    mCtx.shadowBlur = 22;
    traceCrescent();
    const rimGrad = mCtx.createLinearGradient(-r, -r, r * 0.5, r);
    rimGrad.addColorStop(0, '#a8efff');
    rimGrad.addColorStop(0.5, '#ffffff');
    rimGrad.addColorStop(1, '#84e3ff');
    mCtx.fillStyle = rimGrad;
    mCtx.fill();
    mCtx.restore();

    // Crisp luminous white inner core
    mCtx.save();
    traceCrescent();
    mCtx.clip();
    mCtx.beginPath();
    mCtx.arc(r * 0.07, 0, r * 0.95, 0.26 * Math.PI, 1.74 * Math.PI, false);
    mCtx.arc(r * 0.38, -r * 0.04, r * 0.89, 1.65 * Math.PI, 0.35 * Math.PI, true);
    mCtx.closePath();
    mCtx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    mCtx.fill();
    mCtx.restore();

    // Delicate outer moonlight highlight rim
    mCtx.strokeStyle = 'rgba(235, 252, 255, 0.72)';
    mCtx.lineWidth = 2.4;
    mCtx.beginPath();
    mCtx.arc(0, 0, r * 0.98, 0.32 * Math.PI, 1.68 * Math.PI, false);
    mCtx.stroke();

    mCtx.restore();
  }

  cachedMoonSprites = { corona, innerBloom, crescent };
  return cachedMoonSprites;
}

function createFlareSprite(rays: number): HTMLCanvasElement {
  const size = 128;
  const center = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.translate(center, center);

  // Soft starlight bloom core
  const bloom = ctx.createRadialGradient(0, 0, 1, 0, 0, 20);
  bloom.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  bloom.addColorStop(0.35, 'rgba(204, 236, 255, 0.48)');
  bloom.addColorStop(1, 'rgba(120, 195, 255, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();

  // Slender radiant light rays baked once into the sprite
  for (let r = 0; r < rays; r++) {
    const ang = (Math.PI * 2 * r) / rays;
    const isPrimary = r % 2 === 0;
    const len = isPrimary ? 58 : 32;
    const ex = Math.cos(ang) * len;
    const ey = Math.sin(ang) * len;
    const rayGrad = ctx.createLinearGradient(0, 0, ex, ey);
    rayGrad.addColorStop(0, isPrimary ? 'rgba(255, 255, 255, 0.94)' : 'rgba(255, 255, 255, 0.68)');
    rayGrad.addColorStop(0.32, 'rgba(210, 238, 255, 0.36)');
    rayGrad.addColorStop(1, 'rgba(180, 224, 255, 0)');

    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = isPrimary ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  // Pinpoint white diamond core
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return canvas;
}

function getStarSprites(): StarSpriteCache {
  if (cachedStarSprites) return cachedStarSprites;

  const fivePoint: HTMLCanvasElement[] = [0, 0.42, 0.84].map((rot) => {
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.translate(12, 12);
      ctx.rotate(rot);
      ctx.fillStyle = '#f2f9ff';
      const outerR = 10;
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
      ctx.restore();
    }
    return canvas;
  });

  cachedStarSprites = {
    flare6: createFlareSprite(6),
    flare8: createFlareSprite(8),
    fivePoint,
  };
  return cachedStarSprites;
}

/**
 * Draws the slender, glowing icy-cyan/silver crescent moon using pre-baked sprites
 * (eliminates per-frame shadowBlur, clipping, and radial gradient allocations).
 */
export function drawPainterlyCrescentMoon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  t: number,
  flashBoost = 0
): void {
  const sprites = getMoonSprites();
  // Smooth, slow organic breathing pulse (0..1) + optional brief ice-blue touch flash
  const rawWave = 0.5 + 0.5 * Math.sin(t * 0.5);
  const basePulse = rawWave * rawWave * (3 - 2 * rawWave);
  const flash = Math.max(0, Math.min(1, flashBoost));
  const pulse = Math.min(1.65, basePulse + flash * 0.95);

  ctx.save();

  // 1 & 2. Pulsing icy-azure outer corona + inner bloom (2 cheap GPU sprite blits)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const outerHaloR = Math.max(6, radius * (3.6 + pulse * 2.25 + flash * 1.1));
  ctx.globalAlpha = Math.min(0.92, 0.28 + pulse * 0.36 + flash * 0.2);
  ctx.drawImage(
    sprites.corona,
    x - radius * 0.08 - outerHaloR,
    y - outerHaloR,
    outerHaloR * 2,
    outerHaloR * 2
  );

  const innerHaloR = Math.max(4, radius * (1.55 + pulse * 0.95 + flash * 0.55));
  ctx.globalAlpha = Math.min(0.98, 0.36 + pulse * 0.44 + flash * 0.22);
  ctx.drawImage(
    sprites.innerBloom,
    x - radius * 0.22 - innerHaloR,
    y - innerHaloR,
    innerHaloR * 2,
    innerHaloR * 2
  );

  // Brief crystalline ice-blue ripple ring expanding softly on moon tap
  if (flash > 0.01) {
    const ringR = radius * (1.25 + (1 - flash) * 2.1);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = `rgba(186, 245, 255, ${(flash * 0.52).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, radius * 0.085 * flash);
    ctx.beginPath();
    ctx.arc(x - radius * 0.06, y, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Cached crisp crescent moon (sprite baked at r = 42 inside 160x160)
  const drawSize = (160 / 42) * radius;
  ctx.globalAlpha = Math.min(1, 0.92 + pulse * 0.08);
  ctx.drawImage(sprites.crescent, x - drawSize * 0.5, y - drawSize * 0.5, drawSize, drawSize);

  ctx.restore();
}

interface PartitionedStars {
  skyDots: Array<{ star: PainterlyStar; spriteIdx: number }>;
  snowDots: Array<{ star: PainterlyStar; spriteIdx: number }>;
  flares: PainterlyStar[];
}

const partitionedStarsCache = new WeakMap<PainterlyStar[], PartitionedStars>();

function getPartitionedStars(stars: PainterlyStar[]): PartitionedStars {
  let cached = partitionedStarsCache.get(stars);
  if (cached) return cached;

  const skyDots: Array<{ star: PainterlyStar; spriteIdx: number }> = [];
  const snowDots: Array<{ star: PainterlyStar; spriteIdx: number }> = [];
  const flares: PainterlyStar[] = [];

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    if (s.kind === 'flare') {
      flares.push(s);
    } else if (s.kind === 'snowSparkle') {
      snowDots.push({ star: s, spriteIdx: i });
    } else {
      skyDots.push({ star: s, spriteIdx: i });
    }
  }

  cached = { skyDots, snowDots, flares };
  partitionedStarsCache.set(stars, cached);
  return cached;
}

/**
 * Renders both signature star types using pre-baked sprites (zero per-frame gradients or path builds):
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
  const sprites = getStarSprites();
  const starScale = Math.max(0.75, Math.min(1.5, scale));
  const fivePointCount = sprites.fivePoint.length;
  const buckets = getPartitionedStars(stars);

  // Pass 1: Tiny 5-point storybook stars (batched without save/restore per star)
  ctx.save();
  if (filter !== 'snow') {
    const skyDots = buckets.skyDots;
    for (let i = 0; i < skyDots.length; i++) {
      const entry = skyDots[i];
      const s = entry.star;
      const sx = s.rx * width + skyShiftX;
      const sy = s.ry * height + skyShiftY;
      const twinkle = 0.52 + 0.48 * Math.sin(t * s.twinkleSpeed + s.phase);
      const drawSize = Math.max(2.6, s.size * starScale * 2.25);

      ctx.globalAlpha = 0.34 + twinkle * 0.62;
      ctx.drawImage(
        sprites.fivePoint[entry.spriteIdx % fivePointCount],
        sx - drawSize * 0.5,
        sy - drawSize * 0.5,
        drawSize,
        drawSize
      );
    }
  }
  if (filter !== 'sky') {
    const snowDots = buckets.snowDots;
    for (let i = 0; i < snowDots.length; i++) {
      const entry = snowDots[i];
      const s = entry.star;
      const sx = s.rx * width + snowShiftX;
      const sy = s.ry * height + snowShiftY;
      const twinkle = 0.52 + 0.48 * Math.sin(t * s.twinkleSpeed + s.phase);
      const drawSize = Math.max(2.6, s.size * starScale * 2.25);

      ctx.globalAlpha = 0.25 + twinkle * 0.55;
      ctx.drawImage(
        sprites.fivePoint[entry.spriteIdx % fivePointCount],
        sx - drawSize * 0.5,
        sy - drawSize * 0.5,
        drawSize,
        drawSize
      );
    }
  }
  ctx.restore();

  if (filter === 'snow') return;

  // Pass 2: Radiant 6- & 8-ray diamond star flares (single 'screen' blend mode, zero per-frame gradients)
  const flares = buckets.flares;
  if (flares.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < flares.length; i++) {
    const s = flares[i];
    const sx = s.rx * width + skyShiftX;
    const sy = s.ry * height + skyShiftY;
    const twinkle = 0.52 + 0.48 * Math.sin(t * s.twinkleSpeed + s.phase);
    const beamLen = (24 + s.size * 18) * starScale * (0.82 + twinkle * 0.32);
    const drawSize = beamLen * 2.18;

    ctx.globalAlpha = 0.52 + twinkle * 0.48;
    const sprite = s.rays === 8 ? sprites.flare8 : sprites.flare6;
    ctx.drawImage(sprite, sx - drawSize * 0.5, sy - drawSize * 0.5, drawSize, drawSize);
  }
  ctx.restore();
}

type LayeredSnowBuckets = [FluffySnowFlake[], FluffySnowFlake[], FluffySnowFlake[]];
const layeredSnowCache = new WeakMap<FluffySnowFlake[], LayeredSnowBuckets>();

function getLayeredSnowBuckets(flakes: FluffySnowFlake[]): LayeredSnowBuckets {
  let cached = layeredSnowCache.get(flakes);
  if (cached) return cached;
  cached = [[], [], []];
  for (let i = 0; i < flakes.length; i++) {
    const flake = flakes[i];
    cached[flake.layer].push(flake);
  }
  layeredSnowCache.set(flakes, cached);
  return cached;
}

/**
 * Renders one parallax depth layer of soft, fluffy glowing snow tufts
 * (fast flat sprite blits with zero per-flake matrix save/restore overhead).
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
  const layerFlakes = getLayeredSnowBuckets(flakes)[layer];
  const sizeScale = Math.max(0.75, Math.min(1.45, scale * 0.95));
  const wrapW = width + 96;
  const wrapH = height + 72;
  const driftBoost = 1 + snowIntensity * 0.45;
  const spriteCount = atlas.sprites.length;

  ctx.save();

  for (let i = 0; i < layerFlakes.length; i++) {
    const flake = layerFlakes[i];

    let extraOpacity = 1;
    if (flake.intensityThreshold > 0) {
      if (snowIntensity <= flake.intensityThreshold) continue;
      extraOpacity = Math.min(1, (snowIntensity - flake.intensityThreshold) / 0.18);
    }

    const drift = Math.sin(t * flake.driftFreq + flake.phase) * flake.driftAmp * driftBoost * width;
    const rawX = flake.nx * wrapW + drift + shiftX;
    const rawY = flake.ny * wrapH + shiftY;
    const sx = ((rawX % wrapW) + wrapW) % wrapW - 48;
    const sy = ((rawY % wrapH) + wrapH) % wrapH - 36;

    const shimmer = 0.84 + 0.16 * Math.sin(t * 2.1 + flake.phase);
    const drawSize = flake.size * sizeScale * 2.2;
    const half = drawSize * 0.5;

    ctx.globalAlpha = Math.max(0, Math.min(1, flake.alpha * shimmer * extraOpacity));
    ctx.drawImage(atlas.sprites[flake.spriteIdx % spriteCount], sx - half, sy - half, drawSize, drawSize);
  }

  ctx.restore();
}
