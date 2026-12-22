import { SceneState } from '../types';
import { getTreeHalfWidthAtY, TREE_CENTER_X } from './treeData';

export interface ShootingStar {
  id: number;
  startNx: number;
  startNy: number;
  endNx: number;
  endNy: number;
  arcLift: number;
  bornAt: number;
  durationMs: number;
  caught: boolean;
  isShower: boolean;
}

export interface CaughtStarSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
}

export interface CaughtStarBurst {
  x: number;
  y: number;
  bornAt: number;
  durationMs: number;
  sparks: CaughtStarSpark[];
}

export interface SnowFirefly {
  nx: number;
  nyOffset: number;
  baseSize: number;
  phase: number;
  speed: number;
  driftX: number;
  driftY: number;
  revealThreshold: number;
}

export interface SleighFlyby {
  startedAt: number;
  durationMs: number;
  /** Normalized vertical sky band where the sleigh glides past the moon */
  baseNy: number;
}

export interface MagicSceneState {
  /** Smoothly interpolated ambient Christmas magic (0..1) from lights & decorations */
  magicLevel: number;
  /** Extra temporary aurora brilliance boosted when all 12 candles + star are lit */
  auroraSurge: number;
  auroraSurgeUntil: number;
  /** Smoothly interpolated dedicated Polarlicht sky mode (0..1) toggled via the moon */
  auroraModeLevel: number;
  shootingStars: ShootingStar[];
  caughtBursts: CaughtStarBurst[];
  nextShootingStarAt: number;
  nextStarId: number;
  fireflies: SnowFirefly[];
  sleigh: SleighFlyby | null;
  /** Timestamp when the 3-angel golden crown veil started */
  angelVeilAt: number;
  /** Timestamp when catching a shooting star swept golden shimmer across the tree */
  wishShimmerAt: number;
}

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

export function createMagicState(): MagicSceneState {
  const rand = mulberry32(24122026);
  const fireflies: SnowFirefly[] = [];
  for (let i = 0; i < 28; i++) {
    fireflies.push({
      nx: 0.06 + rand() * 0.88,
      nyOffset: -24 + rand() * 118,
      baseSize: 1.5 + rand() * 2.1,
      phase: rand() * Math.PI * 2,
      speed: 0.55 + rand() * 0.9,
      driftX: 10 + rand() * 22,
      driftY: 6 + rand() * 14,
      revealThreshold: 0.12 + (i / 28) * 0.72,
    });
  }

  return {
    magicLevel: 0,
    auroraSurge: 0,
    auroraSurgeUntil: 0,
    auroraModeLevel: 0,
    shootingStars: [],
    caughtBursts: [],
    nextShootingStarAt: 0,
    nextStarId: 1,
    fireflies,
    sleigh: null,
    angelVeilAt: 0,
    wishShimmerAt: 0,
  };
}

const sceneMagicMetricsCache = new WeakMap<SceneState, { magic: number; allLightsOn: boolean }>();

function getSceneMagicMetrics(scene: SceneState): { magic: number; allLightsOn: boolean } {
  const cached = sceneMagicMetricsCache.get(scene);
  if (cached) return cached;

  let litCandles = 0;
  for (let i = 0; i < scene.candles.length; i++) {
    if (scene.candles[i].lit) litCandles++;
  }
  const allLightsOn = scene.starLit && litCandles === scene.candles.length;
  const lightProgress = Math.min(1, (litCandles + (scene.starLit ? 2.2 : 0)) / 14.2);

  let hasBauble = false;
  let hasNature = false;
  let hasAngel = false;
  let hasBow = false;
  for (let i = 0; i < scene.ornaments.length; i++) {
    const kind = scene.ornaments[i].kind;
    if (kind === 'bauble') hasBauble = true;
    else if (kind === 'angel' || kind === 'snowman' || kind === 'bear' || kind === 'gnome') {
      hasAngel = true;
    } else if (
      kind === 'bow' ||
      kind === 'star' ||
      kind === 'bell' ||
      kind === 'heart' ||
      kind === 'candycane'
    ) {
      hasBow = true;
    } else if (kind === 'pinecone' || kind === 'berries' || kind === 'apple' || kind === 'acorn') {
      hasNature = true;
    }
  }
  const hasGarland = scene.garlandStyle > 0;
  const hasGift = scene.gifts.length > 0;

  const categoriesUsed =
    (hasBauble ? 1 : 0) +
    (hasNature ? 1 : 0) +
    (hasAngel ? 1 : 0) +
    (hasBow ? 1 : 0) +
    (hasGarland ? 1 : 0) +
    (hasGift ? 1 : 0);

  const ornamentDensity = Math.min(1, scene.ornaments.length / 10);
  const giftProgress = Math.min(1, scene.gifts.length / 2);

  const raw =
    lightProgress * 0.38 +
    ornamentDensity * 0.24 +
    (categoriesUsed / 6) * 0.28 +
    giftProgress * 0.1;

  const metrics = {
    magic: Math.max(0, Math.min(1, raw)),
    allLightsOn,
  };
  sceneMagicMetricsCache.set(scene, metrics);
  return metrics;
}

/**
 * Computes a calm, invisible "Christmas Magic" score (0..1) from how lovingly
 * the tree has been illuminated and decorated — driving fireflies & subtle aurora.
 */
export function computeTargetMagicLevel(scene: SceneState): number {
  return getSceneMagicMetrics(scene).magic;
}

function createSingleShootingStar(
  id: number,
  now: number,
  delayMs: number,
  isShower: boolean
): ShootingStar {
  const leftToRight = Math.random() < 0.62;
  const startNx = leftToRight ? 0.04 + Math.random() * 0.32 : 0.66 + Math.random() * 0.3;
  const startNy = 0.05 + Math.random() * 0.16;
  const spanX = 0.34 + Math.random() * 0.28;
  const endNx = leftToRight ? Math.min(0.96, startNx + spanX) : Math.max(0.04, startNx - spanX);
  const endNy = startNy + 0.12 + Math.random() * 0.14;

  return {
    id,
    startNx,
    startNy,
    endNx,
    endNy,
    arcLift: 0.025 + Math.random() * 0.03,
    bornAt: now + delayMs,
    durationMs: (isShower ? 2100 + Math.random() * 750 : 2850 + Math.random() * 650) / 0.8,
    caught: false,
    isShower,
  };
}

/** Triggers a festive meteor shower & boosts northern lights when all 12 candles + star are lit */
export function triggerMeteorShower(magic: MagicSceneState, now: number): void {
  magic.auroraSurgeUntil = Math.max(magic.auroraSurgeUntil, now + 15000);
  const delays = [0, 320, 740, 1180, 1680];
  for (const delay of delays) {
    magic.shootingStars.push(createSingleShootingStar(magic.nextStarId++, now, delay, true));
  }
}

/** Launches the fairytale silhouette of Santa's sleigh & leaping reindeer past the crescent moon */
export function triggerSleighFlyby(magic: MagicSceneState, now: number): void {
  magic.sleigh = {
    startedAt: now,
    durationMs: 14500,
    baseNy: 0.165,
  };
}

/** Activates the luminous golden halo veil around the upper tree crown for the 3-angel choir */
export function triggerAngelVeil(magic: MagicSceneState, now: number): void {
  magic.angelVeilAt = now;
}

export function stepMagicState(
  magic: MagicSceneState,
  scene: SceneState,
  now: number,
  dt: number,
  started: boolean,
  reducedMotion: boolean
): void {
  // Smoothly blossom ambient Christmas magic level (memoized per SceneState reference)
  const sceneMetrics = getSceneMagicMetrics(scene);
  magic.magicLevel += (sceneMetrics.magic - magic.magicLevel) * Math.min(1, dt * 1.4);

  // Smoothly swell & hold aurora surge during the all-lights celebration
  const targetAuroraSurge = sceneMetrics.allLightsOn || now < magic.auroraSurgeUntil ? 1 : 0;
  magic.auroraSurge += (targetAuroraSurge - magic.auroraSurge) * Math.min(1, dt * 1.15);

  // Smoothly blossom dedicated Northern Lights when the user selects Polarlicht on the moon
  const targetAuroraMode = scene.skyMode === 'aurora' ? 1 : 0;
  magic.auroraModeLevel += (targetAuroraMode - magic.auroraModeLevel) * Math.min(1, dt * 1.65);
  if (Math.abs(targetAuroraMode - magic.auroraModeLevel) < 0.002) {
    magic.auroraModeLevel = targetAuroraMode;
  }

  // Schedule occasional catchable golden shooting stars once the card is open
  if (started && !reducedMotion) {
    if (magic.nextShootingStarAt === 0) {
      // First shooting star glides by gently after 11–15s so the user notices it
      magic.nextShootingStarAt = now + 11000 + Math.random() * 4000;
    } else if (now >= magic.nextShootingStarAt) {
      magic.shootingStars.push(createSingleShootingStar(magic.nextStarId++, now, 0, false));
      magic.nextShootingStarAt = now + 18000 + Math.random() * 11000;
    }
  }

  // Prune finished or caught shooting stars
  for (let i = magic.shootingStars.length - 1; i >= 0; i--) {
    const star = magic.shootingStars[i];
    if (star.caught || now > star.bornAt + star.durationMs + 150) {
      magic.shootingStars.splice(i, 1);
    }
  }

  // Advance stardust bursts from caught shooting stars
  for (let i = magic.caughtBursts.length - 1; i >= 0; i--) {
    const burst = magic.caughtBursts[i];
    if (now - burst.bornAt >= burst.durationMs) {
      magic.caughtBursts.splice(i, 1);
      continue;
    }
    for (const sp of burst.sparks) {
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.965;
      sp.vy = sp.vy * 0.965 + 22 * dt;
    }
  }

  // Clear finished sleigh flyby
  if (magic.sleigh && now - magic.sleigh.startedAt > magic.sleigh.durationMs + 300) {
    magic.sleigh = null;
  }
}

function getShootingStarPosition(
  star: ShootingStar,
  u: number,
  width: number,
  height: number,
  skyX: number,
  skyY: number
): { x: number; y: number } {
  // Subtle graceful parabolic arch across the winter night sky
  const nx = star.startNx + (star.endNx - star.startNx) * u;
  const ny =
    star.startNy + (star.endNy - star.startNy) * u - Math.sin(u * Math.PI) * star.arcLift;
  return {
    x: nx * width + skyX,
    y: ny * height + skyY,
  };
}

/**
 * Checks whether a user tap caught any visible shooting star in the sky.
 * Uses a generous touch radius around the star head & leading tail for effortless mobile play.
 */
export function tryCatchShootingStar(
  magic: MagicSceneState,
  screenX: number,
  screenY: number,
  width: number,
  height: number,
  skyX: number,
  skyY: number,
  now: number
): { x: number; y: number } | null {
  const hitRadius = 48;

  for (const star of magic.shootingStars) {
    if (star.caught || now < star.bornAt) continue;
    const u = (now - star.bornAt) / star.durationMs;
    if (u < 0.02 || u > 0.98) continue;

    const head = getShootingStarPosition(star, u, width, height, skyX, skyY);
    const midTailU = Math.max(0, u - 0.06);
    const midTail = getShootingStarPosition(star, midTailU, width, height, skyX, skyY);

    if (
      Math.hypot(screenX - head.x, screenY - head.y) <= hitRadius ||
      Math.hypot(screenX - midTail.x, screenY - midTail.y) <= hitRadius * 0.85
    ) {
      star.caught = true;
      magic.wishShimmerAt = now;

      const sparks: CaughtStarSpark[] = [];
      const colors = ['#fff9dc', '#ffe794', '#ffd366', '#d8f1ff'];
      for (let i = 0; i < 24; i++) {
        const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.35;
        const speed = 34 + Math.random() * 88;
        sparks.push({
          x: head.x,
          y: head.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 14,
          size: 1.6 + Math.random() * 2.5,
          color: colors[i % colors.length],
        });
      }
      magic.caughtBursts.push({
        x: head.x,
        y: head.y,
        bornAt: now,
        durationMs: 1350,
        sparks,
      });

      return head;
    }
  }

  return null;
}

const AURORA_STEPS = 16;
const AURORA_X = new Float32Array(AURORA_STEPS + 1);
const AURORA_BOT_Y = new Float32Array(AURORA_STEPS + 1);
const AURORA_U = new Float32Array(AURORA_STEPS + 1);
const AURORA_PINCH = new Float32Array(AURORA_STEPS + 1);
for (let i = 0; i <= AURORA_STEPS; i++) {
  const u = i / AURORA_STEPS;
  AURORA_U[i] = u;
  AURORA_PINCH[i] = 0.55 + 0.45 * Math.sin(u * Math.PI);
}

const AURORA_RIBBONS = [
  {
    yFrac: 0.34,
    speed: 0.24,
    phase: 0.4,
    hueA: '72, 232, 182',
    hueB: '82, 188, 240',
    ampBase: 22,
    thickBase: 58,
    alphaScale: 0.24,
  },
  {
    yFrac: 0.52,
    speed: 0.19,
    phase: 2.3,
    hueA: '96, 214, 242',
    hueB: '176, 146, 250',
    ampBase: 17,
    thickBase: 48,
    alphaScale: 0.18,
  },
  {
    yFrac: 0.22,
    speed: 0.15,
    phase: 4.1,
    hueA: '116, 242, 190',
    hueB: '246, 214, 134',
    ampBase: 15,
    thickBase: 40,
    alphaScale: 0.15,
  },
] as const;

/**
 * Draws gentle, poetic Northern Lights (Aurora Borealis) undulating softly over the upper sky
 * as Christmas magic builds or when all lights are illuminated.
 */
export function drawAuroraBorealis(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  scale: number,
  t: number,
  magic: MagicSceneState,
  skyX: number,
  skyY: number,
  forceFullAurora = false
): void {
  const ambientFactor = Math.max(0, (magic.magicLevel - 0.36) / 0.64);
  const modeStrength = forceFullAurora ? 1 : magic.auroraModeLevel;
  const strength = Math.min(
    1.35,
    Math.max(ambientFactor * 0.68 + magic.auroraSurge * 0.62, modeStrength * 1.32)
  );
  if (strength <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const bandTop = Math.max(12, height * 0.04) + skyY;
  const bandHeight = Math.min(height * 0.4, horizonY * 0.62);
  const spanW = width + 48;
  const xBase = -24 + skyX * 0.6;

  // Precompute shared X coordinates once for all three ribbons
  for (let i = 0; i <= AURORA_STEPS; i++) {
    AURORA_X[i] = xBase + AURORA_U[i] * spanW;
  }

  for (let r = 0; r < AURORA_RIBBONS.length; r++) {
    const rb = AURORA_RIBBONS[r];
    const amp = rb.ampBase * scale;
    const thick = rb.thickBase * scale;
    const halfThick = thick * 0.55;
    const baseY = bandTop + bandHeight * rb.yFrac;
    const ribbonAlpha = Math.min(0.46, strength * rb.alphaScale);

    const grad = ctx.createLinearGradient(0, baseY - thick * 0.9, 0, baseY + thick * 0.9);
    grad.addColorStop(0, `rgba(${rb.hueB}, 0)`);
    grad.addColorStop(0.36, `rgba(${rb.hueA}, ${(ribbonAlpha * 0.95).toFixed(3)})`);
    grad.addColorStop(0.64, `rgba(${rb.hueB}, ${(ribbonAlpha * 0.65).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${rb.hueA}, 0)`);

    const tA = t * rb.speed + rb.phase;
    const tB = -t * rb.speed * 0.7 + rb.phase;

    ctx.fillStyle = grad;
    ctx.beginPath();

    // Compute wave column once & trace top undulating edge left -> right
    for (let i = 0; i <= AURORA_STEPS; i++) {
      const u = AURORA_U[i];
      const wave =
        Math.sin(u * Math.PI * 2.3 + tA) * amp +
        Math.sin(u * Math.PI * 4.1 + tB) * (amp * 0.38);
      const offset = halfThick * AURORA_PINCH[i];
      const topY = baseY + wave - offset;
      AURORA_BOT_Y[i] = baseY + wave + offset;
      if (i === 0) ctx.moveTo(AURORA_X[i], topY);
      else ctx.lineTo(AURORA_X[i], topY);
    }

    // Bottom undulating edge returning right -> left using cached Y values
    for (let i = AURORA_STEPS; i >= 0; i--) {
      ctx.lineTo(AURORA_X[i], AURORA_BOT_Y[i]);
    }

    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the poetic silhouette of Santa's sleigh and three galloping reindeer gliding across
 * the upper winter night sky past the crescent moon when the tree is fully decorated.
 */
export function drawSleighFlyby(
  ctx: CanvasRenderingContext2D,
  magic: MagicSceneState,
  width: number,
  height: number,
  scale: number,
  now: number,
  skyX: number,
  skyY: number,
  moonBaseX?: number,
  moonBaseY?: number,
  starBaseY?: number
): void {
  const sleigh = magic.sleigh;
  if (!sleigh) return;

  const u = (now - sleigh.startedAt) / sleigh.durationMs;
  if (u < 0 || u > 1) return;

  const s = Math.max(0.82, Math.min(1.24, scale * 1.02));
  const xStart = -0.15 * width;
  const xEnd = 1.15 * width;
  const xSpan = xEnd - xStart;

  const safeTopY = Math.max(104, height * 0.14);
  const targetMoonX = moonBaseX !== undefined ? moonBaseX : width * 0.24;
  const targetMoonY = Math.max(safeTopY, moonBaseY !== undefined ? moonBaseY : height * 0.21);
  const targetTipY = Math.max(
    safeTopY,
    starBaseY !== undefined ? starBaseY + 6 * scale : targetMoonY - 6 * scale
  );
  const uMoon = Math.max(0.18, Math.min(0.45, (targetMoonX - xStart) / Math.max(1, xSpan)));

  const samplePath = (uu: number) => {
    const px = xStart + uu * xSpan;
    // Gentle upward glide from left directly through the crescent moon, then smoothly across at treetop-star height
    const tLeft = Math.max(0, Math.min(1, uu / uMoon));
    const entryDrop = (1 - tLeft) * (1 - tLeft) * (22 * scale);
    const tRight = Math.max(0, Math.min(1, (uu - uMoon) / Math.max(0.2, 1 - uMoon)));
    const smoothRight = tRight * tRight * (3 - 2 * tRight);
    const py = targetMoonY + (targetTipY - targetMoonY) * smoothRight + entryDrop;
    return { x: px, y: py };
  };

  const pos = samplePath(u);
  const prevPos = samplePath(Math.max(0, u - 0.015));
  const nextPos = samplePath(Math.min(1, u + 0.015));
  const bobY = Math.sin(u * Math.PI * 8) * 3.0 * s;

  const x = pos.x + skyX;
  const y = pos.y + bobY + skyY;

  // Soft fade in/out at screen borders
  const edgeFade = Math.min(1, Math.min(u / 0.1, (1 - u) / 0.1));

  ctx.save();
  ctx.globalAlpha = edgeFade * 0.94;

  // Delicate trailing golden stardust stream behind the sleigh runners
  for (let i = 1; i <= 14; i++) {
    const trailFrac = i / 14;
    const tx = x - (16 + i * 7.5) * s;
    const ty = y + (4 + Math.sin(now * 0.008 + i * 0.9) * 3.2 + trailFrac * 5) * s;
    const tr = (1.6 - trailFrac * 1.1) * s;
    const ta = (1 - trailFrac) * 0.65 * edgeFade;
    ctx.fillStyle = `rgba(255, 232, 152, ${ta.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(0.4, tr), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(x, y);
  // Follow the natural slope of the flight curve
  const rawPitch = Math.atan2(nextPos.y - prevPos.y, Math.max(1, nextPos.x - prevPos.x));
  const pitch = Math.max(-0.18, Math.min(0.14, rawPitch));
  ctx.rotate(pitch);
  ctx.scale(s, s);

  const silFill = '#07132c';
  const rimStroke = 'rgba(225, 244, 255, 0.72)';

  // --- Sleigh silhouette (at local x = -28..0) ---
  ctx.fillStyle = silFill;
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = 0.85;

  // Curved sleigh runners
  ctx.beginPath();
  ctx.moveTo(-30, 8);
  ctx.quadraticCurveTo(-15, 9, -2, 8);
  ctx.quadraticCurveTo(4, 7.5, 5, 3.5);
  ctx.strokeStyle = '#d9ecff';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Sleigh body
  ctx.beginPath();
  ctx.moveTo(-28, 6);
  ctx.quadraticCurveTo(-32, -3, -24, -6);
  ctx.lineTo(-18, -1);
  ctx.lineTo(-9, -1);
  ctx.quadraticCurveTo(-3, -6, 2, -4);
  ctx.quadraticCurveTo(1, 5, -5, 6.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Gift sack & Santa silhouette inside sleigh
  ctx.beginPath();
  ctx.arc(-22, -4.5, 4.4, 0, Math.PI * 2);
  ctx.arc(-13, -5.5, 3.6, 0, Math.PI * 2);
  ctx.arc(-13, -10.2, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Flowing golden-silver reins to the 3 leaping reindeer
  ctx.strokeStyle = 'rgba(235, 224, 178, 0.55)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-10, -6);
  ctx.quadraticCurveTo(10, -2, 54, -7);
  ctx.stroke();

  // --- 3 Graceful Leaping Reindeer ---
  const reindeerX = [16, 35, 54];
  reindeerX.forEach((rx, idx) => {
    const stride = Math.sin(now * 0.0085 + idx * 1.15);
    const ry = -2 - idx * 1.1 + stride * 1.4;

    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(-0.08 + stride * 0.08);
    ctx.fillStyle = silFill;
    ctx.strokeStyle = rimStroke;
    ctx.lineWidth = 0.75;

    // Slender torso
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.2, 2.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Neck & head raised proudly
    ctx.beginPath();
    ctx.moveTo(3.5, -0.5);
    ctx.lineTo(6.2, -5.2);
    ctx.lineTo(8.8, -4.5);
    ctx.lineTo(6.6, -2.5);
    ctx.lineTo(5.2, 0.5);
    ctx.closePath();
    ctx.fill();

    // Delicate antlers
    ctx.strokeStyle = 'rgba(212, 234, 255, 0.65)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(6.1, -5.2);
    ctx.lineTo(4.6, -8.8);
    ctx.moveTo(5.4, -7.1);
    ctx.lineTo(6.8, -8.3);
    ctx.stroke();

    // Leaping front & hind legs
    ctx.strokeStyle = silFill;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    // Front legs reaching forward
    ctx.moveTo(3.4, 1.2);
    ctx.lineTo(7.4 + stride * 1.6, 3.8 - stride * 1.8);
    ctx.moveTo(2.4, 1.4);
    ctx.lineTo(5.6 - stride * 1.2, 5.2 + stride * 1.1);
    // Hind legs kicking back
    ctx.moveTo(-3.8, 1.1);
    ctx.lineTo(-7.8 - stride * 1.5, 4.4 + stride * 1.5);
    ctx.moveTo(-2.8, 1.3);
    ctx.lineTo(-6.2 + stride * 1.1, 5.1 - stride * 1.1);
    ctx.stroke();

    // Tiny warm glowing crimson Rudolph nose on the lead reindeer
    if (idx === reindeerX.length - 1) {
      const noseGlow = ctx.createRadialGradient(9.2, -4.4, 0.2, 9.2, -4.4, 4.5);
      noseGlow.addColorStop(0, 'rgba(255, 110, 96, 0.95)');
      noseGlow.addColorStop(0.5, 'rgba(255, 66, 66, 0.45)');
      noseGlow.addColorStop(1, 'rgba(255, 66, 66, 0)');
      ctx.fillStyle = noseGlow;
      ctx.beginPath();
      ctx.arc(9.2, -4.4, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.arc(9.2, -4.4, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  });

  ctx.restore();
}

/**
 * Draws active golden shooting stars and stardust bursts when the user catches one.
 */
export function drawShootingStars(
  ctx: CanvasRenderingContext2D,
  magic: MagicSceneState,
  width: number,
  height: number,
  scale: number,
  now: number,
  skyX: number,
  skyY: number
): void {
  if (magic.shootingStars.length === 0 && magic.caughtBursts.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (const star of magic.shootingStars) {
    if (star.caught || now < star.bornAt) continue;
    const u = (now - star.bornAt) / star.durationMs;
    if (u <= 0 || u >= 1) continue;

    // Gentle fade-in and fade-out at trajectory ends
    const lifeAlpha = Math.sin(Math.min(1, u) * Math.PI);
    const tailSpan = star.isShower ? 0.14 : 0.17;
    const head = getShootingStarPosition(star, u, width, height, skyX, skyY);
    const tail = getShootingStarPosition(star, Math.max(0, u - tailSpan), width, height, skyX, skyY);

    // Tapered luminous golden stardust tail
    const tailGrad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
    tailGrad.addColorStop(0, `rgba(255, 250, 224, ${(lifeAlpha * 0.96).toFixed(3)})`);
    tailGrad.addColorStop(0.28, `rgba(255, 224, 134, ${(lifeAlpha * 0.72).toFixed(3)})`);
    tailGrad.addColorStop(0.7, `rgba(182, 224, 255, ${(lifeAlpha * 0.25).toFixed(3)})`);
    tailGrad.addColorStop(1, 'rgba(182, 224, 255, 0)');

    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = Math.max(1.8, 2.8 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(tail.x, tail.y);
    ctx.stroke();

    // Soft golden halo around the shooting star head
    const headR = Math.max(10, 14 * scale);
    const halo = ctx.createRadialGradient(head.x, head.y, 0.5, head.x, head.y, headR);
    halo.addColorStop(0, `rgba(255, 252, 236, ${(lifeAlpha * 0.95).toFixed(3)})`);
    halo.addColorStop(0.35, `rgba(255, 224, 132, ${(lifeAlpha * 0.55).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255, 210, 100, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(head.x, head.y, headR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp 4-point diamond star glint at the leading tip
    const ray = Math.max(4.5, 6.2 * scale);
    ctx.fillStyle = `rgba(255, 252, 240, ${(lifeAlpha * 0.98).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(head.x, head.y - ray);
    ctx.lineTo(head.x + ray * 0.24, head.y - ray * 0.24);
    ctx.lineTo(head.x + ray, head.y);
    ctx.lineTo(head.x + ray * 0.24, head.y + ray * 0.24);
    ctx.lineTo(head.x, head.y + ray);
    ctx.lineTo(head.x - ray * 0.24, head.y + ray * 0.24);
    ctx.lineTo(head.x - ray, head.y);
    ctx.lineTo(head.x - ray * 0.24, head.y - ray * 0.24);
    ctx.closePath();
    ctx.fill();
  }

  // Caught shooting-star wish bursts (golden ripple ring + stardust sparks)
  for (const burst of magic.caughtBursts) {
    const p = Math.max(0, Math.min(1, (now - burst.bornAt) / burst.durationMs));
    const fade = Math.pow(1 - p, 1.7);

    // Expanding luminous golden wish halo ring
    const ringR = (10 + p * 68) * Math.max(0.75, scale);
    ctx.strokeStyle = `rgba(255, 236, 166, ${(fade * 0.65).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, 2.2 * (1 - p));
    ctx.beginPath();
    ctx.arc(burst.x, burst.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Stardust sparks
    for (const sp of burst.sparks) {
      const r = sp.size * (0.4 + 0.6 * fade) * Math.max(0.75, scale);
      ctx.globalAlpha = fade;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

let cachedFireflySprite: HTMLCanvasElement | null = null;

function getFireflySprite(): HTMLCanvasElement {
  if (cachedFireflySprite) return cachedFireflySprite;
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(24, 24, 0.5, 24, 24, 24);
    g.addColorStop(0, 'rgba(255, 250, 220, 1)');
    g.addColorStop(0.35, 'rgba(255, 218, 122, 0.55)');
    g.addColorStop(1, 'rgba(255, 198, 86, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 48, 48);
  }
  cachedFireflySprite = canvas;
  return cachedFireflySprite;
}

/**
 * Draws floating warm golden winter light motes / fireflies drifting softly above the snow meadow
 * using a cached radial glow sprite (zero per-frame gradient allocations).
 */
export function drawSnowFireflies(
  ctx: CanvasRenderingContext2D,
  magic: MagicSceneState,
  width: number,
  snowBaseY: number,
  scale: number,
  t: number,
  fgX: number,
  fgY: number
): void {
  if (magic.magicLevel < 0.13) return;

  const sprite = getFireflySprite();
  const sizeScale = Math.max(0.75, scale);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (let i = 0; i < magic.fireflies.length; i++) {
    const ff = magic.fireflies[i];
    if (magic.magicLevel <= ff.revealThreshold) continue;
    const unlockAlpha = Math.min(1, (magic.magicLevel - ff.revealThreshold) / 0.24);
    const pulse = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(t * ff.speed * 2.1 + ff.phase), 1.6);
    const alpha = unlockAlpha * pulse * 0.85;
    if (alpha < 0.03) continue;

    const x = ff.nx * width + Math.sin(t * ff.speed + ff.phase) * ff.driftX * scale + fgX;
    const y =
      snowBaseY +
      ff.nyOffset * scale +
      Math.cos(t * ff.speed * 0.78 + ff.phase * 1.3) * ff.driftY * scale +
      fgY;
    const rad = ff.baseSize * sizeScale * 4.4;

    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - rad, y - rad, rad * 2, rad * 2);
  }

  ctx.restore();
}

/**
 * Draws tree-anchored magic overlays in virtual stage coordinates:
 * 1. Serene golden halo veil around the crown when the 3-angel choir blossoms
 * 2. Cascading golden shimmer wave down the tree when catching a shooting star
 */
export function drawTreeMagicOverlays(
  ctx: CanvasRenderingContext2D,
  magic: MagicSceneState,
  now: number,
  t: number
): void {
  // 1. 3-Angel Golden Halo Veil around the upper tree crown (~5.2s)
  if (magic.angelVeilAt > 0) {
    const elapsed = now - magic.angelVeilAt;
    if (elapsed >= 0 && elapsed < 5200) {
      const p = elapsed / 5200;
      const env = p < 0.18 ? p / 0.18 : Math.pow(1 - (p - 0.18) / 0.82, 1.5);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const crownGlow = ctx.createRadialGradient(
        TREE_CENTER_X,
        248,
        12,
        TREE_CENTER_X,
        260,
        142
      );
      crownGlow.addColorStop(0, `rgba(255, 244, 196, ${(env * 0.38).toFixed(3)})`);
      crownGlow.addColorStop(0.5, `rgba(255, 218, 128, ${(env * 0.18).toFixed(3)})`);
      crownGlow.addColorStop(1, 'rgba(255, 200, 96, 0)');
      ctx.fillStyle = crownGlow;
      ctx.beginPath();
      ctx.ellipse(TREE_CENTER_X, 256, 132, 152, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gentle upward-floating angelic light motes around the crown
      for (let i = 0; i < 16; i++) {
        const seed = i * 1.73;
        const rise = ((elapsed * 0.028 + i * 24) % 210) / 210;
        const my = 365 - rise * 235;
        const spread = getTreeHalfWidthAtY(my) * 0.85;
        const mx = TREE_CENTER_X + Math.sin(seed * 3.1 + t * 1.1) * spread;
        const mAlpha = env * Math.sin(rise * Math.PI) * 0.85;
        ctx.fillStyle = `rgba(255, 246, 202, ${mAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, 1.6 + (i % 3) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // 2. Cascading Golden Shimmer Wave over the tree after catching a shooting star (~2.2s)
  if (magic.wishShimmerAt > 0) {
    const elapsed = now - magic.wishShimmerAt;
    if (elapsed >= 0 && elapsed < 2200) {
      const p = elapsed / 2200;
      const bandY = 100 + p * 475;
      const env = Math.sin(p * Math.PI);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (let i = 0; i < 18; i++) {
        const offsetY = ((i % 7) - 3) * 14;
        const gy = bandY + offsetY;
        if (gy < 110 || gy > 560) continue;
        const hw = getTreeHalfWidthAtY(gy) * 0.92;
        const gx = TREE_CENTER_X + Math.sin(i * 2.17 + p * 5) * hw;
        const gAlpha = env * (0.45 + 0.55 * Math.sin(i * 1.9 + t * 8)) * 0.9;
        const r = 2.4 + (i % 3) * 1.3;

        ctx.fillStyle = `rgba(255, 246, 198, ${Math.max(0, gAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(gx, gy - r * 1.9);
        ctx.lineTo(gx + r * 0.45, gy - r * 0.45);
        ctx.lineTo(gx + r * 1.9, gy);
        ctx.lineTo(gx + r * 0.45, gy + r * 0.45);
        ctx.lineTo(gx, gy + r * 1.9);
        ctx.lineTo(gx - r * 0.45, gy + r * 0.45);
        ctx.lineTo(gx - r * 1.9, gy);
        ctx.lineTo(gx - r * 0.45, gy - r * 0.45);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }
}
