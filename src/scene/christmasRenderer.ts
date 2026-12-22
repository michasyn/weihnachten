import {
  GarlandStyle,
  PlacedGift,
  PlacedOrnament,
  SceneState,
} from '../types';
import {
  getTreeHalfWidthAtY,
  SPECIAL_GIFT,
  STAGE_H,
  STAGE_W,
  STAR_POS,
  TREE_CENTER_X,
} from './treeData';
import {
  createFluffySnow,
  createFluffySnowAtlas,
  createPainterlyStars,
  drawFluffySnowLayer,
  drawPainterlyCrescentMoon,
  drawPainterlyStars,
  FluffySnowAtlas,
  FluffySnowFlake,
  getOrBuildPainterlyBackdrop,
  PainterlyBackdropCache,
  PainterlyStar,
  paintStaticPainterlyBackdrop,
} from './painterlyBackdrop';
import { drawCharredBareTree, drawRealisticSpruceTree } from './realisticTreeCache';
import {
  createMagicState,
  drawAuroraBorealis,
  drawShootingStars,
  drawSleighFlyby,
  drawSnowFireflies,
  drawTreeMagicOverlays,
  MagicSceneState,
  stepMagicState,
  triggerAngelVeil,
  triggerMeteorShower,
  triggerSleighFlyby,
  tryCatchShootingStar,
} from './christmasMagic';
import {
  createResetSequenceState,
  drawBulldozerExhaust,
  drawElfBulldozer,
  drawFallingGarlandPieces,
  drawShakeSnowPuffs,
  getTreeShakeTransform,
  isBulldozerResetActive,
  ResetSequenceState,
  stepResetSequence,
  triggerBulldozerReset,
  triggerTreeShakeOnly,
} from './resetBulldozer';
import {
  createSantaVisitState,
  dismissSantaVisit,
  drawWavingSanta,
  isSantaVisitActive,
  SantaTapResult,
  SantaVisitState,
  scheduleNextAutoSantaVisit,
  stepSantaVisit,
  triggerSantaVisit,
  tryTapSantaVisit,
} from './santaVisit';
import {
  createFireRescueState,
  drawFireAmbientGlow,
  drawFireRescueOverlay,
  FireRescueStepEvents,
  isFireRescueActive,
  isTreeUnavailableForDecorating,
  stepFireRescue,
  TreeFireRescueState,
  triggerTreeFireRescue,
} from './treeFireRescue';
import {
  createSnowballSnowmanState,
  dismissSnowman,
  drawSnowballScreenEffects,
  drawSnowballSnowman,
  hitTestSnowman,
  SNOWMAN_SCALE,
  SnowballSnowmanState,
  stepSnowballSnowman,
  summonSnowman,
  triggerSnowmanThrow,
} from './snowballSnowman';

export { triggerAngelVeil, triggerMeteorShower, triggerSleighFlyby };
export type { FireRescueStepEvents, SantaTapResult };

export interface AmbientStepEvents extends FireRescueStepEvents {
  snowballSplats: number;
}

export interface StageTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export interface EffectParticle {
  kind: 'sparkle' | 'smoke' | 'star';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  bornAt: number;
  lifeMs: number;
  color: string;
  rotation?: number;
  spin?: number;
}

export interface ParallaxState {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
}

export interface ParallaxOffsets {
  skyX: number;
  skyY: number;
  forestX: number;
  forestY: number;
  farSnowX: number;
  farSnowY: number;
  foregroundX: number;
  foregroundY: number;
  midSnowX: number;
  midSnowY: number;
  nearSnowX: number;
  nearSnowY: number;
}

const ZERO_PARALLAX_OFFSETS: ParallaxOffsets = {
  skyX: 0,
  skyY: 0,
  forestX: 0,
  forestY: 0,
  farSnowX: 0,
  farSnowY: 0,
  foregroundX: 0,
  foregroundY: 0,
  midSnowX: 0,
  midSnowY: 0,
  nearSnowX: 0,
  nearSnowY: 0,
};

const LIVE_PARALLAX_OFFSETS: ParallaxOffsets = {
  skyX: 0,
  skyY: 0,
  forestX: 0,
  forestY: 0,
  farSnowX: 0,
  farSnowY: 0,
  foregroundX: 0,
  foregroundY: 0,
  midSnowX: 0,
  midSnowY: 0,
  nearSnowX: 0,
  nearSnowY: 0,
};

/**
 * Computes monotonically ordered 2.5D depth offsets (in CSS screen pixels)
 * from deep sky (-1.35) through horizon forest (-0.25), far snow (+0.38),
 * foreground tree & snow meadow (+1.0), to near snow (+2.7).
 */
export function computeParallaxLayerOffsets(
  parallax: ParallaxState,
  scale: number,
  out?: ParallaxOffsets
): ParallaxOffsets {
  const pScale = Math.max(0.75, Math.min(1.3, scale));
  const unitX = parallax.x * 11 * pScale;
  const unitY = parallax.y * 6.5 * pScale;

  if (out) {
    out.skyX = -unitX * 1.35;
    out.skyY = -unitY * 1.2;
    out.forestX = -unitX * 0.25;
    out.forestY = -unitY * 0.25;
    out.farSnowX = unitX * 0.38;
    out.farSnowY = unitY * 0.35;
    out.foregroundX = unitX * 1.0;
    out.foregroundY = unitY * 0.95;
    out.midSnowX = unitX * 1.8;
    out.midSnowY = unitY * 1.55;
    out.nearSnowX = unitX * 2.7;
    out.nearSnowY = unitY * 2.3;
    return out;
  }

  return {
    skyX: -unitX * 1.35,
    skyY: -unitY * 1.2,
    forestX: -unitX * 0.25,
    forestY: -unitY * 0.25,
    farSnowX: unitX * 0.38,
    farSnowY: unitY * 0.35,
    foregroundX: unitX * 1.0,
    foregroundY: unitY * 0.95,
    midSnowX: unitX * 1.8,
    midSnowY: unitY * 1.55,
    nearSnowX: unitX * 2.7,
    nearSnowY: unitY * 2.3,
  };
}

export interface TreeStageCompositeCache {
  mainCanvas: HTMLCanvasElement;
  frontGiftsCanvas: HTMLCanvasElement | null;
  hasFrontGifts: boolean;
  cacheScale: number;
  key: string;
}

export interface RendererAmbientState {
  snow: FluffySnowFlake[];
  snowAtlas: FluffySnowAtlas;
  skyStars: PainterlyStar[];
  backdropCache: PainterlyBackdropCache | null;
  treeCompositeCache: TreeStageCompositeCache | null;
  particles: EffectParticle[];
  magic: MagicSceneState;
  resetSequence: ResetSequenceState;
  santaVisit: SantaVisitState;
  fireRescue: TreeFireRescueState;
  snowman: SnowballSnowmanState;
  warmth: number;
  /** Smoothly interpolated snowfall intensity (0 = gentle calm snow, 1 = dense festive flurry with breeze) */
  snowIntensity: number;
  parallax: ParallaxState;
  lastFrameTime: number;
}

export function createAmbientState(): RendererAmbientState {
  return {
    snow: createFluffySnow(),
    snowAtlas: createFluffySnowAtlas(),
    skyStars: createPainterlyStars(),
    backdropCache: null,
    treeCompositeCache: null,
    particles: [],
    magic: createMagicState(),
    resetSequence: createResetSequenceState(),
    santaVisit: createSantaVisitState(),
    fireRescue: createFireRescueState(),
    snowman: createSnowballSnowmanState(),
    warmth: 0,
    snowIntensity: 0,
    parallax: { x: 0, y: 0, targetX: 0, targetY: 0 },
    lastFrameTime: performance.now(),
  };
}

export function isResetAnimationActive(ambient: RendererAmbientState): boolean {
  return isBulldozerResetActive(ambient.resetSequence);
}

export function isFireRescueSequenceActive(ambient: RendererAmbientState): boolean {
  return isFireRescueActive(ambient.fireRescue);
}

/**
 * Returns true while decoration controls should be disabled & dimmed:
 * during the Wichtel-Bulldozer sweep and during the tree fire until the angel finishes
 * conjuring the new tree.
 */
export function isTreeLockedForDecorating(ambient: RendererAmbientState): boolean {
  return (
    isBulldozerResetActive(ambient.resetSequence) ||
    isTreeUnavailableForDecorating(ambient.fireRescue)
  );
}

export function startTreeFireRescue(
  ambient: RendererAmbientState,
  transform: StageTransform,
  now: number
): boolean {
  const stageRightEdge = (transform.width - transform.offsetX) / Math.max(0.2, transform.scale);
  const stageLeftEdge = -transform.offsetX / Math.max(0.2, transform.scale);
  dismissSantaVisit(ambient.santaVisit, now);
  dismissSnowman(ambient.snowman, now);
  return triggerTreeFireRescue(ambient.fireRescue, now, stageLeftEdge, stageRightEdge);
}

export function summonSnowballSnowman(
  ambient: RendererAmbientState,
  now: number
): boolean {
  return summonSnowman(ambient.snowman, now);
}

export function dismissSnowballSnowman(
  ambient: RendererAmbientState,
  now: number
): void {
  dismissSnowman(ambient.snowman, now);
}

export function tryTapSnowballSnowman(
  ambient: RendererAmbientState,
  stageX: number,
  stageY: number,
  transform: StageTransform,
  now: number
): boolean {
  if (!hitTestSnowman(ambient.snowman, stageX, stageY)) return false;
  const p = computeParallaxLayerOffsets(ambient.parallax, transform.scale);
  const handScreenX =
    transform.offsetX +
    (ambient.snowman.stageX + 14 * SNOWMAN_SCALE) * transform.scale +
    p.foregroundX;
  const handScreenY =
    transform.offsetY +
    (ambient.snowman.stageY - 42 * SNOWMAN_SCALE) * transform.scale +
    p.foregroundY;
  return triggerSnowmanThrow(
    ambient.snowman,
    handScreenX,
    handScreenY,
    transform.width,
    transform.height,
    now
  );
}

export function isWavingSantaActive(ambient: RendererAmbientState): boolean {
  return isSantaVisitActive(ambient.santaVisit);
}

export function dismissWavingSanta(ambient: RendererAmbientState, now: number): void {
  dismissSantaVisit(ambient.santaVisit, now);
}

export function triggerWavingSanta(ambient: RendererAmbientState, now: number): boolean {
  return triggerSantaVisit(ambient.santaVisit, now);
}

export function scheduleAutoSantaVisit(
  ambient: RendererAmbientState,
  now: number,
  isInitial = false
): void {
  scheduleNextAutoSantaVisit(ambient.santaVisit, now, isInitial);
}

export function tryTapWavingSanta(
  ambient: RendererAmbientState,
  screenX: number,
  screenY: number,
  now: number
): SantaTapResult | null {
  return tryTapSantaVisit(ambient.santaVisit, screenX, screenY, now);
}

export function startEmptyTreeShake(ambient: RendererAmbientState, now: number): void {
  triggerTreeShakeOnly(ambient.resetSequence, now);
}

export function startBulldozerResetAnimation(
  ambient: RendererAmbientState,
  scene: SceneState,
  transform: StageTransform,
  now: number
): { hasBulldozer: boolean; driveDurationSec: number; delaySec: number } {
  const stageRightEdge = (transform.width - transform.offsetX) / Math.max(0.2, transform.scale);
  const stageLeftEdge = -transform.offsetX / Math.max(0.2, transform.scale);

  // Extinguish lit candles with soft smoke wisps
  for (const c of scene.candles) {
    if (c.lit) {
      spawnCandleSmoke(ambient, c.x, c.y, now);
    }
  }
  if (scene.starLit) {
    spawnSparkles(ambient, STAR_POS.x, STAR_POS.y, 10, now, '#fff1bd');
  }

  return triggerBulldozerReset(
    ambient.resetSequence,
    scene.ornaments,
    scene.gifts,
    scene.garlandStyle,
    now,
    stageRightEdge,
    stageLeftEdge
  );
}

export function spawnSparkles(
  ambient: RendererAmbientState,
  x: number,
  y: number,
  count: number,
  now: number,
  color = '#ffe599'
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
    const speed = 14 + Math.random() * 34;
    ambient.particles.push({
      kind: 'sparkle',
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 6,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 12,
      radius: 1.5 + Math.random() * 2.2,
      bornAt: now,
      lifeMs: 650 + Math.random() * 450,
      color,
    });
  }
}

export function spawnCandleSmoke(
  ambient: RendererAmbientState,
  x: number,
  y: number,
  now: number
): void {
  for (let i = 0; i < 7; i++) {
    ambient.particles.push({
      kind: 'smoke',
      x: x + (Math.random() - 0.5) * 4,
      y: y - 18 - i * 2,
      vx: (Math.random() - 0.5) * 10,
      vy: -(16 + Math.random() * 16),
      radius: 3 + Math.random() * 3.5,
      bornAt: now + i * 35,
      lifeMs: 950 + Math.random() * 550,
      color: 'rgba(215, 226, 242, 0.45)',
    });
  }
}

/** Launches a lush, festive golden & ivory star-rain fountain upward out of Santa's wiggle gift */
export function spawnStarRainFountain(
  ambient: RendererAmbientState,
  x: number,
  y: number,
  now: number
): void {
  const starColors = ['#fff5c4', '#ffd966', '#ffe896', '#ffffff', '#ffcb52', '#ff8c9e'];
  const waves = [
    { delay: 0, count: 18, speedMin: 155, speedMax: 245 },
    { delay: 95, count: 14, speedMin: 135, speedMax: 220 },
    { delay: 195, count: 12, speedMin: 115, speedMax: 190 },
  ];

  for (const wave of waves) {
    for (let i = 0; i < wave.count; i++) {
      const spread = (Math.random() - 0.5) * 1.18;
      const angle = -Math.PI * 0.5 + spread;
      const speed = wave.speedMin + Math.random() * (wave.speedMax - wave.speedMin);
      const isStar = i % 3 !== 0;
      ambient.particles.push({
        kind: isStar ? 'star' : 'sparkle',
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: isStar ? 2.8 + Math.random() * 2.9 : 2.2 + Math.random() * 2.4,
        bornAt: now + wave.delay + Math.random() * 45,
        lifeMs: 1150 + Math.random() * 680,
        color: starColors[Math.floor(Math.random() * starColors.length)],
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 7.5,
      });
    }
  }
}

/**
 * Computes how the 400 x 720 tree stage fits harmoniously inside any viewport.
 * Leaves room at the bottom for the mobile toolbar when live, or centers cleanly for PNG export.
 */
export function computeStageTransform(
  width: number,
  height: number,
  bottomReservePx = 76,
  topReservePx = 12,
  rightReservePx = 0
): StageTransform {
  const usableW = Math.max(200, width - rightReservePx);
  const usableH = Math.max(240, height - bottomReservePx - topReservePx);
  const scaleH = usableH / (STAGE_H - 52);
  const scaleW = usableW / (STAGE_W * 0.96);
  const scale = Math.min(scaleH, scaleW);
  const offsetX = (usableW - STAGE_W * scale) * 0.5;
  const offsetY = topReservePx + (usableH - (STAGE_H - 52) * scale) * 0.52 - 14 * scale;

  return { scale, offsetX, offsetY, width, height };
}

export function clientToStage(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  transform: StageTransform,
  parallax?: ParallaxState
): { x: number; y: number } {
  const localX = clientX - rect.left;
  const localY = clientY - rect.top;
  const fgShift = parallax
    ? computeParallaxLayerOffsets(parallax, transform.scale)
    : ZERO_PARALLAX_OFFSETS;
  return {
    x: (localX - transform.offsetX - fgShift.foregroundX) / transform.scale,
    y: (localY - transform.offsetY - fgShift.foregroundY) / transform.scale,
  };
}

/** Shared screen-space moon coordinates & touch radius synchronized with sky parallax */
export function getMoonScreenMetrics(
  transform: StageTransform,
  parallax?: ParallaxState
): { x: number; y: number; radius: number; hitRadius: number } {
  const p = parallax
    ? computeParallaxLayerOffsets(parallax, transform.scale)
    : ZERO_PARALLAX_OFFSETS;
  const x =
    Math.max(
      transform.width * 0.17,
      Math.min(transform.width * 0.3, transform.offsetX + 68 * transform.scale)
    ) + p.skyX;
  const y = Math.max(transform.height * 0.12, transform.offsetY + 114 * transform.scale) + p.skyY;
  const radius = Math.max(20, 26 * transform.scale);
  const hitRadius = Math.max(40, radius * 1.7);
  return { x, y, radius, hitRadius };
}

const sceneWarmthCache = new WeakMap<SceneState, number>();

export function computeTargetWarmth(scene: SceneState): number {
  const cached = sceneWarmthCache.get(scene);
  if (cached !== undefined) return cached;
  let litCandles = 0;
  for (let i = 0; i < scene.candles.length; i++) {
    if (scene.candles[i].lit) litCandles++;
  }
  const raw = (litCandles + (scene.starLit ? 2.2 : 0)) / 14.2;
  const value = Math.max(0, Math.min(1, raw));
  sceneWarmthCache.set(scene, value);
  return value;
}

export function tryCatchShootingStarAtPoint(
  ambient: RendererAmbientState,
  screenX: number,
  screenY: number,
  transform: StageTransform,
  now: number
): { x: number; y: number } | null {
  const p = computeParallaxLayerOffsets(ambient.parallax, transform.scale);
  return tryCatchShootingStar(
    ambient.magic,
    screenX,
    screenY,
    transform.width,
    transform.height,
    p.skyX,
    p.skyY,
    now
  );
}

export function stepAmbient(
  ambient: RendererAmbientState,
  scene: SceneState,
  now: number,
  reducedMotion: boolean,
  started = false
): AmbientStepEvents {
  const dt = Math.min(0.05, Math.max(0.001, (now - ambient.lastFrameTime) / 1000));
  ambient.lastFrameTime = now;

  stepMagicState(ambient.magic, scene, now, dt, started, reducedMotion);
  stepResetSequence(ambient.resetSequence, now, dt);
  stepSantaVisit(ambient.santaVisit, now);
  const fireEvents = stepFireRescue(ambient.fireRescue, now, dt);
  const snowballSplats = stepSnowballSnowman(ambient.snowman, now, dt);

  const targetWarmth = computeTargetWarmth(scene);
  const lerpRate = Math.min(1, dt * 3.8);
  ambient.warmth += (targetWarmth - ambient.warmth) * lerpRate;

  // Silky exponential low-pass damping for 3D tilt/mouse parallax
  const targetPX = reducedMotion ? 0 : ambient.parallax.targetX;
  const targetPY = reducedMotion ? 0 : ambient.parallax.targetY;
  const parallaxLerp = 1 - Math.exp(-dt * 7.2);
  ambient.parallax.x += (targetPX - ambient.parallax.x) * parallaxLerp;
  ambient.parallax.y += (targetPY - ambient.parallax.y) * parallaxLerp;

  // Smoothly ramp snowfall intensity up/down when the user cycles the crescent moon
  const targetSnowIntensity = scene.skyMode === 'heavy-snow' ? 1 : 0;
  const snowLerp = 1 - Math.exp(-dt * 1.65);
  ambient.snowIntensity += (targetSnowIntensity - ambient.snowIntensity) * snowLerp;
  if (Math.abs(targetSnowIntensity - ambient.snowIntensity) < 0.002) {
    ambient.snowIntensity = targetSnowIntensity;
  }

  const fallMultiplier = reducedMotion ? 0.25 : 1 + ambient.snowIntensity * 0.92;
  const windSwell = reducedMotion
    ? 0
    : ambient.snowIntensity * (0.048 + 0.016 * Math.sin(now * 0.00072));

  const snowIntensity = ambient.snowIntensity;
  const snowList = ambient.snow;
  for (let i = 0; i < snowList.length; i++) {
    const flake = snowList[i];
    // Skip stepping heavy-snow flakes while invisible in calm snowfall mode
    if (flake.intensityThreshold > 0 && snowIntensity <= flake.intensityThreshold) {
      continue;
    }
    const layerWind = flake.layer === 0 ? 0.52 : flake.layer === 1 ? 0.88 : 1.28;
    flake.ny += flake.speedY * dt * fallMultiplier;
    if (windSwell > 0.0005) {
      flake.nx = ((flake.nx + windSwell * layerWind * dt) % 1 + 1) % 1;
    }
    if (flake.ny > 1.04) {
      flake.ny = -0.04;
      flake.nx = Math.random();
    }
  }

  // Advance transient sparkles & smoke
  for (let i = ambient.particles.length - 1; i >= 0; i--) {
    const p = ambient.particles[i];
    if (now < p.bornAt) continue;
    const age = now - p.bornAt;
    if (age >= p.lifeMs) {
      ambient.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'star') {
      p.vx *= 0.985;
      p.vy += 175 * dt;
      if (p.rotation !== undefined && p.spin !== undefined) {
        p.rotation += p.spin * dt;
      }
    } else if (p.kind === 'sparkle') {
      p.vx *= 0.96;
      p.vy += 12 * dt;
    } else {
      p.vx += Math.sin(now * 0.005 + i) * 6 * dt;
      p.radius += 5.5 * dt;
    }
  }

  return { ...fireEvents, snowballSplats };
}

/**
 * Main canvas rendering function (used for both live animation and crisp PNG export)
 */
export function renderChristmasScene(
  ctx: CanvasRenderingContext2D,
  scene: SceneState,
  ambient: RendererAmbientState,
  transform: StageTransform,
  now: number,
  useDirectBackdrop = false,
  bottomBarReservePx = 80
): void {
  const { width, height, scale, offsetX, offsetY } = transform;
  const warmth = ambient.warmth;
  const t = now * 0.001;

  ctx.save();

  // Compute virtual ground horizon in screen pixels
  const horizonY = offsetY + 515 * scale;
  const snowBaseY = offsetY + 565 * scale;

  // Monotonic 2.5D depth offsets (strictly zeroed for centered high-res PNG export)
  const p = useDirectBackdrop
    ? ZERO_PARALLAX_OFFSETS
    : computeParallaxLayerOffsets(ambient.parallax, scale, LIVE_PARALLAX_OFFSETS);

  const treeCenterScreenX = offsetX + TREE_CENTER_X * scale + p.foregroundX;
  const shiftedSnowBaseY = snowBaseY + p.foregroundY;

  const moon = getMoonScreenMetrics(
    transform,
    useDirectBackdrop ? undefined : ambient.parallax
  );
  const moonX = moon.x;
  const moonY = moon.y;
  const moonRadius = moon.radius;
  const moonBaseX = moonX - p.skyX;
  const moonBaseY = moonY - p.skyY;
  const starBaseY = offsetY + STAR_POS.y * scale;

  // Brief crystalline ice-blue lunar flash on tap (~1.15s total)
  let moonFlashBoost = 0;
  if (!useDirectBackdrop && scene.moonFlashAt > 0) {
    const elapsed = now - scene.moonFlashAt;
    if (elapsed >= 0 && elapsed < 1150) {
      if (elapsed < 140) {
        moonFlashBoost = elapsed / 140;
      } else {
        const decay = (elapsed - 140) / 1010;
        moonFlashBoost = Math.pow(1 - decay, 2.4);
      }
    }
  }

  const activeSnowIntensity = useDirectBackdrop
    ? scene.skyMode === 'heavy-snow'
      ? 1
      : 0
    : ambient.snowIntensity;

  if (useDirectBackdrop) {
    // Direct unshifted composite for crisp 1080x1920 PNG export
    paintStaticPainterlyBackdrop(ctx, width, height, horizonY, snowBaseY, scale);
    drawAuroraBorealis(
      ctx,
      width,
      height,
      horizonY,
      scale,
      t,
      ambient.magic,
      0,
      0,
      scene.skyMode === 'aurora'
    );
    drawPainterlyStars(ctx, ambient.skyStars, width, height, scale, t, 0, 0, 0, 0, 'all');
    drawPainterlyCrescentMoon(ctx, moonX, moonY, moonRadius, t, 0);
    drawSleighFlyby(ctx, ambient.magic, width, height, scale, now, 0, 0, moonBaseX, moonBaseY, starBaseY);
    drawSnowFireflies(ctx, ambient.magic, width, snowBaseY, scale, t, 0, 0);
  } else {
    ambient.backdropCache = getOrBuildPainterlyBackdrop(
      ambient.backdropCache,
      width,
      height,
      horizonY,
      snowBaseY,
      scale
    );
    const cache = ambient.backdropCache;
    const fullW = cache.width + cache.bleedX * 2;
    const fullH = cache.height + cache.bleedY * 2;

    // 1. Deepest plane: Painterly midnight-cobalt sky + dappled brushwork frame
    ctx.drawImage(
      cache.skyCanvas,
      -cache.bleedX + p.skyX,
      -cache.bleedY + p.skyY,
      fullW,
      fullH
    );

    // 1b. Gentle Northern Lights (Aurora) blooming softly as Christmas magic rises
    drawAuroraBorealis(ctx, width, height, horizonY, scale, t, ambient.magic, p.skyX, p.skyY);

    // 2. Sky stars & diamond star flares (locked to the deep sky plane)
    drawPainterlyStars(ctx, ambient.skyStars, width, height, scale, t, p.skyX, p.skyY, 0, 0, 'sky');

    // 3. Glowing pulsing crescent moon (locked to the deep sky plane)
    drawPainterlyCrescentMoon(ctx, moonX, moonY, moonRadius, t, moonFlashBoost);

    // 3b. Santa's sleigh & leaping reindeer silhouette gliding through the moon & past the treetop
    drawSleighFlyby(
      ctx,
      ambient.magic,
      width,
      height,
      scale,
      now,
      p.skyX,
      p.skyY,
      moonBaseX,
      moonBaseY,
      starBaseY
    );

    // 3c. Catchable golden shooting stars & stardust wish bursts
    drawShootingStars(ctx, ambient.magic, width, height, scale, now, p.skyX, p.skyY);

    // 4. Mid-far plane: Impressionistic frosted evergreen forest along the horizon
    ctx.drawImage(
      cache.forestCanvas,
      -cache.bleedX + p.forestX,
      -cache.bleedY + p.forestY,
      fullW,
      fullH
    );

    // 5. Far fluffy snow layer drifting softly between the distant pine forest & Christmas tree
    drawFluffySnowLayer(
      ctx,
      ambient.snow,
      ambient.snowAtlas,
      0,
      width,
      height,
      scale,
      t,
      p.farSnowX,
      p.farSnowY,
      activeSnowIntensity
    );

    // 6. Foreground ground plane: Layered sweeping blue snow meadow + snow glints
    ctx.drawImage(
      cache.snowCanvas,
      -cache.bleedX + p.foregroundX,
      -cache.bleedY + p.foregroundY,
      fullW,
      fullH
    );
    drawPainterlyStars(
      ctx,
      ambient.skyStars,
      width,
      height,
      scale,
      t,
      0,
      0,
      p.foregroundX,
      p.foregroundY,
      'snow'
    );

    // 6b. Floating golden winter light motes / fireflies drifting above the snow meadow
    drawSnowFireflies(
      ctx,
      ambient.magic,
      width,
      snowBaseY,
      scale,
      t,
      p.foregroundX,
      p.foregroundY
    );
  }

  // 7. Localized warm candlelight glow ONLY on the immediate snow directly under the tree
  if (warmth > 0.01) {
    const glowSprite = getEffectSprites().warmGlow;
    const rx = 172 * scale;
    const ry = 62 * scale;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, warmth * 0.42);
    ctx.drawImage(
      glowSprite,
      treeCenterScreenX - rx,
      shiftedSnowBaseY + 20 * scale - ry,
      rx * 2,
      ry * 2
    );
    ctx.restore();
  }

  if (useDirectBackdrop) {
    // Far fluffy snow layer behind tree for PNG export
    drawFluffySnowLayer(
      ctx,
      ambient.snow,
      ambient.snowAtlas,
      0,
      width,
      height,
      scale,
      t,
      0,
      0,
      activeSnowIntensity
    );
  }

  // Switch into normalized virtual tree stage coordinates (anchored to foreground depth plane)
  ctx.save();
  ctx.translate(offsetX + p.foregroundX, offsetY + p.foregroundY);
  ctx.scale(scale, scale);

  // 8. Focused warm golden aura strictly framing the lit tree for dramatic cool-blue contrast
  if (warmth > 0.01) {
    drawTreeAmbientGlow(ctx, warmth, t);
  }
  if (!useDirectBackdrop) {
    drawFireAmbientGlow(ctx, ambient.fireRescue, now);
  }

  if (useDirectBackdrop) {
    // Direct full-resolution vector composite for crisp 1080x1920 PNG export
    drawTreeSnowShadow(ctx, warmth);
    drawChristmasTreeFoliage(ctx, warmth);
    if (scene.garlandStyle > 0) {
      drawGarlands(ctx, scene.garlandStyle, scene.garlandChangedAt, now, warmth, t);
    }
    for (const ornament of scene.ornaments) {
      drawOrnament(ctx, ornament, scene, warmth, now);
    }
    drawCandlesBatch(ctx, scene.candles, now, t);
    drawTreetopStar(ctx, scene.starLit, scene.starChangedAt, now, t);
    drawAllGifts(ctx, scene.gifts, warmth, now, t, scene.greetingOpened);
  } else {
    const treeShake = getTreeShakeTransform(ambient.resetSequence, now);
    const resetSeq = ambient.resetSequence;
    const fireSeq = ambient.fireRescue;

    ctx.save();
    if (treeShake.active) {
      ctx.translate(TREE_CENTER_X + treeShake.offsetX, 560);
      ctx.rotate(treeShake.rotation);
      ctx.translate(-TREE_CENTER_X, -560);
    }

    const liveSplit = updateAndDrawCachedTreeStage(
      ctx,
      scene,
      ambient,
      scale,
      warmth,
      now,
      fireSeq.active
    );

    if (fireSeq.active) {
      // Custom fire / charred skeleton / angel magic restoration compositing
      drawTreeSnowShadow(ctx, warmth);

      if (fireSeq.phase === 'angel_magic' && fireSeq.restoreProgress > 0) {
        const sweepY = fireSeq.restoreSweepY;

        // Bottom portion below magic sweep: charred bare branches waiting to be restored
        if (sweepY < 586) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, sweepY, STAGE_W, STAGE_H - sweepY);
          ctx.clip();
          drawCharredBareTree(ctx);
          ctx.restore();
        }

        // Top portion above magic sweep: lush fresh green spruce + fresh candles & star blooming back!
        if (sweepY > 96) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, STAGE_W, sweepY);
          ctx.clip();
          drawChristmasTreeFoliage(ctx, warmth);
          drawCandlesBatch(ctx, scene.candles, now, t);
          drawTreetopStar(ctx, scene.starLit, scene.starChangedAt, now, t);
          ctx.restore();
        }
      } else {
        // Cross-fade smoothly from lush green spruce -> bare charred skeleton during fire
        const greenAlpha = Math.max(0, 1 - fireSeq.charProgress);
        if (greenAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = greenAlpha;
          if (ambient.treeCompositeCache) {
            ctx.drawImage(
              ambient.treeCompositeCache.mainCanvas,
              TREE_CACHE_X,
              TREE_CACHE_Y,
              TREE_CACHE_W,
              TREE_CACHE_H
            );
          }
          if (liveSplit.drawLiveGarland) {
            drawGarlands(ctx, scene.garlandStyle, scene.garlandChangedAt, now, warmth, t);
          }
          for (let i = 0; i < liveSplit.activeOrnaments.length; i++) {
            drawOrnament(ctx, liveSplit.activeOrnaments[i], scene, warmth, now);
          }
          drawCandlesBatch(ctx, scene.candles, now, t);
          drawTreetopStar(ctx, scene.starLit, scene.starChangedAt, now, t);
          ctx.restore();
        }

        if (fireSeq.charProgress > 0.01) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, fireSeq.charProgress);
          drawCharredBareTree(ctx);
          ctx.restore();
        }
      }
    } else {
      // Animated garlands (Style 3 fairy lights, or Style 1/2 during their initial 420ms reveal sweep)
      if (liveSplit.drawLiveGarland) {
        drawGarlands(ctx, scene.garlandStyle, scene.garlandChangedAt, now, warmth, t);
      }

      // Only freshly-placed ornaments still completing their brief 3.6s pendulum swing draw live
      for (let i = 0; i < liveSplit.activeOrnaments.length; i++) {
        drawOrnament(ctx, liveSplit.activeOrnaments[i], scene, warmth, now);
      }

      // Ornaments still clinging briefly to the shaking tree right before popping off
      for (let i = 0; i < resetSeq.fallingOrnaments.length; i++) {
        const fo = resetSeq.fallingOrnaments[i];
        if (now < fo.releaseAt) {
          drawOrnament(ctx, fo.ornament, scene, warmth, now);
        }
      }

      // 13. 12 Fixed Candles + local golden light pools (batched single 'screen' pass)
      drawCandlesBatch(ctx, scene.candles, now, t);

      // 14. Treetop Star (pre-rendered metallic sprites + rotating starburst)
      drawTreetopStar(ctx, scene.starLit, scene.starChangedAt, now, t);

      // 15b. Tree-anchored magic overlays (3-angel golden crown halo & wish shimmer wave)
      drawTreeMagicOverlays(ctx, ambient.magic, now, t);
    }
    ctx.restore(); // end tree shake transform (ground gifts & bulldozer stay grounded in snow)

    // 15. Gifts layered around the special heirloom greeting gift
    for (let i = 0; i < liveSplit.activeBackGifts.length; i++) {
      drawUserGift(ctx, liveSplit.activeBackGifts[i], warmth, now);
    }

    // Animated reset clearing layer (behind the heirloom golden greeting gift so it stays untouched!)
    drawShakeSnowPuffs(ctx, resetSeq, now);
    drawBulldozerExhaust(ctx, resetSeq, now);
    drawFallingGarlandPieces(ctx, resetSeq, now);

    // Fallen ornaments tumbling into the snow & getting scooped offscreen by the bulldozer
    for (let i = 0; i < resetSeq.fallingOrnaments.length; i++) {
      const fo = resetSeq.fallingOrnaments[i];
      if (now < fo.releaseAt) continue;
      const hangDrop = getOrnamentHangDrop(fo.ornament.kind);
      ctx.save();
      ctx.translate(fo.x, fo.y);
      ctx.rotate(fo.rotation);
      ctx.translate(-fo.ornament.x, -(fo.ornament.y + hangDrop * fo.ornament.scale));
      drawOrnament(ctx, fo.ornament, scene, warmth, now);
      ctx.restore();
    }

    // User-placed gifts being pushed smoothly out of frame by the bulldozer
    for (let i = 0; i < resetSeq.pushedGifts.length; i++) {
      const pg = resetSeq.pushedGifts[i];
      ctx.save();
      ctx.translate(pg.x, pg.y);
      ctx.rotate(pg.rotation);
      ctx.translate(-pg.gift.x, -pg.gift.y);
      drawUserGift(ctx, pg.gift, warmth, now);
      ctx.restore();
    }

    // Christmas Elf driving the orange bulldozer across the snow from right to left
    drawElfBulldozer(ctx, resetSeq, now);

    // Cheeky little snowball snowman standing in the snow meadow to the left of the tree
    drawSnowballSnowman(ctx, ambient.snowman, warmth, now);

    // Special heirloom golden greeting gift (chars during fire, renewed when angel restores tree)
    drawSpecialGreetingGift(ctx, warmth, t, scene.greetingOpened, fireSeq);
    if (liveSplit.frontGiftsCanvas) {
      ctx.drawImage(
        liveSplit.frontGiftsCanvas,
        TREE_CACHE_X,
        FRONT_GIFTS_CACHE_Y,
        TREE_CACHE_W,
        FRONT_GIFTS_CACHE_H
      );
    }
    for (let i = 0; i < liveSplit.activeFrontGifts.length; i++) {
      drawUserGift(ctx, liveSplit.activeFrontGifts[i], warmth, now);
    }

    // Fire flames, water jet, Firefighter Santa (Blaulicht helmet) & flying Christmas Angel
    drawFireRescueOverlay(ctx, fireSeq, now);
  }

  // 16. Sparkles & candle blow-out smoke
  drawEffectParticles(ctx, ambient.particles, now);

  ctx.restore(); // exit virtual stage coordinates

  // 17. Mid & foreground soft fluffy snow tufts sweeping closest to the glass
  drawFluffySnowLayer(
    ctx,
    ambient.snow,
    ambient.snowAtlas,
    1,
    width,
    height,
    scale,
    t,
    p.midSnowX,
    p.midSnowY,
    activeSnowIntensity
  );
  drawFluffySnowLayer(
    ctx,
    ambient.snow,
    ambient.snowAtlas,
    2,
    width,
    height,
    scale,
    t,
    p.nearSnowX,
    p.nearSnowY,
    activeSnowIntensity
  );

  // 18. Subtle cool midnight vignette framing the outer corners
  drawSubtleVignette(ctx, width, height);

  // 19. Waving "Ho ho ho!" Santa peeking cheerfully from the bottom-left corner & flying snowballs/screen splats (live only)
  if (!useDirectBackdrop) {
    drawWavingSanta(ctx, ambient.santaVisit, transform, now, bottomBarReservePx);
    drawSnowballScreenEffects(ctx, ambient.snowman, now);
  }

  ctx.restore();
}

const TREE_CACHE_X = 0;
const TREE_CACHE_Y = 92;
const TREE_CACHE_W = 400;
const TREE_CACHE_H = 588;
const FRONT_GIFTS_CACHE_Y = 530;
const FRONT_GIFTS_CACHE_H = 150;
const ORNAMENT_SETTLE_MS = 3650;
const GIFT_SETTLE_MS = 500;
const GARLAND_SETTLE_MS = 440;

interface LiveStageSplit {
  drawLiveGarland: boolean;
  activeOrnaments: PlacedOrnament[];
  activeBackGifts: PlacedGift[];
  activeFrontGifts: PlacedGift[];
  frontGiftsCanvas: HTMLCanvasElement | null;
}

/**
 * Composites all static tree-stage elements (ground shadow, dual-layer spruce tree,
 * static garlands, settled ornaments, and settled gifts) into cached offscreen canvases
 * and rebakes only when lighting, decorations, or viewport scale actually change.
 */
function updateAndDrawCachedTreeStage(
  ctx: CanvasRenderingContext2D,
  scene: SceneState,
  ambient: RendererAmbientState,
  stageScale: number,
  warmth: number,
  now: number,
  skipMainDraw = false
): LiveStageSplit {
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
  const cacheScale = Math.min(2, Math.max(1.25, Math.round(stageScale * dpr * 4) / 4));
  const warmthStep = Math.round(warmth * 24);
  const quantizedWarmth = warmthStep / 24;

  let litMask = 0;
  for (let i = 0; i < scene.candles.length; i++) {
    if (scene.candles[i].lit) litMask |= 1 << i;
  }

  const garlandIsStatic =
    (scene.garlandStyle === 1 || scene.garlandStyle === 2 || scene.garlandStyle === 4) &&
    now - scene.garlandChangedAt >= GARLAND_SETTLE_MS;
  const drawLiveGarland = scene.garlandStyle > 0 && !garlandIsStatic;

  const settledOrnaments: PlacedOrnament[] = [];
  const activeOrnaments: PlacedOrnament[] = [];
  let ornHash = 0;
  for (let i = 0; i < scene.ornaments.length; i++) {
    const o = scene.ornaments[i];
    if (now - o.placedAt >= ORNAMENT_SETTLE_MS) {
      settledOrnaments.push(o);
      ornHash =
        (Math.imul(ornHash, 31) ^
          (Math.round(o.x * 10) + Math.imul(Math.round(o.y * 10), 17) + (o.placedAt | 0))) |
        0;
    } else {
      activeOrnaments.push(o);
    }
  }

  const settledBackGifts: PlacedGift[] = [];
  const settledFrontGifts: PlacedGift[] = [];
  const activeBackGifts: PlacedGift[] = [];
  const activeFrontGifts: PlacedGift[] = [];
  let backGiftHash = 0;
  let frontGiftHash = 0;

  for (let i = 0; i < scene.gifts.length; i++) {
    const g = scene.gifts[i];
    const settled = !g.isSantaSurprise && now - g.placedAt >= GIFT_SETTLE_MS;
    const isFront = g.y >= SPECIAL_GIFT.y;
    if (settled) {
      const h =
        (Math.round(g.x * 10) + Math.imul(Math.round(g.y * 10), 19) + (g.placedAt | 0)) | 0;
      if (isFront) {
        settledFrontGifts.push(g);
        frontGiftHash = (Math.imul(frontGiftHash, 31) ^ h) | 0;
      } else {
        settledBackGifts.push(g);
        backGiftHash = (Math.imul(backGiftHash, 31) ^ h) | 0;
      }
    } else if (isFront) {
      activeFrontGifts.push(g);
    } else {
      activeBackGifts.push(g);
    }
  }

  if (activeBackGifts.length > 1) activeBackGifts.sort((a, b) => a.y - b.y);
  if (activeFrontGifts.length > 1) activeFrontGifts.sort((a, b) => a.y - b.y);

  const key = `${cacheScale}|${warmthStep}|${litMask}|${garlandIsStatic ? scene.garlandStyle : 0}|${settledOrnaments.length}:${ornHash}|${settledBackGifts.length}:${backGiftHash}|${settledFrontGifts.length}:${frontGiftHash}`;

  let cache = ambient.treeCompositeCache;
  if (!cache || cache.key !== key) {
    const mainCanvas = cache ? cache.mainCanvas : document.createElement('canvas');
    const targetW = Math.round(TREE_CACHE_W * cacheScale);
    const targetH = Math.round(TREE_CACHE_H * cacheScale);
    if (mainCanvas.width !== targetW || mainCanvas.height !== targetH) {
      mainCanvas.width = targetW;
      mainCanvas.height = targetH;
    }

    const mCtx = mainCanvas.getContext('2d');
    if (mCtx) {
      mCtx.setTransform(1, 0, 0, 1, 0, 0);
      mCtx.clearRect(0, 0, targetW, targetH);
      mCtx.setTransform(cacheScale, 0, 0, cacheScale, -TREE_CACHE_X * cacheScale, -TREE_CACHE_Y * cacheScale);

      drawTreeSnowShadow(mCtx, quantizedWarmth);
      drawChristmasTreeFoliage(mCtx, quantizedWarmth);
      if (garlandIsStatic) {
        drawGarlands(mCtx, scene.garlandStyle, 0, GARLAND_SETTLE_MS + 1000, quantizedWarmth, 0);
      }
      for (let i = 0; i < settledOrnaments.length; i++) {
        drawOrnament(mCtx, settledOrnaments[i], scene, quantizedWarmth, now);
      }
      if (settledBackGifts.length > 0) {
        settledBackGifts.sort((a, b) => a.y - b.y);
        for (let i = 0; i < settledBackGifts.length; i++) {
          drawUserGift(mCtx, settledBackGifts[i], quantizedWarmth, now);
        }
      }
    }

    let frontGiftsCanvas = cache ? cache.frontGiftsCanvas : null;
    const hasFrontGifts = settledFrontGifts.length > 0;
    if (hasFrontGifts) {
      if (!frontGiftsCanvas) {
        frontGiftsCanvas = document.createElement('canvas');
      }
      const fgW = Math.round(TREE_CACHE_W * cacheScale);
      const fgH = Math.round(FRONT_GIFTS_CACHE_H * cacheScale);
      if (frontGiftsCanvas.width !== fgW || frontGiftsCanvas.height !== fgH) {
        frontGiftsCanvas.width = fgW;
        frontGiftsCanvas.height = fgH;
      }
      const fCtx = frontGiftsCanvas.getContext('2d');
      if (fCtx) {
        fCtx.setTransform(1, 0, 0, 1, 0, 0);
        fCtx.clearRect(0, 0, fgW, fgH);
        fCtx.setTransform(
          cacheScale,
          0,
          0,
          cacheScale,
          -TREE_CACHE_X * cacheScale,
          -FRONT_GIFTS_CACHE_Y * cacheScale
        );
        settledFrontGifts.sort((a, b) => a.y - b.y);
        for (let i = 0; i < settledFrontGifts.length; i++) {
          drawUserGift(fCtx, settledFrontGifts[i], quantizedWarmth, now);
        }
      }
    }

    cache = {
      mainCanvas,
      frontGiftsCanvas,
      hasFrontGifts,
      cacheScale,
      key,
    };
    ambient.treeCompositeCache = cache;
  }

  if (!skipMainDraw) {
    ctx.drawImage(cache.mainCanvas, TREE_CACHE_X, TREE_CACHE_Y, TREE_CACHE_W, TREE_CACHE_H);
  }

  return {
    drawLiveGarland,
    activeOrnaments,
    activeBackGifts,
    activeFrontGifts,
    frontGiftsCanvas: cache.hasFrontGifts ? cache.frontGiftsCanvas : null,
  };
}

interface EffectSpriteCache {
  warmGlow: HTMLCanvasElement;
  goldBead: HTMLCanvasElement;
  candleBody: HTMLCanvasElement;
  starburst: HTMLCanvasElement;
  starUnlit: HTMLCanvasElement;
  starLit: HTMLCanvasElement;
  specialGiftBody: HTMLCanvasElement;
  charredSpecialGiftBody: HTMLCanvasElement;
  vignette: HTMLCanvasElement;
}

let cachedEffectSprites: EffectSpriteCache | null = null;

function createMetallicStarSprite(isLit: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const outerR = 25;
  const innerR = 9.2;
  ctx.save();
  ctx.scale(2, 2);
  ctx.translate(32, 32);

  // Gleaming metallic tubular socket stem resting on the spruce tip
  const stemGrad = ctx.createLinearGradient(-3.5, 8, 3.5, 22);
  stemGrad.addColorStop(0, '#6e4c14');
  stemGrad.addColorStop(0.45, '#f6df98');
  stemGrad.addColorStop(0.8, '#9b6e22');
  stemGrad.addColorStop(1, '#583b0e');
  ctx.fillStyle = stemGrad;
  ctx.beginPath();
  ctx.roundRect(-2.6, 8, 5.2, 15.5, 1.5);
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    const aOuter = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const aPrev = aOuter - Math.PI / 5;
    const aNext = aOuter + Math.PI / 5;

    const ox = Math.cos(aOuter) * outerR;
    const oy = Math.sin(aOuter) * outerR;
    const px = Math.cos(aPrev) * innerR;
    const py = Math.sin(aPrev) * innerR;
    const nx = Math.cos(aNext) * innerR;
    const ny = Math.sin(aNext) * innerR;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(px, py);
    ctx.lineTo(ox, oy);
    ctx.closePath();
    const brightGrad = ctx.createLinearGradient(0, 0, ox, oy);
    brightGrad.addColorStop(0, isLit ? '#fff9d6' : '#f2dd9e');
    brightGrad.addColorStop(0.6, isLit ? '#ffe588' : '#d6b05c');
    brightGrad.addColorStop(1, isLit ? '#fff4be' : '#b78936');
    ctx.fillStyle = brightGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ox, oy);
    ctx.lineTo(nx, ny);
    ctx.closePath();
    const darkGrad = ctx.createLinearGradient(0, 0, ox, oy);
    darkGrad.addColorStop(0, isLit ? '#d79626' : '#8d621d');
    darkGrad.addColorStop(0.7, isLit ? '#9c6412' : '#5e3d0c');
    darkGrad.addColorStop(1, isLit ? '#c48622' : '#7b5216');
    ctx.fillStyle = darkGrad;
    ctx.fill();

    ctx.strokeStyle = isLit ? 'rgba(255, 252, 224, 0.8)' : 'rgba(246, 225, 162, 0.45)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ox, oy);
    ctx.stroke();
  }

  const centerGlow = ctx.createRadialGradient(0, 0, 0.8, 0, 0, 9);
  centerGlow.addColorStop(0, isLit ? '#ffffff' : '#fff0be');
  centerGlow.addColorStop(0.55, isLit ? 'rgba(255, 236, 152, 0.55)' : 'rgba(235, 198, 108, 0.22)');
  centerGlow.addColorStop(1, 'rgba(255, 226, 128, 0)');
  ctx.fillStyle = centerGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return canvas;
}

function createSpecialGiftBodySprite(): HTMLCanvasElement {
  const { width: w, height: h } = SPECIAL_GIFT;
  const logicalW = 100;
  const logicalH = 84;
  const canvas = document.createElement('canvas');
  canvas.width = logicalW * 2;
  canvas.height = logicalH * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const x = logicalW * 0.5;
  const y = 46;
  const left = x - w * 0.5;
  const top = y - h * 0.5;

  ctx.save();
  ctx.scale(2, 2);

  // Snow shadow
  ctx.fillStyle = 'rgba(18, 30, 56, 0.36)';
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.5 + 2, w * 0.58, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep royal crimson heirloom box with rich shading
  const boxGrad = ctx.createLinearGradient(left, top, left + w, top + h);
  boxGrad.addColorStop(0, '#b52336');
  boxGrad.addColorStop(0.55, '#8c1727');
  boxGrad.addColorStop(1, '#5e0e19');
  ctx.fillStyle = boxGrad;
  ctx.beginPath();
  ctx.roundRect(left, top + 8, w, h - 8, 4);
  ctx.fill();

  // Delicate gold-leaf border frame on front
  ctx.strokeStyle = 'rgba(244, 208, 118, 0.48)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 3.5, top + 11.5, w - 7, h - 15);

  // Overhanging lid
  const lidGrad = ctx.createLinearGradient(left - 2, top, left + w + 2, top + 10);
  lidGrad.addColorStop(0, '#cc2c41');
  lidGrad.addColorStop(0.5, '#a11d2f');
  lidGrad.addColorStop(1, '#711220');
  ctx.fillStyle = lidGrad;
  ctx.beginPath();
  ctx.roundRect(left - 2, top, w + 4, 10, 3);
  ctx.fill();

  // Gleaming golden satin ribbon
  const goldGrad = ctx.createLinearGradient(x - 6, top, x + 6, top + h);
  goldGrad.addColorStop(0, '#fff2bc');
  goldGrad.addColorStop(0.35, '#ecc15b');
  goldGrad.addColorStop(0.75, '#c48d28');
  goldGrad.addColorStop(1, '#f4d37c');
  ctx.fillStyle = goldGrad;
  ctx.fillRect(x - 5.2, top, 10.4, h);
  ctx.fillRect(left, y + 1, w, 7.2);

  // Ornate golden bow on top
  for (const dir of [-1, 1]) {
    ctx.fillStyle = goldGrad;
    ctx.strokeStyle = '#996a19';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(x, top + 1);
    ctx.bezierCurveTo(x + dir * 7, top - 14, x + dir * 19, top - 9, x + dir * 13, top + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, top + 1);
    ctx.bezierCurveTo(x + dir * 4, top - 9, x + dir * 11, top - 5, x + dir * 7.5, top + 1);
    ctx.closePath();
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
  }

  // Center golden bow knot
  ctx.fillStyle = '#f8dc8c';
  ctx.strokeStyle = '#9e6f1e';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(x, top + 0.5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  return canvas;
}

function createCharredSpecialGiftBodySprite(): HTMLCanvasElement {
  const { width: w, height: h } = SPECIAL_GIFT;
  const logicalW = 100;
  const logicalH = 84;
  const canvas = document.createElement('canvas');
  canvas.width = logicalW * 2;
  canvas.height = logicalH * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const x = logicalW * 0.5;
  const y = 46;
  const left = x - w * 0.5;
  const top = y - h * 0.5;

  ctx.save();
  ctx.scale(2, 2);

  // Dark soot & ash ring on the snow underneath
  const ashRing = ctx.createRadialGradient(x, y + h * 0.5 + 1, 6, x, y + h * 0.5 + 1, w * 0.68);
  ashRing.addColorStop(0, 'rgba(12, 11, 14, 0.62)');
  ashRing.addColorStop(0.65, 'rgba(26, 24, 28, 0.36)');
  ashRing.addColorStop(1, 'rgba(26, 24, 28, 0)');
  ctx.fillStyle = ashRing;
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.5 + 2, w * 0.68, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Charred charcoal box body
  const boxGrad = ctx.createLinearGradient(left, top, left + w, top + h);
  boxGrad.addColorStop(0, '#363031');
  boxGrad.addColorStop(0.48, '#1f1c1e');
  boxGrad.addColorStop(1, '#100e11');
  ctx.fillStyle = boxGrad;
  ctx.beginPath();
  ctx.roundRect(left, top + 8, w, h - 8, 4);
  ctx.fill();

  // Faint scorched border & subtle ash cracks
  ctx.strokeStyle = 'rgba(116, 104, 96, 0.28)';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(left + 3.5, top + 11.5, w - 7, h - 15);

  ctx.strokeStyle = 'rgba(8, 7, 9, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(left + 9, top + 14);
  ctx.lineTo(left + 15, top + 21);
  ctx.lineTo(left + 12, top + 28);
  ctx.moveTo(left + w - 11, top + 16);
  ctx.lineTo(left + w - 17, top + 24);
  ctx.stroke();

  // Slightly warped, charred lid
  ctx.save();
  ctx.translate(x, top + 5);
  ctx.rotate(-0.025);
  const lidGrad = ctx.createLinearGradient(-w * 0.5 - 2, -5, w * 0.5 + 2, 5);
  lidGrad.addColorStop(0, '#3f383a');
  lidGrad.addColorStop(0.5, '#252124');
  lidGrad.addColorStop(1, '#131114');
  ctx.fillStyle = lidGrad;
  ctx.beginPath();
  ctx.roundRect(-w * 0.5 - 2, -5, w + 4, 10, 3);
  ctx.fill();
  ctx.restore();

  // Singed ash-brown ribbon (dull & burnt instead of gleaming gold)
  const ribbonGrad = ctx.createLinearGradient(x - 6, top, x + 6, top + h);
  ribbonGrad.addColorStop(0, '#5a5046');
  ribbonGrad.addColorStop(0.45, '#3b342f');
  ribbonGrad.addColorStop(1, '#231f1d');
  ctx.fillStyle = ribbonGrad;
  ctx.fillRect(x - 5.2, top + 1, 10.4, h - 1);
  ctx.fillRect(left, y + 1, w, 7.2);

  // Drooping, wilted scorched bow loops on top
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#332d29';
    ctx.strokeStyle = '#181515';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(x, top + 2.5);
    ctx.bezierCurveTo(
      x + dir * 6,
      top - 6.5,
      x + dir * 16,
      top - 2,
      x + dir * 12,
      top + 4.5
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Charred center bow knot
  ctx.fillStyle = '#473f39';
  ctx.strokeStyle = '#191616';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(x, top + 2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle dark soot blotches across the box
  ctx.fillStyle = 'rgba(10, 9, 11, 0.36)';
  ctx.beginPath();
  ctx.ellipse(left + 16, top + 25, 8, 5, -0.3, 0, Math.PI * 2);
  ctx.ellipse(left + w - 14, top + 31, 9, 5.5, 0.25, 0, Math.PI * 2);
  ctx.ellipse(x + 2, top + 14, 11, 4.5, 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return canvas;
}

function getEffectSprites(): EffectSpriteCache {
  if (cachedEffectSprites) return cachedEffectSprites;

  // 1. Warm golden candlelight & fairy-light halo sprite
  const warmGlow = document.createElement('canvas');
  warmGlow.width = 96;
  warmGlow.height = 96;
  const wCtx = warmGlow.getContext('2d');
  if (wCtx) {
    const g = wCtx.createRadialGradient(48, 48, 2, 48, 48, 48);
    g.addColorStop(0, 'rgba(255, 236, 162, 0.92)');
    g.addColorStop(0.34, 'rgba(255, 194, 88, 0.42)');
    g.addColorStop(0.7, 'rgba(255, 152, 54, 0.12)');
    g.addColorStop(1, 'rgba(255, 140, 40, 0)');
    wCtx.fillStyle = g;
    wCtx.fillRect(0, 0, 96, 96);
  }

  // 2. Glossy golden pearl bead sprite (replaces ~90 radial gradients/frame in Style 1 garland)
  const goldBead = document.createElement('canvas');
  goldBead.width = 24;
  goldBead.height = 24;
  const bCtx = goldBead.getContext('2d');
  if (bCtx) {
    const g = bCtx.createRadialGradient(9.5, 9.2, 1, 12, 12, 10.5);
    g.addColorStop(0, '#fff7d6');
    g.addColorStop(0.55, '#e5b349');
    g.addColorStop(1, '#9d6c1c');
    bCtx.fillStyle = g;
    bCtx.beginPath();
    bCtx.arc(12, 12, 10.5, 0, Math.PI * 2);
    bCtx.fill();
  }

  // 3. Pre-rendered brass holder + cream wax candle + wick (anchor at (20, 48) in 2x sprite)
  const candleBody = document.createElement('canvas');
  candleBody.width = 40;
  candleBody.height = 64;
  const cCtx = candleBody.getContext('2d');
  if (cCtx) {
    cCtx.save();
    cCtx.scale(2, 2);
    const cx = 10;
    const cy = 24;

    const holderGrad = cCtx.createLinearGradient(cx - 6, cy, cx + 6, cy + 6);
    holderGrad.addColorStop(0, '#a67521');
    holderGrad.addColorStop(0.5, '#f2cf75');
    holderGrad.addColorStop(1, '#8c5e14');
    cCtx.fillStyle = holderGrad;
    cCtx.beginPath();
    cCtx.ellipse(cx, cy + 2, 6.2, 2.8, 0, 0, Math.PI * 2);
    cCtx.fill();

    const candleH = 18;
    const candleW = 5.4;
    const waxGrad = cCtx.createLinearGradient(cx - candleW * 0.5, cy - candleH, cx + candleW * 0.5, cy);
    waxGrad.addColorStop(0, '#ebe0c9');
    waxGrad.addColorStop(0.45, '#fffaf0');
    waxGrad.addColorStop(1, '#cab99c');
    cCtx.fillStyle = waxGrad;
    cCtx.beginPath();
    cCtx.roundRect(cx - candleW * 0.5, cy - candleH, candleW, candleH + 1, [2, 2, 1, 1]);
    cCtx.fill();

    cCtx.strokeStyle = '#2d241e';
    cCtx.lineWidth = 1.1;
    cCtx.beginPath();
    cCtx.moveTo(cx, cy - candleH);
    cCtx.lineTo(cx, cy - candleH - 3.6);
    cCtx.stroke();
    cCtx.restore();
  }

  // 4. Pre-rendered 12-ray golden starburst sprite for treetop star
  const starburst = document.createElement('canvas');
  starburst.width = 192;
  starburst.height = 192;
  const sCtx = starburst.getContext('2d');
  if (sCtx) {
    sCtx.save();
    sCtx.translate(96, 96);
    const aura = sCtx.createRadialGradient(0, 0, 4, 0, 0, 92);
    aura.addColorStop(0, 'rgba(255, 245, 195, 0.78)');
    aura.addColorStop(0.32, 'rgba(255, 210, 102, 0.36)');
    aura.addColorStop(0.7, 'rgba(255, 178, 68, 0.1)');
    aura.addColorStop(1, 'rgba(255, 160, 50, 0)');
    sCtx.fillStyle = aura;
    sCtx.beginPath();
    sCtx.arc(0, 0, 92, 0, Math.PI * 2);
    sCtx.fill();

    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12;
      const len = i % 2 === 0 ? 58 : 36;
      const ex = Math.cos(ang) * len;
      const ey = Math.sin(ang) * len;
      const rayGrad = sCtx.createLinearGradient(0, 0, ex, ey);
      rayGrad.addColorStop(0, 'rgba(255, 248, 214, 0.68)');
      rayGrad.addColorStop(1, 'rgba(255, 220, 120, 0)');
      sCtx.strokeStyle = rayGrad;
      sCtx.lineWidth = i % 2 === 0 ? 2.2 : 1.2;
      sCtx.beginPath();
      sCtx.moveTo(0, 0);
      sCtx.lineTo(ex, ey);
      sCtx.stroke();
    }
    sCtx.restore();
  }

  // 5. Pre-rendered subtle cool midnight outer vignette
  const vignette = document.createElement('canvas');
  vignette.width = 128;
  vignette.height = 128;
  const vCtx = vignette.getContext('2d');
  if (vCtx) {
    const g = vCtx.createRadialGradient(64, 59, 44, 64, 64, 102);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, 'rgba(3, 8, 22, 0.36)');
    vCtx.fillStyle = g;
    vCtx.fillRect(0, 0, 128, 128);
  }

  cachedEffectSprites = {
    warmGlow,
    goldBead,
    candleBody,
    starburst,
    starUnlit: createMetallicStarSprite(false),
    starLit: createMetallicStarSprite(true),
    specialGiftBody: createSpecialGiftBodySprite(),
    charredSpecialGiftBody: createCharredSpecialGiftBodySprite(),
    vignette,
  };
  return cachedEffectSprites;
}

function drawTreeAmbientGlow(
  ctx: CanvasRenderingContext2D,
  warmth: number,
  t: number
): void {
  const sprites = getEffectSprites();
  const pulse = 0.96 + 0.04 * Math.sin(t * 2.4);
  const r = 198 * pulse;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = Math.min(1, warmth * 0.34);
  ctx.drawImage(sprites.warmGlow, TREE_CENTER_X - r, 362 - r, r * 2, r * 2);
  ctx.restore();
}

function drawTreeSnowShadow(ctx: CanvasRenderingContext2D, warmth: number): void {
  ctx.save();

  // Soft broad grounding shadow in the winter snow beneath the rounded spruce hem
  const shadowGrad = ctx.createRadialGradient(
    TREE_CENTER_X,
    574,
    14,
    TREE_CENTER_X,
    574,
    154
  );
  shadowGrad.addColorStop(0, `rgba(14, 24, 46, ${(0.44 - warmth * 0.1).toFixed(3)})`);
  shadowGrad.addColorStop(0.58, `rgba(22, 38, 68, ${(0.24 - warmth * 0.05).toFixed(3)})`);
  shadowGrad.addColorStop(1, 'rgba(22, 38, 68, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(TREE_CENTER_X, 574, 156, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deeper contact shadow directly beneath the lowest central evergreen fronds
  const coreShadow = ctx.createRadialGradient(
    TREE_CENTER_X,
    566,
    8,
    TREE_CENTER_X,
    566,
    86
  );
  coreShadow.addColorStop(0, `rgba(8, 16, 32, ${(0.42 - warmth * 0.08).toFixed(3)})`);
  coreShadow.addColorStop(0.65, `rgba(14, 24, 46, ${(0.18 - warmth * 0.04).toFixed(3)})`);
  coreShadow.addColorStop(1, 'rgba(14, 24, 46, 0)');
  ctx.fillStyle = coreShadow;
  ctx.beginPath();
  ctx.ellipse(TREE_CENTER_X, 566, 86, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawChristmasTreeFoliage(ctx: CanvasRenderingContext2D, warmth: number): void {
  drawRealisticSpruceTree(ctx, warmth);
}

function drawGarlands(
  ctx: CanvasRenderingContext2D,
  style: GarlandStyle,
  changedAt: number,
  now: number,
  warmth: number,
  t: number
): void {
  const reveal = Math.max(0, Math.min(1, (now - changedAt) / 420));
  const easedReveal = 1 - Math.pow(1 - reveal, 3);

  const swags =
    style === 4
      ? [
          { yLeft: 212, yRight: 180, sag: 11 },
          { yLeft: 298, yRight: 254, sag: 15 },
          { yLeft: 388, yRight: 336, sag: 17 },
          { yLeft: 480, yRight: 422, sag: 19 },
        ]
      : [
          { yLeft: 186, yRight: 204, sag: 24 },
          { yLeft: 260, yRight: 286, sag: 32 },
          { yLeft: 342, yRight: 374, sag: 38 },
          { yLeft: 426, yRight: 462, sag: 42 },
        ];

  ctx.save();
  for (let sIdx = 0; sIdx < swags.length; sIdx++) {
    const sw = swags[sIdx];
    const leftHalf = getTreeHalfWidthAtY(sw.yLeft) * 0.86;
    const rightHalf = getTreeHalfWidthAtY(sw.yRight) * 0.9;

    const x0 = TREE_CENTER_X - leftHalf;
    const y0 = sw.yLeft;
    const x2 = TREE_CENTER_X + rightHalf;
    const y2 = sw.yRight;
    const cx = (x0 + x2) * 0.5;
    const cy = Math.max(y0, y2) + sw.sag;

    // Sample quadratic bezier points up to easedReveal
    const samplePoint = (u: number) => {
      const inv = 1 - u;
      return {
        x: inv * inv * x0 + 2 * inv * u * cx + u * u * x2,
        y: inv * inv * y0 + 2 * inv * u * cy + u * u * y2,
      };
    };

    if (style === 1) {
      // Style 1: Golden Pearl Garland
      const beadCount = 15 + sIdx * 5;
      const maxBeads = Math.max(1, Math.floor(beadCount * easedReveal));

      // Delicate connecting gold thread
      ctx.strokeStyle = 'rgba(210, 168, 72, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= maxBeads; i++) {
        const pt = samplePoint(i / beadCount);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      const beadSprite = getEffectSprites().goldBead;
      for (let i = 0; i <= maxBeads; i++) {
        const pt = samplePoint(i / beadCount);
        const r = 3.2 + (i % 2 === 0 ? 0.8 : 0);
        const d = r * 2.28;
        ctx.drawImage(beadSprite, pt.x - d * 0.5, pt.y - d * 0.5, d, d);
      }
    } else if (style === 2) {
      // Style 2: Plush Golden Foil Lametta Tinsel Garland
      const curveSteps = 30;
      const maxCurveSteps = Math.max(2, Math.floor(curveSteps * easedReveal));

      // Soft dark contact shadow behind the garland so bright gold pops against evergreen boughs
      ctx.strokeStyle = 'rgba(10, 14, 18, 0.36)';
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= maxCurveSteps; i++) {
        const pt = samplePoint(i / curveSteps);
        if (i === 0) ctx.moveTo(pt.x, pt.y + 2.6);
        else ctx.lineTo(pt.x, pt.y + 2.6);
      }
      ctx.stroke();

      // Warm antique-gold inner twisted core
      ctx.strokeStyle = '#9c6812';
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      for (let i = 0; i <= maxCurveSteps; i++) {
        const pt = samplePoint(i / curveSteps);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // Deterministic PRNG per swag so bristles remain steady during reveal & caching
      let seed = ((sIdx + 1) * 2654435761) >>> 0;
      const nextRand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      const stationCount = 68 + sIdx * 18;
      const maxStations = Math.max(3, Math.floor(stationCount * easedReveal));

      // Pre-collect bristle coordinates per metallic tone layer for fast batched strokes
      const deepGoldSegs: number[] = [];
      const richGoldSegs: number[] = [];
      const brightGoldSegs: number[] = [];
      const highlightSegs: number[] = [];
      const glintDots: number[] = [];

      for (let i = 0; i <= stationCount; i++) {
        const u = i / stationCount;
        const pt = samplePoint(u);
        const dx = 2 * (1 - u) * (cx - x0) + 2 * u * (x2 - cx);
        const dy = 2 * (1 - u) * (cy - y0) + 2 * u * (y2 - cy);
        const tanAngle = Math.atan2(dy, dx);
        const endTaper = 0.62 + 0.38 * Math.min(1, u * 10, (1 - u) * 10);
        const visible = i <= maxStations;

        // 7 radiating fine foil bristles per station (3-4 per side + angled cross-strands)
        for (let b = 0; b < 7; b++) {
          const r1 = nextRand();
          const r2 = nextRand();
          const r3 = nextRand();
          const r4 = nextRand();
          if (!visible) continue;

          const side = b % 2 === 0 ? 1 : -1;
          // Outward splayed bristle angle with natural feathering variation
          const splay = side * (0.48 + r1 * 1.15) + (r2 - 0.5) * 0.42;
          const angle = tanAngle + splay;
          const baseJitter = (r3 - 0.5) * 2.6;
          const perpAngle = tanAngle + Math.PI * 0.5;
          const bx = pt.x + Math.cos(perpAngle) * baseJitter;
          const by = pt.y + Math.sin(perpAngle) * baseJitter;
          const len = (5.2 + r4 * 5.2) * endTaper;
          const ex = bx + Math.cos(angle) * len;
          const ey = by + Math.sin(angle) * len;

          if (b === 0 || b === 1) {
            deepGoldSegs.push(bx, by, ex, ey);
          } else if (b === 2 || b === 3 || b === 4) {
            richGoldSegs.push(bx, by, ex, ey);
          } else if (b === 5) {
            brightGoldSegs.push(bx, by, ex, ey);
          } else {
            // Luminous top-catching foil needles slightly shorter and crisper
            const hx = bx + Math.cos(angle) * len * 0.88;
            const hy = by + Math.sin(angle) * len * 0.88;
            highlightSegs.push(bx, by, hx, hy);
            if (r1 > 0.58) {
              glintDots.push(
                bx + Math.cos(angle) * len * (0.42 + r2 * 0.42),
                by + Math.sin(angle) * len * (0.42 + r2 * 0.42),
                0.75 + r3 * 0.65
              );
            }
          }
        }
      }

      const strokeBatch = (segs: number[], color: string, width: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k < segs.length; k += 4) {
          ctx.moveTo(segs[k], segs[k + 1]);
          ctx.lineTo(segs[k + 2], segs[k + 3]);
        }
        ctx.stroke();
      };

      // Layer 1: Warm bronze-gold under-bristles for depth
      strokeBatch(deepGoldSegs, '#b97e1a', 1.5);
      // Layer 2: Rich saturated metallic gold main plush body
      strokeBatch(richGoldSegs, '#e8b638', 1.25);
      // Layer 3: Sunlit champagne-gold outer sheen
      strokeBatch(brightGoldSegs, '#f9dc79', 1.05);
      // Layer 4: Crisp white-gold foil glints (subtly brightened by candlelight warmth)
      strokeBatch(
        highlightSegs,
        `rgba(255, 246, 198, ${(0.76 + warmth * 0.22).toFixed(3)})`,
        0.82
      );

      // Tiny crisp specular sparkle flecks along the golden Lametta
      ctx.fillStyle = `rgba(255, 252, 228, ${(0.72 + warmth * 0.26).toFixed(3)})`;
      ctx.beginPath();
      for (let k = 0; k < glintDots.length; k += 3) {
        const gx = glintDots[k];
        const gy = glintDots[k + 1];
        const gr = glintDots[k + 2];
        ctx.moveTo(gx + gr, gy);
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (style === 3) {
      // Style 3: Shimmering Fairy-Light & Silver-Gold Star Garland
      const steps = 26;
      const maxSteps = Math.max(2, Math.floor(steps * easedReveal));

      ctx.strokeStyle = 'rgba(226, 214, 178, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= maxSteps; i++) {
        const pt = samplePoint(i / steps);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      const lightCount = 10 + sIdx * 3;
      const maxLights = Math.max(1, Math.floor(lightCount * easedReveal));
      const warmGlow = getEffectSprites().warmGlow;

      // Batch all warm micro halos using cached glow sprite (zero per-frame radial gradients)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i <= maxLights; i++) {
        const pt = samplePoint(i / lightCount);
        const flicker = 0.68 + 0.32 * Math.sin(t * 3.1 + sIdx * 2.1 + i * 1.4);
        const r = 11 * flicker;
        ctx.globalAlpha = 0.62 * flicker;
        ctx.drawImage(warmGlow, pt.x - r, pt.y - r, r * 2, r * 2);
      }
      ctx.restore();

      // Crisp star bulbs in one single fill call
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      for (let i = 0; i <= maxLights; i++) {
        const pt = samplePoint(i / lightCount);
        ctx.moveTo(pt.x + 2.2, pt.y);
        ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (style === 4) {
      // Style 4: Plush Shimmering Crimson-Red Metallic Tinsel Garland
      const curveSteps = 32;
      const maxCurveSteps = Math.max(2, Math.floor(curveSteps * easedReveal));

      // Rich soft contact shadow behind the plush red boa so it stands out vividly on dark spruce
      ctx.strokeStyle = 'rgba(14, 4, 8, 0.42)';
      ctx.lineWidth = 15.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= maxCurveSteps; i++) {
        const pt = samplePoint(i / curveSteps);
        if (i === 0) ctx.moveTo(pt.x, pt.y + 2.8);
        else ctx.lineTo(pt.x, pt.y + 2.8);
      }
      ctx.stroke();

      // Deep ruby twisted inner core
      ctx.strokeStyle = '#6f0612';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      for (let i = 0; i <= maxCurveSteps; i++) {
        const pt = samplePoint(i / curveSteps);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // Deterministic PRNG per swag so plush red foil needles remain rock-steady
      let seed = ((sIdx + 17) * 2654435761) >>> 0;
      const nextRand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      const stationCount = 76 + sIdx * 20;
      const maxStations = Math.max(3, Math.floor(stationCount * easedReveal));

      const deepRedSegs: number[] = [];
      const crimsonSegs: number[] = [];
      const brightRedSegs: number[] = [];
      const foilSpecularSegs: number[] = [];
      const glintDots: number[] = [];

      for (let i = 0; i <= stationCount; i++) {
        const u = i / stationCount;
        const pt = samplePoint(u);
        const dx = 2 * (1 - u) * (cx - x0) + 2 * u * (x2 - cx);
        const dy = 2 * (1 - u) * (cy - y0) + 2 * u * (y2 - cy);
        const tanAngle = Math.atan2(dy, dx);
        const endTaper = 0.68 + 0.32 * Math.min(1, u * 11, (1 - u) * 11);
        const visible = i <= maxStations;

        // 9 dense radiating fine foil strands per station for a lush, fluffy red boa look
        for (let b = 0; b < 9; b++) {
          const r1 = nextRand();
          const r2 = nextRand();
          const r3 = nextRand();
          const r4 = nextRand();
          if (!visible) continue;

          const side = b % 2 === 0 ? 1 : -1;
          const splay = side * (0.45 + r1 * 1.18) + (r2 - 0.5) * 0.48;
          const angle = tanAngle + splay;
          const baseJitter = (r3 - 0.5) * 3.2;
          const perpAngle = tanAngle + Math.PI * 0.5;
          const bx = pt.x + Math.cos(perpAngle) * baseJitter;
          const by = pt.y + Math.sin(perpAngle) * baseJitter;
          const len = (5.8 + r4 * 6.0) * endTaper;
          const ex = bx + Math.cos(angle) * len;
          const ey = by + Math.sin(angle) * len;

          if (b === 0 || b === 1) {
            deepRedSegs.push(bx, by, ex, ey);
          } else if (b === 2 || b === 3 || b === 4) {
            crimsonSegs.push(bx, by, ex, ey);
          } else if (b === 5 || b === 6) {
            brightRedSegs.push(bx, by, ex, ey);
          } else {
            const hx = bx + Math.cos(angle) * len * 0.86;
            const hy = by + Math.sin(angle) * len * 0.86;
            foilSpecularSegs.push(bx, by, hx, hy);
            if (r1 > 0.52) {
              glintDots.push(
                bx + Math.cos(angle) * len * (0.38 + r2 * 0.46),
                by + Math.sin(angle) * len * (0.38 + r2 * 0.46),
                0.72 + r3 * 0.72
              );
            }
          }
        }
      }

      const strokeBatch = (segs: number[], color: string, width: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k < segs.length; k += 4) {
          ctx.moveTo(segs[k], segs[k + 1]);
          ctx.lineTo(segs[k + 2], segs[k + 3]);
        }
        ctx.stroke();
      };

      // Layer 1: Deep ruby shadow foil for rich plush volume
      strokeBatch(deepRedSegs, '#8d0816', 1.65);
      // Layer 2: Saturated festive crimson main tinsel needles
      strokeBatch(crimsonSegs, '#d01224', 1.32);
      // Layer 3: Bright metallic ruby-scarlet outer sheen
      strokeBatch(brightRedSegs, '#f42b3f', 1.08);
      // Layer 4: Sparkling pink-silver foil reflections (boosted by candlelight warmth)
      strokeBatch(
        foilSpecularSegs,
        `rgba(255, 168, 178, ${(0.72 + warmth * 0.24).toFixed(3)})`,
        0.82
      );

      // Tiny crisp white-rose metallic glitter glints along the red tinsel
      ctx.fillStyle = `rgba(255, 236, 240, ${(0.72 + warmth * 0.26).toFixed(3)})`;
      ctx.beginPath();
      for (let k = 0; k < glintDots.length; k += 3) {
        const gx = glintDots[k];
        const gy = glintDots[k + 1];
        const gr = glintDots[k + 2];
        ctx.moveTo(gx + gr, gy);
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
  ctx.restore();
}

// Reusable per-frame scratch buffers for batched candle flame rendering (max 16 candles, zero GC)
const CANDLE_MAX_BATCH = 16;
const candleLitIdx = new Int8Array(CANDLE_MAX_BATCH);
const candleIgnite = new Float32Array(CANDLE_MAX_BATCH);
const candleSway = new Float32Array(CANDLE_MAX_BATCH);
const candleFlameH = new Float32Array(CANDLE_MAX_BATCH);
const candleFlameW = new Float32Array(CANDLE_MAX_BATCH);
const candleHaloR = new Float32Array(CANDLE_MAX_BATCH);

/**
 * Draws all Christmas tree candles in tightly batched passes:
 * 1. All wax bodies & brass clip holders (pre-baked sprite)
 * 2. One single ctx.save() + 'screen' pass for all lit golden halos
 * 3. One single path fill for all outer amber-gold flames
 * 4. All incandescent white-gold inner cores (single fillStyle)
 * 5. Any fading blowout embers
 */
function drawCandlesBatch(
  ctx: CanvasRenderingContext2D,
  candles: SceneState['candles'],
  now: number,
  t: number
): void {
  const sprites = getEffectSprites();
  const candleBody = sprites.candleBody;
  const warmGlow = sprites.warmGlow;
  const candleH = 18;
  const count = Math.min(candles.length, CANDLE_MAX_BATCH);

  let litCount = 0;
  let hasEmbers = false;

  // Pass 1: Draw all brass holders, wax bodies & wicks while gathering active flame metrics
  for (let i = 0; i < count; i++) {
    const candle = candles[i];
    ctx.drawImage(candleBody, candle.x - 10, candle.y - 24, 20, 32);

    if (candle.lit) {
      const igniteAnim = Math.max(0, Math.min(1, (now - candle.changedAt) / 220));
      if (igniteAnim > 0.01) {
        const phase = candle.phase;
        const flickerA =
          Math.sin(t * 7.8 + phase) * 0.5 + Math.sin(t * 13.4 + phase * 1.9) * 0.3;
        const flickerB = Math.cos(t * 6.1 + phase * 0.7);
        candleLitIdx[litCount] = i;
        candleIgnite[litCount] = igniteAnim;
        candleSway[litCount] = flickerA * 1.25;
        candleFlameH[litCount] = Math.max(0.5, (11.5 + flickerB * 1.4) * igniteAnim);
        candleFlameW[litCount] = Math.max(0.4, (4.3 + flickerA * 0.35) * igniteAnim);
        candleHaloR[litCount] = Math.max(2.5, (46 + flickerB * 4.5) * igniteAnim);
        litCount++;
      }
    } else if (candle.changedAt > 0 && now - candle.changedAt < 450) {
      hasEmbers = true;
    }
  }

  if (litCount > 0) {
    // Pass 2: Single batched 'screen' pass for all warm golden candle halos
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let k = 0; k < litCount; k++) {
      const c = candles[candleLitIdx[k]];
      const flameBaseY = c.y - candleH - 2.5;
      const haloR = candleHaloR[k];
      ctx.globalAlpha = 0.68 * candleIgnite[k];
      ctx.drawImage(warmGlow, c.x - haloR, flameBaseY - 4 - haloR, haloR * 2, haloR * 2);
    }
    ctx.restore();

    // Pass 3: Single batched path & fill for all outer amber-gold teardrop flames
    ctx.fillStyle = '#ffbe3d';
    ctx.beginPath();
    for (let k = 0; k < litCount; k++) {
      const c = candles[candleLitIdx[k]];
      const x = c.x;
      const flameBaseY = c.y - candleH - 2.5;
      const flameW = candleFlameW[k];
      const flameH = candleFlameH[k];
      const sway = candleSway[k];

      ctx.moveTo(x, flameBaseY);
      ctx.bezierCurveTo(
        x - flameW,
        flameBaseY - flameH * 0.25,
        x - flameW * 0.65 + sway * 0.4,
        flameBaseY - flameH * 0.72,
        x + sway,
        flameBaseY - flameH
      );
      ctx.bezierCurveTo(
        x + flameW * 0.65 + sway * 0.4,
        flameBaseY - flameH * 0.72,
        x + flameW,
        flameBaseY - flameH * 0.25,
        x,
        flameBaseY
      );
    }
    ctx.fill();

    // Pass 4: Incandescent white-gold inner flame cores (single fillStyle)
    ctx.fillStyle = '#fffdf2';
    for (let k = 0; k < litCount; k++) {
      const c = candles[candleLitIdx[k]];
      const flameBaseY = c.y - candleH - 2.5;
      const flameW = candleFlameW[k];
      const flameH = candleFlameH[k];
      const sway = candleSway[k];

      ctx.beginPath();
      ctx.ellipse(
        c.x + sway * 0.28,
        flameBaseY - flameH * 0.34,
        Math.max(0.2, flameW * 0.4),
        Math.max(0.2, flameH * 0.32),
        sway * 0.05,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  // Pass 5: Fading ember glow right after blowing out a candle
  if (hasEmbers) {
    for (let i = 0; i < count; i++) {
      const c = candles[i];
      if (c.lit || c.changedAt <= 0) continue;
      const elapsedOff = Math.max(0, now - c.changedAt);
      if (elapsedOff < 450) {
        const emberAlpha = Math.max(0, 1 - elapsedOff / 450);
        ctx.fillStyle = `rgba(255, 130, 50, ${emberAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y - candleH - 3.6, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawTreetopStar(
  ctx: CanvasRenderingContext2D,
  lit: boolean,
  changedAt: number,
  now: number,
  t: number
): void {
  const { x, y } = STAR_POS;
  const sprites = getEffectSprites();

  const starElapsed = Math.max(0, now - changedAt);
  const litBlend = lit
    ? Math.min(1, starElapsed / 380)
    : changedAt > 0
      ? Math.max(0, 1 - starElapsed / 280)
      : 0;

  // Radiant golden starburst rays when lit (single rotated sprite blit)
  if (litBlend > 0.01) {
    const breathe = 0.94 + 0.06 * Math.sin(t * 2.6);
    const r = 92 * breathe * (0.45 + 0.55 * litBlend);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = litBlend;
    ctx.translate(x, y);
    ctx.rotate(t * 0.09);
    ctx.drawImage(sprites.starburst, -r, -r, r * 2, r * 2);
    ctx.restore();
  }

  // Pre-rendered 3D sculpted metallic 5-point Christmas star (zero per-frame gradients)
  if (litBlend < 0.99) {
    ctx.drawImage(sprites.starUnlit, x - 32, y - 32, 64, 64);
  }
  if (litBlend > 0.01) {
    ctx.save();
    ctx.globalAlpha = litBlend;
    ctx.drawImage(sprites.starLit, x - 32, y - 32, 64, 64);
    ctx.restore();
  }
}

/**
 * Vertical offset from the ornament's top hanging attachment point (thread or stem)
 * down to its local drawing origin (0, 0). Returns 0 for centered ornaments like bows.
 */
function getOrnamentHangDrop(kind: PlacedOrnament['kind']): number {
  switch (kind) {
    case 'bauble':
      return 16.5;
    case 'angel':
      return 17;
    case 'snowman':
      return 17;
    case 'bear':
      return 16;
    case 'gnome':
      return 18;
    case 'star':
      return 15;
    case 'bell':
      return 16;
    case 'heart':
      return 15.5;
    case 'candycane':
      return 16;
    case 'apple':
      return 15.5;
    case 'acorn':
      return 14;
    case 'pinecone':
      return 13.5;
    case 'berries':
      return 12.5;
    case 'bow':
    default:
      return 0;
  }
}

function drawOrnament(
  ctx: CanvasRenderingContext2D,
  orn: PlacedOrnament,
  scene: SceneState,
  warmth: number,
  now: number
): void {
  const ageSec = Math.max(0, (now - orn.placedAt) / 1000);
  // Soft damped pendulum swing after placement
  const swing =
    ageSec < 3.6
      ? orn.swingDir * 0.26 * Math.exp(-ageSec * 1.45) * Math.sin(ageSec * 7.8)
      : 0;
  // Gentle pop-in scale in the first 160ms
  const pop = ageSec < 0.16 ? 0.68 + 0.32 * (1 - Math.pow(1 - ageSec / 0.16, 3)) : 1;

  const hangDrop = getOrnamentHangDrop(orn.kind);
  const bodyCenterY = orn.y + hangDrop * orn.scale;

  // Check proximity to nearest lit candle for warm specular reflection
  let localLight = warmth * 0.35;
  for (const c of scene.candles) {
    if (!c.lit) continue;
    const dist = Math.hypot(c.x - orn.x, c.y - 16 - bodyCenterY);
    if (dist < 75) {
      localLight = Math.min(1, localLight + (1 - dist / 75) * 0.65);
    }
  }

  ctx.save();
  if (hangDrop > 0) {
    // Pivot directly at the tapped branch point so hanging ornaments dangle and swing below it
    ctx.translate(orn.x, orn.y);
    ctx.rotate(swing + (orn.tilt || 0));
    ctx.scale(orn.scale * pop, orn.scale * pop);
    ctx.translate(0, hangDrop);
  } else {
    // Bows sit centered directly on the branch
    ctx.translate(orn.x, orn.y - 10 * orn.scale);
    ctx.rotate(swing + (orn.tilt || 0));
    ctx.scale(orn.scale * pop, orn.scale * pop);
    ctx.translate(0, 10);
  }

  if (orn.kind === 'bauble') {
    drawBaubleOrnament(ctx, orn, localLight);
  } else if (orn.kind === 'angel') {
    drawAngelOrnament(ctx, localLight);
  } else if (orn.kind === 'snowman') {
    drawSnowmanOrnament(ctx, localLight);
  } else if (orn.kind === 'bear') {
    drawBearOrnament(ctx, localLight);
  } else if (orn.kind === 'gnome') {
    drawGnomeOrnament(ctx, localLight);
  } else if (orn.kind === 'bow') {
    drawBowOrnament(ctx, orn, localLight);
  } else if (orn.kind === 'star') {
    drawStarOrnament(ctx, orn, localLight);
  } else if (orn.kind === 'bell') {
    drawBellOrnament(ctx, localLight);
  } else if (orn.kind === 'heart') {
    drawHeartOrnament(ctx, orn, localLight);
  } else if (orn.kind === 'candycane') {
    drawCandyCaneOrnament(ctx, localLight);
  } else if (orn.kind === 'pinecone') {
    drawPineconeOrnament(ctx, localLight);
  } else if (orn.kind === 'berries') {
    drawBerriesOrnament(ctx, localLight);
  } else if (orn.kind === 'apple') {
    drawAppleOrnament(ctx, localLight);
  } else if (orn.kind === 'acorn') {
    drawAcornOrnament(ctx, localLight);
  }

  ctx.restore();
}

function drawBaubleOrnament(
  ctx: CanvasRenderingContext2D,
  orn: PlacedOrnament,
  localLight: number
): void {
  const r = 10.8;

  // Fine gold hanging thread + metallic crown cap
  ctx.strokeStyle = 'rgba(232, 198, 114, 0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -r - 6);
  ctx.lineTo(0, -r - 2);
  ctx.stroke();

  const capGrad = ctx.createLinearGradient(-3.4, -r - 3, 3.4, -r + 1);
  capGrad.addColorStop(0, '#9d6f1f');
  capGrad.addColorStop(0.5, '#f5d982');
  capGrad.addColorStop(1, '#8c6018');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.roundRect(-3.4, -r - 3.2, 6.8, 4, 1.3);
  ctx.fill();

  // Soft shadow under sphere
  ctx.fillStyle = 'rgba(4, 14, 9, 0.38)';
  ctx.beginPath();
  ctx.arc(1.3, 2.2, r, 0, Math.PI * 2);
  ctx.fill();

  if (orn.pattern === 'swirl') {
    // Iconic red-and-white striped glossy ornament from the reference tree
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#fbf7f0';
    ctx.fill();
    ctx.clip();

    // Curved candy-cane crimson stripes wrapping organically around the sphere
    ctx.strokeStyle = orn.color || '#c81e2c';
    ctx.lineWidth = 3.6;
    for (let sx = -16; sx <= 16; sx += 7.2) {
      ctx.beginPath();
      ctx.moveTo(sx - 5, -r - 3);
      ctx.bezierCurveTo(sx + 2, -r * 0.3, sx - 2, r * 0.3, sx + 5, r + 3);
      ctx.stroke();
    }

    // Spherical depth shading overlay so the stripes curve realistically in 3D
    const shadeGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r * 1.08);
    shadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
    shadeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    shadeGrad.addColorStop(0.84, 'rgba(35, 10, 14, 0.25)');
    shadeGrad.addColorStop(1, 'rgba(15, 6, 10, 0.62)');
    ctx.fillStyle = shadeGrad;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    if (localLight > 0.05) {
      const bounce = ctx.createRadialGradient(r * 0.38, r * 0.32, 0.5, r * 0.38, r * 0.32, r * 0.85);
      bounce.addColorStop(0, `rgba(255, 225, 138, ${(localLight * 0.55).toFixed(3)})`);
      bounce.addColorStop(1, 'rgba(255, 210, 110, 0)');
      ctx.fillStyle = bounce;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    }
    ctx.restore();
  } else {
    // Rich glossy glass sphere shading
    const grad = ctx.createRadialGradient(-r * 0.36, -r * 0.38, r * 0.08, 0, 0, r * 1.12);
    grad.addColorStop(0, '#fffaf2');
    grad.addColorStop(0.22, orn.color);
    grad.addColorStop(0.78, orn.color);
    grad.addColorStop(1, 'rgba(8, 10, 18, 0.78)');

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle decorative motif clipped to sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    if (orn.pattern === 'stripe') {
      ctx.strokeStyle = orn.accentColor;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-r - 2, 1);
      ctx.quadraticCurveTo(0, 5.5, r + 2, 1);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r - 2, -2.5);
      ctx.quadraticCurveTo(0, 1.5, r + 2, -2.5);
      ctx.stroke();
    } else if (orn.pattern === 'star') {
      ctx.fillStyle = orn.accentColor;
      ctx.globalAlpha = 0.78;
      drawMiniStar(ctx, 1, 2, 3.8);
    } else if (orn.pattern === 'frost') {
      ctx.fillStyle = orn.accentColor;
      ctx.globalAlpha = 0.58;
      for (const [dx, dy] of [
        [-4, 3],
        [2, 5],
        [5, -1],
        [-2, -2],
      ]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Warm candlelight bounce highlight
    if (localLight > 0.05) {
      const bounce = ctx.createRadialGradient(r * 0.38, r * 0.32, 0.5, r * 0.38, r * 0.32, r * 0.85);
      bounce.addColorStop(0, `rgba(255, 225, 138, ${(localLight * 0.64).toFixed(3)})`);
      bounce.addColorStop(1, 'rgba(255, 210, 110, 0)');
      ctx.fillStyle = bounce;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // Crisp double glass specular reflections
  ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
  ctx.beginPath();
  ctx.ellipse(-3.8, -4.2, 2.9, 1.75, -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(-5.6, -1.1, 1.0, 0, Math.PI * 2);
  ctx.fill();
}

/** Natural woodland pinecone ornament with layered woody scales & frosted snow dusting */
function drawPineconeOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Subtle drop shadow against the spruce needles
  ctx.fillStyle = 'rgba(4, 14, 8, 0.44)';
  ctx.beginPath();
  ctx.ellipse(1.3, 2.4, 8.6, 11.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural rustic twine loop/string at the top
  ctx.strokeStyle = '#c8af8c';
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -14.2);
  ctx.lineTo(0, -10.2);
  ctx.stroke();

  // Dark inner recessed cone core (gives rich contrast behind snowy scale tips)
  ctx.fillStyle = '#24120a';
  ctx.beginPath();
  ctx.moveTo(0, -10.8);
  ctx.bezierCurveTo(6.8, -10.4, 8.8, -4.5, 7.2, 2.8);
  ctx.bezierCurveTo(5.8, 8.4, 2.6, 11.2, 0, 11.6);
  ctx.bezierCurveTo(-2.6, 11.2, -5.8, 8.4, -7.2, 2.8);
  ctx.bezierCurveTo(-8.8, -4.5, -6.8, -10.4, 0, -10.8);
  ctx.closePath();
  ctx.fill();

  // Overlapping rows of sculpted pinecone scales from top (fuller) to bottom (tapered)
  const rows = [
    { y: -8.6, count: 3, spread: 4.1, sw: 2.9, sh: 2.4, snowWeight: 1.0 },
    { y: -5.8, count: 4, spread: 6.3, sw: 3.1, sh: 2.6, snowWeight: 0.92 },
    { y: -2.6, count: 4, spread: 7.0, sw: 3.3, sh: 2.8, snowWeight: 0.86 },
    { y: 0.7, count: 4, spread: 6.4, sw: 3.2, sh: 2.8, snowWeight: 0.8 },
    { y: 4.0, count: 3, spread: 5.0, sw: 3.1, sh: 2.7, snowWeight: 0.76 },
    { y: 7.1, count: 3, spread: 3.1, sw: 2.7, sh: 2.5, snowWeight: 0.72 },
    { y: 9.7, count: 1, spread: 0.0, sw: 2.4, sh: 2.2, snowWeight: 0.74 },
  ];

  const rimTint = localLight > 0.25 ? '#c68d5c' : '#9e6b43';
  const snowBright = localLight > 0.28 ? '#fffcf5' : '#f4f8ff';
  const snowShade = localLight > 0.28 ? '#e6e0d5' : '#d6e3f2';

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let i = 0; i < row.count; i++) {
      const u = row.count === 1 ? 0 : (i / (row.count - 1)) * 2 - 1;
      const sx = u * row.spread;
      const sy = row.y + Math.abs(u) * 0.75;

      // Woody brown scale body
      const scaleGrad = ctx.createLinearGradient(sx, sy - row.sh, sx, sy + row.sh);
      scaleGrad.addColorStop(0, '#32190d');
      scaleGrad.addColorStop(0.55, '#683b22');
      scaleGrad.addColorStop(1, rimTint);

      ctx.fillStyle = scaleGrad;
      ctx.strokeStyle = '#1d0d06';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(sx - row.sw, sy - row.sh * 0.35);
      ctx.quadraticCurveTo(sx, sy + row.sh * 1.28, sx + row.sw, sy - row.sh * 0.35);
      ctx.quadraticCurveTo(sx, sy - row.sh * 0.85, sx - row.sw, sy - row.sh * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Frosted snow flocking dusted along the protruding outer tip & lower ridge of each scale
      const edgeBoost = Math.abs(u) > 0.6 ? 1.08 : 0.94;
      const snowAlpha = Math.min(0.96, (0.76 + localLight * 0.14) * row.snowWeight * edgeBoost);

      // Soft cool snow base rim
      ctx.strokeStyle = snowShade;
      ctx.globalAlpha = snowAlpha * 0.85;
      ctx.lineWidth = 1.65 * row.snowWeight;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - row.sw * 0.78, sy + row.sh * 0.08);
      ctx.quadraticCurveTo(sx, sy + row.sh * 1.16, sx + row.sw * 0.78, sy + row.sh * 0.08);
      ctx.stroke();

      // Crisp bright snow crest & snowy textured dots (flocked snow look)
      ctx.strokeStyle = snowBright;
      ctx.globalAlpha = snowAlpha;
      ctx.lineWidth = 1.05 * row.snowWeight;
      ctx.beginPath();
      ctx.moveTo(sx - row.sw * 0.66, sy + row.sh * 0.16);
      ctx.quadraticCurveTo(sx, sy + row.sh * 1.05, sx + row.sw * 0.66, sy + row.sh * 0.16);
      ctx.stroke();

      // Tiny flocked snow tufts on the tip so the snow reads organic rather than smooth paint
      ctx.fillStyle = snowBright;
      const tuftSeed = (r * 7 + i * 13) % 5;
      const tuftOffset = (tuftSeed - 2) * 0.32;
      ctx.beginPath();
      ctx.arc(sx + tuftOffset, sy + row.sh * 0.62, 0.95 * row.snowWeight, 0, Math.PI * 2);
      ctx.arc(sx - row.sw * 0.42, sy + row.sh * 0.34, 0.72 * row.snowWeight, 0, Math.PI * 2);
      ctx.arc(sx + row.sw * 0.44, sy + row.sh * 0.36, 0.7 * row.snowWeight, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // Light snowy dusting resting along the upper crown shoulder of the pinecone
  ctx.fillStyle = snowBright;
  ctx.globalAlpha = 0.9;
  const crownPuffs: Array<[number, number, number]> = [
    [-4.2, -9.1, 1.15],
    [-2.4, -10.1, 1.35],
    [-0.4, -10.6, 1.45],
    [1.7, -10.2, 1.35],
    [3.8, -9.2, 1.2],
    [-5.5, -7.6, 0.95],
    [5.4, -7.7, 0.95],
  ];
  for (const [cx, cy, cr] of crownPuffs) {
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle crystalline frost glints catching the candlelight
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = Math.min(1, 0.75 + localLight * 0.25);
  const sparkles: Array<[number, number, number]> = [
    [-2.8, -5.0, 0.55],
    [3.4, -2.0, 0.6],
    [-4.2, 1.1, 0.55],
    [1.6, 4.4, 0.6],
    [-1.4, 7.6, 0.5],
  ];
  for (const [gx, gy, gr] of sparkles) {
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Glossy red winter berry sprig clustered along delicate dark twigs */
function drawBerriesOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Delicate dark woody branching sprig
  ctx.strokeStyle = '#4a2617';
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.quadraticCurveTo(-1.5, -2, 0.5, 11);
  ctx.moveTo(-0.5, -6);
  ctx.lineTo(-6.5, -9);
  ctx.moveTo(0, -3);
  ctx.lineTo(6.8, -5.5);
  ctx.moveTo(-0.5, 2);
  ctx.lineTo(-7.2, 3.5);
  ctx.moveTo(0.2, 4);
  ctx.lineTo(6.5, 6.2);
  ctx.stroke();

  // Cluster of plump glossy winter berries along the sprig
  const berries: Array<[number, number, number]> = [
    [-6.6, -9.2, 3.0],
    [-2.8, -10.8, 2.7],
    [2.4, -9.4, 2.8],
    [6.6, -5.6, 3.1],
    [-4.8, -3.5, 3.2],
    [1.4, -3.2, 3.1],
    [5.8, 0.2, 2.9],
    [-7.0, 3.4, 3.1],
    [-1.8, 2.6, 3.3],
    [2.8, 4.4, 3.0],
    [6.4, 6.4, 2.8],
    [-2.4, 8.8, 3.0],
    [1.6, 10.6, 2.7],
  ];

  for (const [bx, by, br] of berries) {
    // Subtle dark shadow behind berry
    ctx.fillStyle = 'rgba(18, 4, 8, 0.35)';
    ctx.beginPath();
    ctx.arc(bx + 0.8, by + 1.0, br, 0, Math.PI * 2);
    ctx.fill();

    // Plump ruby-crimson berry gradient
    const bGrad = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.35, br * 0.1, bx, by, br * 1.08);
    bGrad.addColorStop(0, localLight > 0.2 ? '#ff8b8b' : '#ff6b72');
    bGrad.addColorStop(0.32, '#df1d2b');
    bGrad.addColorStop(0.85, '#9d0f1b');
    bGrad.addColorStop(1, '#5c070f');

    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    // Crisp glossy highlight pinpoint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.34, by - br * 0.34, br * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Glossy nostalgic crimson Christmas apple ornament with curved woody stem & emerald leaf */
function drawAppleOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Fine gold hanging thread from the branch
  ctx.strokeStyle = 'rgba(232, 198, 114, 0.72)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(0, -10.5);
  ctx.stroke();

  // Subtle drop shadow against the spruce needles
  ctx.fillStyle = 'rgba(10, 4, 8, 0.36)';
  ctx.beginPath();
  ctx.ellipse(1.2, 2.2, 9.6, 8.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Organic twin-lobed Christmas apple silhouette
  const traceApple = () => {
    ctx.beginPath();
    ctx.moveTo(0, -7.2);
    ctx.bezierCurveTo(-4.8, -10.2, -10.4, -6.2, -9.8, 0.8);
    ctx.bezierCurveTo(-9.3, 6.9, -4.6, 10.6, -1.2, 9.8);
    ctx.quadraticCurveTo(0, 9.1, 1.2, 9.8);
    ctx.bezierCurveTo(4.6, 10.6, 9.3, 6.9, 9.8, 0.8);
    ctx.bezierCurveTo(10.4, -6.2, 4.8, -10.2, 0, -7.2);
    ctx.closePath();
  };

  // Rich crimson orchard apple shading catching warm candlelight
  traceApple();
  const appleGrad = ctx.createRadialGradient(-3.6, -3.2, 1.1, 0, 1.0, 11.4);
  appleGrad.addColorStop(0, localLight > 0.25 ? '#ff9885' : '#f26a63');
  appleGrad.addColorStop(0.28, '#d91f2e');
  appleGrad.addColorStop(0.76, '#96101c');
  appleGrad.addColorStop(1, '#52060e');
  ctx.fillStyle = appleGrad;
  ctx.fill();

  // Subtle warm golden-russet orchard cheek blush
  ctx.save();
  traceApple();
  ctx.clip();
  const blush = ctx.createRadialGradient(4.6, 2.8, 0.5, 4.6, 2.8, 6.4);
  blush.addColorStop(0, `rgba(255, 210, 105, ${(0.28 + localLight * 0.22).toFixed(3)})`);
  blush.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = blush;
  ctx.fillRect(-11, -11, 22, 22);
  ctx.restore();

  // Stem cavity dimple
  ctx.strokeStyle = 'rgba(72, 12, 16, 0.58)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, -6.6, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Crisp glossy specular reflection along the left shoulder
  ctx.fillStyle = `rgba(255, 248, 240, ${(0.68 + localLight * 0.22).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(-4.3, -2.5, 2.5, 1.3, -0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.beginPath();
  ctx.arc(-5.6, -4.2, 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Curved woody apple stem
  ctx.strokeStyle = '#5a321a';
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -6.8);
  ctx.quadraticCurveTo(0.4, -10.5, 2.2, -12.6);
  ctx.stroke();

  // Delicate emerald apple leaf tucked beside the stem
  const leafGrad = ctx.createLinearGradient(0.8, -10, 7.6, -12.2);
  leafGrad.addColorStop(0, '#1e5b2f');
  leafGrad.addColorStop(0.55, localLight > 0.25 ? '#4ca34b' : '#35843c');
  leafGrad.addColorStop(1, '#266731');
  ctx.fillStyle = leafGrad;
  ctx.beginPath();
  ctx.moveTo(0.8, -9.2);
  ctx.quadraticCurveTo(4.2, -13.6, 8.2, -11.4);
  ctx.quadraticCurveTo(5.2, -7.4, 0.8, -9.2);
  ctx.closePath();
  ctx.fill();

  // Fine sunlit central leaf vein
  ctx.strokeStyle = 'rgba(218, 246, 178, 0.52)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(1.5, -9.5);
  ctx.quadraticCurveTo(4.5, -10.8, 7.2, -11.2);
  ctx.stroke();

  ctx.restore();
}

/** Woodland golden-chestnut acorn ornament with sculpted cross-hatched cupule cap */
function drawAcornOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Subtle drop shadow against the spruce needles
  ctx.fillStyle = 'rgba(6, 12, 8, 0.36)';
  ctx.beginPath();
  ctx.ellipse(1.1, 2.4, 7.4, 10.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Short woody oak twig stem at crown
  ctx.strokeStyle = '#472a16';
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -14.2);
  ctx.quadraticCurveTo(0.6, -12.2, 0, -9.6);
  ctx.stroke();

  // Plump glossy chestnut acorn nut tapering to its natural pointed tip
  ctx.beginPath();
  ctx.moveTo(-6.3, -2.5);
  ctx.bezierCurveTo(-6.7, 3.8, -3.5, 9.2, 0, 11.4);
  ctx.bezierCurveTo(3.5, 9.2, 6.7, 3.8, 6.3, -2.5);
  ctx.closePath();

  const nutGrad = ctx.createRadialGradient(-2.6, 1.2, 0.9, 0.4, 2.6, 10.2);
  nutGrad.addColorStop(0, localLight > 0.25 ? '#e6ad63' : '#d2934c');
  nutGrad.addColorStop(0.36, '#a96328');
  nutGrad.addColorStop(0.8, '#6a3814');
  nutGrad.addColorStop(1, '#3e1e0a');
  ctx.fillStyle = nutGrad;
  ctx.fill();

  // Crisp pointed tip nib
  ctx.strokeStyle = '#3b1c09';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 10.8);
  ctx.lineTo(0, 12.2);
  ctx.stroke();

  // Vertical glossy specular sheen along the left cheek of the nut
  ctx.fillStyle = `rgba(255, 240, 210, ${(0.45 + localLight * 0.28).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(-2.9, 2.4, 1.35, 3.6, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted overlapping oak cupule cap
  const traceCap = () => {
    ctx.beginPath();
    ctx.moveTo(-7.8, -2.8);
    ctx.quadraticCurveTo(-7.6, -10.2, 0, -10.2);
    ctx.quadraticCurveTo(7.6, -10.2, 7.8, -2.8);
    ctx.quadraticCurveTo(0, -0.5, -7.8, -2.8);
    ctx.closePath();
  };

  traceCap();
  const capGrad = ctx.createLinearGradient(-7, -10, 7, -1.5);
  capGrad.addColorStop(0, '#7c5032');
  capGrad.addColorStop(0.5, '#5b3720');
  capGrad.addColorStop(1, '#361e10');
  ctx.fillStyle = capGrad;
  ctx.fill();

  // Woven diamond scale texture clipped neatly inside the acorn cap
  ctx.save();
  traceCap();
  ctx.clip();
  ctx.strokeStyle = 'rgba(28, 14, 6, 0.58)';
  ctx.lineWidth = 0.75;
  for (let x = -11; x <= 11; x += 3.1) {
    ctx.beginPath();
    ctx.moveTo(x, -11);
    ctx.lineTo(x + 6.5, -0.5);
    ctx.moveTo(x, -11);
    ctx.lineTo(x - 6.5, -0.5);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(225, 186, 134, ${(0.28 + localLight * 0.2).toFixed(3)})`;
  ctx.lineWidth = 0.55;
  for (let x = -8; x <= 8; x += 3.1) {
    ctx.beginPath();
    ctx.moveTo(x - 1.2, -4.5);
    ctx.lineTo(x, -3.5);
    ctx.lineTo(x + 1.2, -4.5);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp rim outline along the bottom edge of the cap
  traceCap();
  ctx.strokeStyle = 'rgba(34, 18, 9, 0.75)';
  ctx.lineWidth = 0.75;
  ctx.stroke();

  ctx.restore();
}

function drawAngelOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  // Subtle golden aura around angel when tree is warm
  if (localLight > 0.1) {
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
    aura.addColorStop(0, `rgba(255, 232, 162, ${(localLight * 0.34).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(255, 220, 130, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hanging thread
  ctx.strokeStyle = 'rgba(235, 205, 128, 0.8)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(0, -13);
  ctx.stroke();

  // Soft feathered wings (left & right)
  ctx.fillStyle = '#f6eedb';
  ctx.strokeStyle = '#d7b46a';
  ctx.lineWidth = 0.9;

  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 2, -2);
    ctx.bezierCurveTo(dir * 13, -10, dir * 16, 1, dir * 10, 6);
    ctx.bezierCurveTo(dir * 7, 7, dir * 4, 4, dir * 2, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Flowing pleated ivory & gold gown
  const gownGrad = ctx.createLinearGradient(0, -3, 0, 14);
  gownGrad.addColorStop(0, '#fff9ec');
  gownGrad.addColorStop(0.75, '#f1e1bf');
  gownGrad.addColorStop(1, '#d9b56c');
  ctx.fillStyle = gownGrad;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.quadraticCurveTo(6.5, 5, 8.5, 13.5);
  ctx.quadraticCurveTo(0, 15.5, -8.5, 13.5);
  ctx.quadraticCurveTo(-6.5, 5, 0, -4);
  ctx.closePath();
  ctx.fill();

  // Golden sash hem
  ctx.strokeStyle = '#d7a542';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7.2, 12.2);
  ctx.quadraticCurveTo(0, 14.2, 7.2, 12.2);
  ctx.stroke();

  // Head
  ctx.fillStyle = '#fce5cc';
  ctx.beginPath();
  ctx.arc(0, -7.2, 4.1, 0, Math.PI * 2);
  ctx.fill();

  // Soft golden hair arc
  ctx.fillStyle = '#d8a648';
  ctx.beginPath();
  ctx.arc(0, -8.3, 4.1, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();

  // Halo
  ctx.strokeStyle = '#f7d574';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, -12.6, 4.6, 1.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Tiny golden star held by angel
  ctx.fillStyle = '#ffdf78';
  drawMiniStar(ctx, 0, 2.2, 3.2);
}

/** Cozy winter snowman ornament with tilted top hat, red scarf & carrot nose */
function drawSnowmanOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Golden hanging thread
  ctx.strokeStyle = 'rgba(235, 205, 128, 0.82)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(1.2, -12.5);
  ctx.stroke();

  // Soft drop shadow against the spruce needles
  ctx.fillStyle = 'rgba(4, 14, 9, 0.36)';
  ctx.beginPath();
  ctx.ellipse(1.2, 7.6, 8.6, 7.4, 0, 0, Math.PI * 2);
  ctx.ellipse(1.1, -2.8, 6.0, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const warmEdge = localLight > 0.25 ? '#efe9df' : '#d5e4ee';
  const coolShadow = localLight > 0.25 ? '#d8d2c8' : '#b9d0de';

  // Lower snowball body
  const bellyGrad = ctx.createRadialGradient(-2.6, 3.4, 1.0, 0, 6.4, 9.2);
  bellyGrad.addColorStop(0, '#ffffff');
  bellyGrad.addColorStop(0.68, warmEdge);
  bellyGrad.addColorStop(1, coolShadow);
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 6.5, 8.2, 7.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Upper head snowball
  const headGrad = ctx.createRadialGradient(-2.0, -5.8, 0.8, 0, -3.5, 6.8);
  headGrad.addColorStop(0, '#ffffff');
  headGrad.addColorStop(0.7, warmEdge);
  headGrad.addColorStop(1, coolShadow);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(0, -3.5, 5.8, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Two coal buttons on the belly
  ctx.fillStyle = '#203640';
  for (const by of [5.4, 8.6]) {
    ctx.beginPath();
    ctx.arc(0.2, by, 1.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red scarf tail draped down the left side
  const tailGrad = ctx.createLinearGradient(-4.5, 1, -1.5, 8.8);
  tailGrad.addColorStop(0, '#cf192a');
  tailGrad.addColorStop(0.5, '#ef3242');
  tailGrad.addColorStop(1, '#d82032');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(-4.0, 1.2);
  ctx.quadraticCurveTo(-5.3, 4.8, -5.1, 7.6);
  ctx.quadraticCurveTo(-4.8, 9.1, -3.2, 8.9);
  ctx.quadraticCurveTo(-2.1, 8.7, -1.9, 7.2);
  ctx.quadraticCurveTo(-1.8, 4.4, -0.9, 1.6);
  ctx.closePath();
  ctx.fill();

  // Cozy red scarf collar
  const scarfGrad = ctx.createLinearGradient(-6.2, -0.2, 6.2, 2.5);
  scarfGrad.addColorStop(0, '#ff4554');
  scarfGrad.addColorStop(0.55, '#e22133');
  scarfGrad.addColorStop(1, '#ba1626');
  ctx.fillStyle = scarfGrad;
  ctx.beginPath();
  ctx.roundRect(-6.0, -0.4, 12.0, 3.0, 1.5);
  ctx.fill();

  // Coal eyes with tiny glints
  ctx.fillStyle = '#1d323b';
  for (const ex of [-1.7, 1.7]) {
    ctx.beginPath();
    ctx.arc(ex, -4.5, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(ex - 0.3, -4.85, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d323b';
  }

  // Bright orange carrot nose pointing slightly right
  const noseGrad = ctx.createLinearGradient(-0.5, -3.5, 4.2, -2.0);
  noseGrad.addColorStop(0, '#ffad22');
  noseGrad.addColorStop(1, '#ed6f00');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.moveTo(-0.2, -3.7);
  ctx.quadraticCurveTo(-1.1, -2.8, -0.1, -1.9);
  ctx.lineTo(3.9, -2.45);
  ctx.quadraticCurveTo(4.4, -2.75, 3.9, -3.05);
  ctx.closePath();
  ctx.fill();

  // Jaunty tilted slate-teal top hat with red hatband
  ctx.save();
  ctx.translate(2.2, -9.7);
  ctx.rotate(0.35);

  const hatGrad = ctx.createLinearGradient(-4.5, -4, 4.5, 2);
  hatGrad.addColorStop(0, '#3a5760');
  hatGrad.addColorStop(1, '#1d3138');
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  ctx.moveTo(-4.1, 1.2);
  ctx.lineTo(-4.7, -4.6);
  ctx.quadraticCurveTo(-4.7, -5.4, -3.8, -5.4);
  ctx.lineTo(3.8, -5.4);
  ctx.quadraticCurveTo(4.7, -5.4, 4.7, -4.6);
  ctx.lineTo(4.1, 1.2);
  ctx.closePath();
  ctx.fill();

  // Bright red hatband
  ctx.fillStyle = '#ec3443';
  ctx.beginPath();
  ctx.moveTo(-4.28, -1.2);
  ctx.lineTo(4.28, -1.2);
  ctx.lineTo(4.12, 0.9);
  ctx.lineTo(-4.12, 0.9);
  ctx.closePath();
  ctx.fill();

  // Hat brim
  ctx.fillStyle = '#243a42';
  ctx.beginPath();
  ctx.roundRect(-6.0, 0.5, 12.0, 1.8, 0.9);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

/** Cute honey-brown teddy bear ornament with blue eyes, smile & cream paws */
function drawBearOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Golden hanging thread
  ctx.strokeStyle = 'rgba(235, 205, 128, 0.82)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(0, -11.5);
  ctx.stroke();

  // Soft drop shadow against the spruce needles
  ctx.fillStyle = 'rgba(4, 14, 9, 0.38)';
  ctx.beginPath();
  ctx.ellipse(1.1, 5.2, 8.2, 8.0, 0, 0, Math.PI * 2);
  ctx.ellipse(1.0, -4.8, 6.8, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const furLight = localLight > 0.25 ? '#cf8c47' : '#bf7e3c';
  const furBase = '#a9682c';
  const furShade = '#844b1b';
  const cream = '#f3cd92';
  const outline = '#241208';

  // Outstretched rounded arms with cream paws
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * 6.8, 3.6);
    ctx.rotate(dir * 0.72);

    ctx.fillStyle = furBase;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.5, 4.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream paw tip
    ctx.fillStyle = cream;
    ctx.beginPath();
    ctx.ellipse(0, 3.3, 1.9, 1.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Plump seated body
  const bodyGrad = ctx.createRadialGradient(-1.8, 2.5, 1, 0, 4.8, 8.2);
  bodyGrad.addColorStop(0, furLight);
  bodyGrad.addColorStop(0.75, furBase);
  bodyGrad.addColorStop(1, furShade);
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(0, 4.8, 6.3, 6.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle curved chest seam detail
  ctx.strokeStyle = 'rgba(36, 18, 8, 0.45)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.arc(0, -0.5, 4.2, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  // Seated round feet with cream paw pads
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * 5.2, 9.6);
    ctx.rotate(dir * -0.26);

    ctx.fillStyle = furBase;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.3, 4.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cream;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(0, 0.25, 2.15, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Round teddy ears
  for (const dir of [-1, 1]) {
    ctx.fillStyle = furLight;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(dir * 5.2, -9.5, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = furShade;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(dir * 5.2, -9.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Round teddy head
  const headGrad = ctx.createRadialGradient(-2.0, -7.2, 1.0, 0, -5.2, 7.2);
  headGrad.addColorStop(0, furLight);
  headGrad.addColorStop(0.75, furBase);
  headGrad.addColorStop(1, furShade);
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(0, -5.2, 6.4, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream oval muzzle
  ctx.fillStyle = cream;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(0, -2.9, 3.2, 2.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy black nose
  ctx.fillStyle = '#1a1513';
  ctx.beginPath();
  ctx.moveTo(-1.25, -4.1);
  ctx.quadraticCurveTo(0, -4.55, 1.25, -4.1);
  ctx.quadraticCurveTo(1.3, -3.2, 0, -2.85);
  ctx.quadraticCurveTo(-1.3, -3.2, -1.25, -4.1);
  ctx.closePath();
  ctx.fill();

  // Nose shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.beginPath();
  ctx.ellipse(-0.35, -3.95, 0.45, 0.22, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Sweet smiling mouth
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.72;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -2.9);
  ctx.lineTo(0, -1.65);
  ctx.moveTo(-1.6, -2.15);
  ctx.quadraticCurveTo(0, -1.05, 1.6, -2.15);
  ctx.stroke();

  // Expressive blue-ringed teddy eyes
  for (const dir of [-1, 1]) {
    const ex = dir * 2.35;
    const ey = -5.75;
    ctx.fillStyle = '#0e6996';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(ex, ey, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0b0e12';
    ctx.beginPath();
    ctx.arc(ex, ey, 0.76, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 0.3, ey - 0.35, 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Tiny crisp 6-spoke snowflake helper for the gnome's festive red hat */
function drawTinySnowflake(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.62;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    const dx = Math.cos(a) * r;
    const dy = Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
    ctx.stroke();
  }
  ctx.restore();
}

/** Nordic Christmas gnome (Wichtel) ornament with curled snowflake hat & fluffy white beard */
function drawGnomeOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Golden hanging thread
  ctx.strokeStyle = 'rgba(235, 205, 128, 0.82)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(-0.8, -14.2);
  ctx.stroke();

  // Soft drop shadow against the spruce needles
  ctx.fillStyle = 'rgba(4, 14, 9, 0.38)';
  ctx.beginPath();
  ctx.ellipse(1.2, 6.2, 8.2, 7.6, 0, 0, Math.PI * 2);
  ctx.ellipse(0.6, -4.5, 5.4, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute dark burgundy boots peeking out underneath
  ctx.fillStyle = '#531015';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * 3.9, 12.1, 2.7, 1.45, dir * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red sleeves, white cuffs & little peach hands
  for (const dir of [-1, 1]) {
    // Sleeve
    ctx.fillStyle = '#c81220';
    ctx.beginPath();
    ctx.moveTo(dir * 4.8, 3.2);
    ctx.lineTo(dir * 8.2, 7.5);
    ctx.lineTo(dir * 6.4, 9.2);
    ctx.lineTo(dir * 4.2, 6.6);
    ctx.closePath();
    ctx.fill();

    // Peach hand
    ctx.fillStyle = '#f4bf9c';
    ctx.beginPath();
    ctx.arc(dir * 7.8, 8.8, 1.45, 0, Math.PI * 2);
    ctx.fill();

    // White fluffy cuff
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(dir * 7.3, 8.0, 1.55, 0.95, dir * -0.75, 0, Math.PI * 2);
    ctx.fill();
  }

  // Round festive red coat body
  const coatGrad = ctx.createRadialGradient(-2, 4.5, 1, 0, 6.6, 7.8);
  coatGrad.addColorStop(0, '#e51d2d');
  coatGrad.addColorStop(0.75, '#c61220');
  coatGrad.addColorStop(1, '#980b16');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.ellipse(0, 6.6, 6.6, 5.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy snow-white jagged beard cascading over the coat
  const beardShadow = localLight > 0.28 ? '#ece6dc' : '#dde5ef';
  ctx.fillStyle = beardShadow;
  ctx.beginPath();
  ctx.moveTo(-5.8, 0.8);
  ctx.quadraticCurveTo(-6.8, 5.8, -4.6, 10.2);
  ctx.lineTo(-3.4, 8.8);
  ctx.lineTo(-2.5, 11.8);
  ctx.lineTo(-1.2, 10.3);
  ctx.lineTo(0, 13.4);
  ctx.lineTo(1.2, 10.3);
  ctx.lineTo(2.5, 11.8);
  ctx.lineTo(3.4, 8.8);
  ctx.lineTo(4.6, 10.2);
  ctx.quadraticCurveTo(6.8, 5.8, 5.8, 0.8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-5.4, 0.6);
  ctx.quadraticCurveTo(-6.1, 4.8, -4.3, 8.9);
  ctx.lineTo(-3.0, 7.6);
  ctx.lineTo(-2.1, 10.4);
  ctx.lineTo(-1.0, 9.0);
  ctx.lineTo(0, 12.1);
  ctx.lineTo(1.0, 9.0);
  ctx.lineTo(2.1, 10.4);
  ctx.lineTo(3.0, 7.6);
  ctx.lineTo(4.3, 8.9);
  ctx.quadraticCurveTo(6.1, 4.8, 5.4, 0.6);
  ctx.closePath();
  ctx.fill();

  // Round peach button nose right below the hat brim
  const noseGrad = ctx.createRadialGradient(-0.6, 0.7, 0.3, 0, 1.3, 2.4);
  noseGrad.addColorStop(0, '#ffd8bc');
  noseGrad.addColorStop(0.75, '#f2b893');
  noseGrad.addColorStop(1, '#dd9870');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.ellipse(0, 1.25, 2.25, 1.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tall pointed Scandinavian red hat with playful curled spiral tip
  const hatGrad = ctx.createLinearGradient(-5, -15, 6, 2);
  hatGrad.addColorStop(0, '#ec2232');
  hatGrad.addColorStop(0.65, '#d11423');
  hatGrad.addColorStop(1, '#a50c18');
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  // Brim left -> up left side -> curled swirl at top -> down right side -> brim right
  ctx.moveTo(-7.5, 1.5);
  ctx.quadraticCurveTo(-5.6, -1.6, -5.0, -5.8);
  ctx.quadraticCurveTo(-4.6, -10.2, -1.2, -12.4);
  ctx.bezierCurveTo(0.2, -13.4, -0.5, -14.8, -1.8, -14.8);
  ctx.bezierCurveTo(-3.1, -14.8, -3.5, -13.5, -2.5, -12.9);
  ctx.bezierCurveTo(-1.8, -12.5, -1.2, -13.1, -1.6, -13.6);
  ctx.bezierCurveTo(-1.0, -13.8, -1.2, -12.3, -2.8, -12.1);
  ctx.bezierCurveTo(-4.8, -12.0, -5.3, -14.9, -3.4, -16.1);
  ctx.bezierCurveTo(-0.8, -17.7, 2.9, -15.4, 3.6, -11.4);
  ctx.quadraticCurveTo(4.6, -5.8, 5.4, -1.8);
  ctx.quadraticCurveTo(6.2, 0.2, 7.5, 1.5);
  ctx.quadraticCurveTo(5.6, 2.4, 3.4, 1.4);
  ctx.quadraticCurveTo(0, 0.1, -3.4, 1.4);
  ctx.quadraticCurveTo(-5.6, 2.4, -7.5, 1.5);
  ctx.closePath();
  ctx.fill();

  // Subtle folded brim shadow & crease accents
  ctx.strokeStyle = 'rgba(110, 6, 14, 0.45)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-6.2, 1.1);
  ctx.quadraticCurveTo(0, -0.6, 6.2, 1.1);
  ctx.moveTo(-4.2, -5.2);
  ctx.lineTo(-1.6, -4.4);
  ctx.moveTo(4.2, -3.0);
  ctx.lineTo(1.5, -2.4);
  ctx.stroke();

  // Crisp white snowflakes printed on the red hat
  drawTinySnowflake(ctx, -2.4, -2.4, 1.55);
  drawTinySnowflake(ctx, 2.2, -6.2, 1.4);
  drawTinySnowflake(ctx, -0.9, -9.6, 1.3);
  drawTinySnowflake(ctx, 1.3, -12.5, 1.05);

  ctx.restore();
}

function drawBowOrnament(
  ctx: CanvasRenderingContext2D,
  orn: PlacedOrnament,
  localLight: number
): void {
  const main = orn.color || '#bd2436';
  const trim = orn.accentColor || '#eec86d';

  // Draped notched tails
  for (const dir of [-1, 1]) {
    ctx.fillStyle = main;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(dir * 1.5, 1);
    ctx.quadraticCurveTo(dir * 5.5, 7, dir * 7.8, 13.5);
    ctx.lineTo(dir * 4.5, 11.4);
    ctx.lineTo(dir * 2.2, 14);
    ctx.quadraticCurveTo(dir * 1.2, 7, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sculpted left & right bow loops
  for (const dir of [-1, 1]) {
    const loopGrad = ctx.createLinearGradient(0, -6, dir * 13, 4);
    loopGrad.addColorStop(0, main);
    loopGrad.addColorStop(0.55, '#df374b');
    loopGrad.addColorStop(1, '#8c1724');
    ctx.fillStyle = loopGrad;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.05;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(dir * 6, -9.5, dir * 15, -6.5, dir * 13, 0.5);
    ctx.bezierCurveTo(dir * 11.5, 6, dir * 4.5, 4.5, 0, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle sheen inside loop
    ctx.fillStyle = `rgba(255, 224, 195, ${(0.22 + localLight * 0.25).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(dir * 6.5, -2.2, 3.2, 1.3, dir * -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Plump center knot
  ctx.fillStyle = main;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-3.4, -3.2, 6.8, 6.4, 2.5);
  ctx.fill();
  ctx.stroke();
}

/** Faceted classic metallic Christmas star (gold or silver) hanging from a fine gold thread */
function drawStarOrnament(
  ctx: CanvasRenderingContext2D,
  orn: PlacedOrnament,
  localLight: number
): void {
  ctx.save();

  const isSilver = orn.color === '#e8eef6';

  // Fine gold hanging thread & small eyelet ring
  ctx.strokeStyle = 'rgba(235, 205, 128, 0.85)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(0, -10.8);
  ctx.stroke();

  ctx.strokeStyle = isSilver ? '#d8e2ef' : '#f2cf74';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.arc(0, -10.2, 1.5, 0, Math.PI * 2);
  ctx.stroke();

  const outerR = 11.2;
  const innerR = 4.7;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r + 1.2]);
  }

  // Soft drop shadow
  ctx.fillStyle = 'rgba(4, 14, 9, 0.38)';
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + 1.2, pts[0][1] + 2.0);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0] + 1.2, pts[i][1] + 2.0);
  }
  ctx.closePath();
  ctx.fill();

  // Alternating faceted 3D triangles from center to vertices
  const lightFacet = isSilver ? '#ffffff' : '#fff3be';
  const midFacet = isSilver ? '#d7e2f0' : '#ebc055';
  const darkFacet = isSilver ? '#97abc2' : '#b77f1d';
  const cx = 0;
  const cy = 1.2;

  for (let i = 0; i < 10; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % 10];
    ctx.fillStyle = i % 2 === 0 ? (i === 0 || i === 8 ? lightFacet : midFacet) : darkFacet;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp metallic outer rim
  ctx.strokeStyle = isSilver ? '#eef5ff' : '#ffe69a';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.stroke();

  // Center glint catching candlelight
  const glintAlpha = Math.min(1, 0.55 + localLight * 0.45);
  ctx.fillStyle = `rgba(255, 255, 245, ${glintAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
  ctx.fill();

  if (localLight > 0.15) {
    ctx.strokeStyle = `rgba(255, 250, 224, ${(localLight * 0.72).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - 4.2, cy);
    ctx.lineTo(cx + 4.2, cy);
    ctx.moveTo(cx, cy - 4.2);
    ctx.lineTo(cx, cy + 4.2);
    ctx.stroke();
  }

  ctx.restore();
}

/** Classic polished golden Christmas bell with swinging clapper & mini crimson bow */
function drawBellOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Fine gold hanging thread
  ctx.strokeStyle = 'rgba(235, 205, 128, 0.85)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(0, -11.5);
  ctx.stroke();

  // Soft drop shadow
  ctx.fillStyle = 'rgba(4, 14, 9, 0.38)';
  ctx.beginPath();
  ctx.ellipse(1.3, 2.0, 9.2, 10.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brass crown loop
  ctx.strokeStyle = '#e7be58';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, -10.2, 2.0, 0, Math.PI * 2);
  ctx.stroke();

  // Dark underside hollow of the bell
  ctx.fillStyle = '#4e2e07';
  ctx.beginPath();
  ctx.ellipse(0, 7.6, 8.8, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Golden clapper peeking out the bottom
  const clapperGrad = ctx.createRadialGradient(-0.7, 8.6, 0.4, 0, 9.5, 2.6);
  clapperGrad.addColorStop(0, '#fff4be');
  clapperGrad.addColorStop(0.6, '#e2b03f');
  clapperGrad.addColorStop(1, '#8c5c10');
  ctx.fillStyle = clapperGrad;
  ctx.beginPath();
  ctx.arc(0, 9.5, 2.35, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted golden bell body
  const bellGrad = ctx.createLinearGradient(-9.5, -6, 9.5, 6);
  bellGrad.addColorStop(0, '#9c6814');
  bellGrad.addColorStop(0.24, '#f3ca60');
  bellGrad.addColorStop(0.42, '#fff5c8');
  bellGrad.addColorStop(0.66, '#dfab3c');
  bellGrad.addColorStop(1, '#8c5a10');
  ctx.fillStyle = bellGrad;
  ctx.strokeStyle = '#6e450a';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(0, -8.8);
  ctx.bezierCurveTo(5.6, -8.8, 6.2, -2.5, 7.4, 2.6);
  ctx.quadraticCurveTo(8.4, 5.8, 9.8, 7.3);
  ctx.quadraticCurveTo(0, 9.8, -9.8, 7.3);
  ctx.quadraticCurveTo(-8.4, 5.8, -7.4, 2.6);
  ctx.bezierCurveTo(-6.2, -2.5, -5.6, -8.8, 0, -8.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Decorative embossed rim bands near bell skirt
  ctx.strokeStyle = `rgba(255, 244, 200, ${(0.55 + localLight * 0.3).toFixed(3)})`;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-7.6, 4.4);
  ctx.quadraticCurveTo(0, 6.5, 7.6, 4.4);
  ctx.stroke();

  // Crisp glossy vertical sheen along left side of bell
  ctx.fillStyle = `rgba(255, 252, 234, ${(0.52 + localLight * 0.32).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(-3.2, -6.6);
  ctx.quadraticCurveTo(-4.8, -0.5, -6.2, 5.2);
  ctx.lineTo(-4.4, 5.5);
  ctx.quadraticCurveTo(-3.1, -0.4, -1.9, -6.4);
  ctx.closePath();
  ctx.fill();

  // Mini classic festive crimson ribbon bow tied at the top of the bell
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#cf1e31';
    ctx.strokeStyle = '#f2cf74';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, -8.6);
    ctx.bezierCurveTo(dir * 2.5, -12.4, dir * 6.5, -11.4, dir * 5.6, -8.4);
    ctx.bezierCurveTo(dir * 4.8, -6.6, dir * 1.8, -7.2, 0, -8.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#a81424';
  ctx.beginPath();
  ctx.arc(0, -8.4, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Glossy festive crimson Christmas heart with fine gold trim & hanging thread */
function drawHeartOrnament(
  ctx: CanvasRenderingContext2D,
  orn: PlacedOrnament,
  localLight: number
): void {
  ctx.save();

  // Fine gold hanging thread + mini metallic cap
  ctx.strokeStyle = 'rgba(235, 205, 128, 0.85)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -15.5);
  ctx.lineTo(0, -9.2);
  ctx.stroke();

  ctx.fillStyle = '#e7be5a';
  ctx.beginPath();
  ctx.roundRect(-2.1, -9.8, 4.2, 2.7, 0.8);
  ctx.fill();

  const traceHeart = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(ox, oy - 5.8);
    ctx.bezierCurveTo(ox + 3.2, oy - 11.4, ox + 11.4, oy - 8.8, ox + 10.2, oy - 1.4);
    ctx.bezierCurveTo(ox + 9.2, oy + 4.4, ox + 3.6, oy + 7.8, ox, oy + 10.6);
    ctx.bezierCurveTo(ox - 3.6, oy + 7.8, ox - 9.2, oy + 4.4, ox - 10.2, oy - 1.4);
    ctx.bezierCurveTo(ox - 11.4, oy - 8.8, ox - 3.2, oy - 11.4, ox, oy - 5.8);
    ctx.closePath();
  };

  // Soft drop shadow
  ctx.fillStyle = 'rgba(4, 14, 9, 0.38)';
  traceHeart(1.2, 2.0);
  ctx.fill();

  // Rich glossy crimson glass shading
  const main = orn.color || '#cf1e31';
  const heartGrad = ctx.createRadialGradient(-3.6, -4.4, 1.0, 0, 0, 12.6);
  heartGrad.addColorStop(0, '#ff8e99');
  heartGrad.addColorStop(0.26, '#e6293d');
  heartGrad.addColorStop(0.72, main);
  heartGrad.addColorStop(1, '#6c0916');
  ctx.fillStyle = heartGrad;
  traceHeart(0, 0);
  ctx.fill();

  // Warm candlelight bounce on lower-right curve
  if (localLight > 0.08) {
    ctx.save();
    traceHeart(0, 0);
    ctx.clip();
    const bounce = ctx.createRadialGradient(4.5, 3.8, 0.5, 4.5, 3.8, 7.5);
    bounce.addColorStop(0, `rgba(255, 226, 150, ${(localLight * 0.5).toFixed(3)})`);
    bounce.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = bounce;
    ctx.fillRect(-12, -12, 24, 24);
    ctx.restore();
  }

  // Fine classic golden filigree border
  ctx.strokeStyle = orn.accentColor || '#f2cf74';
  ctx.lineWidth = 1.05;
  traceHeart(0, 0);
  ctx.stroke();

  // Crisp glossy curved highlight on upper-left lobe
  ctx.fillStyle = 'rgba(255, 250, 248, 0.78)';
  ctx.beginPath();
  ctx.ellipse(-4.4, -4.2, 2.7, 1.45, -0.58, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(-6.4, -1.5, 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Classic glazed red-and-white peppermint candy cane hanging from a fine gold thread */
function drawCandyCaneOrnament(ctx: CanvasRenderingContext2D, localLight: number): void {
  ctx.save();

  // Fine gold hanging thread attached at the top crook
  ctx.strokeStyle = 'rgba(235, 205, 128, 0.85)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(1.2, -11.4);
  ctx.stroke();

  const traceCaneCenterline = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(ox + 5.6, oy - 4.2);
    ctx.bezierCurveTo(ox + 6.2, oy - 11.4, ox - 3.6, oy - 12.2, ox - 3.8, oy - 4.6);
    ctx.lineTo(ox - 3.8, oy + 11.2);
  };

  // Soft drop shadow
  ctx.strokeStyle = 'rgba(4, 14, 9, 0.38)';
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceCaneCenterline(1.3, 2.0);
  ctx.stroke();

  // Crisp white peppermint body
  ctx.strokeStyle = '#fffaf3';
  ctx.lineWidth = 5.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceCaneCenterline(0, 0);
  ctx.stroke();

  // Red candy-cane stripes clipped cleanly to the cane silhouette via source-atop on a tiny offscreen?
  // Even faster & zero allocations: draw precise angled crimson bands along the shaft and crook!
  ctx.save();
  ctx.strokeStyle = '#d81b2c';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'butt';

  // Diagonal stripes along the vertical stem
  const stemStripeYs = [-3.6, 0.6, 4.8, 9.0];
  for (const sy of stemStripeYs) {
    ctx.beginPath();
    ctx.moveTo(-6.1, sy + 1.15);
    ctx.lineTo(-1.5, sy - 1.15);
    ctx.stroke();
  }

  // Stripes curving around the top hook
  const hookStripes: Array<[number, number, number, number]> = [
    [-5.7, -7.2, -1.6, -5.8],
    [-2.5, -10.8, -0.4, -7.0],
    [2.1, -10.9, 1.3, -6.8],
    [6.1, -7.9, 3.3, -5.7],
  ];
  for (const [x1, y1, x2, y2] of hookStripes) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  // Glossy specular highlight curving along the peppermint candy cane
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.52 + localLight * 0.25).toFixed(3)})`;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  traceCaneCenterline(-1.1, -0.7);
  ctx.stroke();

  // Tiny festive gold-and-red collar tie on the neck of the candy cane
  ctx.strokeStyle = '#f0cb6e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6.3, -2.0);
  ctx.lineTo(-1.3, -2.0);
  ctx.stroke();

  ctx.fillStyle = '#cf1e31';
  ctx.beginPath();
  ctx.ellipse(-7.1, -1.3, 1.6, 0.9, -0.45, 0, Math.PI * 2);
  ctx.ellipse(-0.5, -1.3, 1.6, 0.9, 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAllGifts(
  ctx: CanvasRenderingContext2D,
  gifts: PlacedGift[],
  warmth: number,
  now: number,
  t: number,
  greetingOpened: boolean
): void {
  type RenderGift =
    | { isSpecial: true; y: number }
    | { isSpecial: false; y: number; gift: PlacedGift };

  const items: RenderGift[] = [
    ...gifts.map((gift) => ({ isSpecial: false as const, y: gift.y, gift })),
    { isSpecial: true, y: SPECIAL_GIFT.y },
  ];
  items.sort((a, b) => a.y - b.y);

  for (const item of items) {
    if (item.isSpecial) {
      drawSpecialGreetingGift(ctx, warmth, t, greetingOpened);
    } else {
      drawUserGift(ctx, item.gift, warmth, now);
    }
  }
}

function drawUserGift(
  ctx: CanvasRenderingContext2D,
  gift: PlacedGift,
  warmth: number,
  now: number
): void {
  if (gift.isSantaSurprise) {
    drawSantaSurpriseGift(ctx, gift, warmth, now);
    return;
  }

  const age = Math.max(0, (now - gift.placedAt) / 1000);
  // Soft cozy settle bounce when freshly placed
  const bounce =
    age < 0.45 ? Math.exp(-age * 7) * Math.sin(age * 18) * 0.14 : 0;
  const scaleX = 1 + bounce * 0.7;
  const scaleY = 1 - bounce;

  const { x, y, width: w, height: h, boxColor, ribbonColor, pattern } = gift;

  ctx.save();
  ctx.translate(x, y + h * 0.5);
  ctx.scale(scaleX, scaleY);
  ctx.translate(0, -h * 0.5);

  // Soft shadow on snow
  ctx.fillStyle = 'rgba(20, 35, 62, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.52, w * 0.56, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main box body
  const left = -w * 0.5;
  const top = -h * 0.5;
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.roundRect(left, top + 6, w, h - 6, 3);
  ctx.fill();

  // Pattern clipped to box body
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top + 6, w, h - 6, 3);
  ctx.clip();

  if (pattern === 'dots') {
    ctx.fillStyle = 'rgba(255, 245, 224, 0.34)';
    for (let px = left + 5; px < left + w; px += 9) {
      for (let py = top + 11; py < top + h; py += 9) {
        ctx.beginPath();
        ctx.arc(px + ((py % 18) * 0.25), py, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'stripes') {
    ctx.strokeStyle = 'rgba(255, 244, 218, 0.22)';
    ctx.lineWidth = 3;
    for (let px = left - h; px < left + w + h; px += 9) {
      ctx.beginPath();
      ctx.moveTo(px, top + 6);
      ctx.lineTo(px + h * 0.65, top + h);
      ctx.stroke();
    }
  } else if (pattern === 'stars') {
    ctx.fillStyle = 'rgba(255, 232, 165, 0.48)';
    drawMiniStar(ctx, left + w * 0.24, top + h * 0.48, 3);
    drawMiniStar(ctx, left + w * 0.76, top + h * 0.72, 2.7);
  }

  // Right-side depth shading
  const shade = ctx.createLinearGradient(left, 0, left + w, 0);
  shade.addColorStop(0, `rgba(255, 235, 195, ${(0.08 + warmth * 0.14).toFixed(3)})`);
  shade.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(8, 12, 24, 0.26)');
  ctx.fillStyle = shade;
  ctx.fillRect(left, top + 6, w, h);
  ctx.restore();

  // Overhanging lid
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.roundRect(left - 1.5, top, w + 3, 8.5, 2.2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 245, 220, ${(0.14 + warmth * 0.12).toFixed(3)})`;
  ctx.beginPath();
  ctx.roundRect(left - 1.5, top, w + 3, 3.2, [2, 2, 0, 0]);
  ctx.fill();

  // Ribbon vertical & horizontal bands
  const ribW = Math.max(5.5, w * 0.16);
  ctx.fillStyle = ribbonColor;
  ctx.fillRect(-ribW * 0.5, top, ribW, h);
  ctx.fillRect(left, top + h * 0.48, w, ribW * 0.78);

  // Fluffy bow on lid
  ctx.fillStyle = ribbonColor;
  ctx.strokeStyle = 'rgba(255, 250, 235, 0.35)';
  ctx.lineWidth = 0.8;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, top + 1);
    ctx.bezierCurveTo(dir * 5, top - 9, dir * 13, top - 6, dir * 9.5, top + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, top + 0.5, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

interface SantaGiftSpriteSet {
  bodyBase: HTMLCanvasElement;
  bodyOverlay: HTMLCanvasElement;
  sheenStrip: HTMLCanvasElement;
  lid: HTMLCanvasElement;
  bodyPad: number;
  bodyLogicalW: number;
  bodyLogicalH: number;
  sheenW: number;
  sheenCenterX: number;
  lidPadX: number;
  lidPadTop: number;
  lidLogicalW: number;
  lidLogicalH: number;
}

const santaGiftSpriteCache = new Map<string, SantaGiftSpriteSet>();

function getSantaGiftSprites(w: number, h: number): SantaGiftSpriteSet {
  const key = `${w}x${h}`;
  const existing = santaGiftSpriteCache.get(key);
  if (existing) return existing;

  const left = -w * 0.5;
  const top = -h * 0.5;
  const ribW = Math.max(7.5, w * 0.165);

  const bodyPad = 2;
  const bodyLogicalW = w + bodyPad * 2;
  const bodyLogicalH = h + bodyPad * 2;

  // 1. Shimmering antique-gold satin box base
  const bodyBase = document.createElement('canvas');
  bodyBase.width = Math.ceil(bodyLogicalW * 2);
  bodyBase.height = Math.ceil(bodyLogicalH * 2);
  const bCtx = bodyBase.getContext('2d');
  if (bCtx) {
    bCtx.save();
    bCtx.scale(2, 2);
    bCtx.translate(bodyPad + w * 0.5, bodyPad + h * 0.5);
    const goldBody = bCtx.createLinearGradient(left, top + 6, left + w, top + h);
    goldBody.addColorStop(0, '#f4d678');
    goldBody.addColorStop(0.42, '#dfb147');
    goldBody.addColorStop(0.8, '#c28d28');
    goldBody.addColorStop(1, '#986919');
    bCtx.fillStyle = goldBody;
    bCtx.beginPath();
    bCtx.roundRect(left, top + 6, w, h - 6, 3.5);
    bCtx.fill();
    bCtx.restore();
  }

  // 2. Pre-baked diagonal satin sheen strip (avoids per-frame CanvasGradient creation)
  const sheenW = 48;
  const sheenCenterX = 24;
  const sheenStrip = document.createElement('canvas');
  sheenStrip.width = Math.ceil(sheenW * 2);
  sheenStrip.height = Math.ceil(h * 2);
  const sCtx = sheenStrip.getContext('2d');
  if (sCtx) {
    sCtx.save();
    sCtx.scale(2, 2);
    const sheen = sCtx.createLinearGradient(sheenCenterX - 10, 0, sheenCenterX + 14, h);
    sheen.addColorStop(0, 'rgba(255, 250, 224, 0)');
    sheen.addColorStop(0.5, 'rgba(255, 250, 224, 0.34)');
    sheen.addColorStop(1, 'rgba(255, 250, 224, 0)');
    sCtx.fillStyle = sheen;
    sCtx.fillRect(0, 0, sheenW, h);
    sCtx.restore();
  }

  // 3. Embossed ivory-gold stars, gold border trim & royal-crimson velvet ribbons
  const bodyOverlay = document.createElement('canvas');
  bodyOverlay.width = Math.ceil(bodyLogicalW * 2);
  bodyOverlay.height = Math.ceil(bodyLogicalH * 2);
  const oCtx = bodyOverlay.getContext('2d');
  if (oCtx) {
    oCtx.save();
    oCtx.scale(2, 2);
    oCtx.translate(bodyPad + w * 0.5, bodyPad + h * 0.5);

    oCtx.save();
    oCtx.beginPath();
    oCtx.roundRect(left, top + 6, w, h - 6, 3.5);
    oCtx.clip();
    oCtx.fillStyle = 'rgba(255, 248, 212, 0.65)';
    drawMiniStar(oCtx, left + w * 0.22, top + h * 0.44, 3.2);
    drawMiniStar(oCtx, left + w * 0.78, top + h * 0.4, 2.8);
    drawMiniStar(oCtx, left + w * 0.26, top + h * 0.78, 2.6);
    drawMiniStar(oCtx, left + w * 0.76, top + h * 0.76, 3.3);
    oCtx.restore();

    oCtx.strokeStyle = 'rgba(255, 240, 186, 0.55)';
    oCtx.lineWidth = 0.9;
    oCtx.beginPath();
    oCtx.roundRect(left + 0.5, top + 6.5, w - 1, h - 7, 3.2);
    oCtx.stroke();

    oCtx.fillStyle = '#b91c2e';
    oCtx.fillRect(-ribW * 0.5, top + 6, ribW, h - 6);
    oCtx.fillRect(left, top + h * 0.52, w, ribW * 0.74);

    oCtx.fillStyle = '#fae196';
    oCtx.fillRect(-ribW * 0.5, top + 6, 0.9, h - 6);
    oCtx.fillRect(ribW * 0.5 - 0.9, top + 6, 0.9, h - 6);
    oCtx.restore();
  }

  // 4. Detached overhanging gold lid + lush double-loop crimson bow
  const lidPadX = 6;
  const lidPadTop = 18;
  const lidLogicalW = w + lidPadX * 2;
  const lidLogicalH = 32;
  const lid = document.createElement('canvas');
  lid.width = Math.ceil(lidLogicalW * 2);
  lid.height = Math.ceil(lidLogicalH * 2);
  const lCtx = lid.getContext('2d');
  if (lCtx) {
    lCtx.save();
    lCtx.scale(2, 2);
    lCtx.translate(lidPadX + w * 0.5, lidPadTop + h * 0.5);

    const lidGrad = lCtx.createLinearGradient(left - 2, top, left + w + 2, top + 9.5);
    lidGrad.addColorStop(0, '#fae192');
    lidGrad.addColorStop(0.55, '#e2b54c');
    lidGrad.addColorStop(1, '#b68222');
    lCtx.fillStyle = lidGrad;
    lCtx.beginPath();
    lCtx.roundRect(left - 2, top - 0.5, w + 4, 9.5, 2.6);
    lCtx.fill();
    lCtx.strokeStyle = 'rgba(255, 245, 200, 0.6)';
    lCtx.lineWidth = 0.85;
    lCtx.stroke();

    lCtx.fillStyle = '#b91c2e';
    lCtx.fillRect(-ribW * 0.5, top - 0.5, ribW, 9.5);

    lCtx.fillStyle = '#c42034';
    lCtx.strokeStyle = '#f8df8c';
    lCtx.lineWidth = 1.05;
    for (const dir of [-1, 1]) {
      lCtx.beginPath();
      lCtx.moveTo(0, top);
      lCtx.bezierCurveTo(dir * 6, top - 13, dir * 18, top - 9, dir * 13, top + 0.5);
      lCtx.closePath();
      lCtx.fill();
      lCtx.stroke();

      lCtx.beginPath();
      lCtx.moveTo(0, top);
      lCtx.bezierCurveTo(dir * 3.5, top - 9, dir * 10, top - 6, dir * 7.5, top + 0.5);
      lCtx.closePath();
      lCtx.fill();
    }
    lCtx.fillStyle = '#e53348';
    lCtx.beginPath();
    lCtx.arc(0, top - 0.2, 3.6, 0, Math.PI * 2);
    lCtx.fill();
    lCtx.stroke();
    lCtx.restore();
  }

  const spriteSet: SantaGiftSpriteSet = {
    bodyBase,
    bodyOverlay,
    sheenStrip,
    lid,
    bodyPad,
    bodyLogicalW,
    bodyLogicalH,
    sheenW,
    sheenCenterX,
    lidPadX,
    lidPadTop,
    lidLogicalW,
    lidLogicalH,
  };
  santaGiftSpriteCache.set(key, spriteSet);
  return spriteSet;
}

/**
 * Draws Santa's special extra-large shimmering golden wiggle gift!
 * - Wiggles & hops curiously every ~3.2 seconds to invite tapping.
 * - When tapped, its lid pops dramatically open with a warm starlight beam and a smiling
 *   gingerbread man or Christmas teddy peeking out and waving!
 */
function drawSantaSurpriseGift(
  ctx: CanvasRenderingContext2D,
  gift: PlacedGift,
  warmth: number,
  now: number
): void {
  const age = Math.max(0, (now - gift.placedAt) / 1000);
  const t = now * 0.001;
  const openAge = gift.openedAt ? now - gift.openedAt : 99999;
  const isPopped = openAge >= 0 && openAge < 2350;

  // Soft landing bounce when freshly conjured by Santa
  const landBounce = age < 0.55 ? Math.exp(-age * 6.5) * Math.sin(age * 16) * 0.16 : 0;

  // Periodic curious wiggle every ~3.2 seconds while closed
  let wiggleRot = 0;
  let wiggleHop = 0;
  let lidLift = 0;
  let lidTilt = 0;
  let toyPop = 0;
  let lightBeamAlpha = 0;

  if (isPopped) {
    if (openAge < 240) {
      // Energetic spring pop open
      const p = openAge / 240;
      const easeOut = 1 - Math.pow(1 - p, 3);
      lidLift = 27 * easeOut;
      lidTilt = -0.52 * easeOut;
      toyPop = Math.min(1, p * 1.15);
      wiggleHop = -Math.sin(p * Math.PI) * 6.5;
      lightBeamAlpha = easeOut;
    } else if (openAge < 1700) {
      // Joyful open hold with waving toy & hovering lid
      const holdT = (openAge - 240) * 0.001;
      lidLift = 27 + Math.sin(holdT * 7) * 1.8;
      lidTilt = -0.52 + Math.sin(holdT * 5.5) * 0.05;
      toyPop = 1;
      lightBeamAlpha = 0.88 + 0.12 * Math.sin(holdT * 10);
    } else {
      // Playful settle close
      const p = (openAge - 1700) / 650;
      const easeIn = p * p;
      lidLift = 27 * (1 - easeIn);
      lidTilt = -0.52 * (1 - easeIn);
      toyPop = Math.max(0, 1 - p * 1.35);
      lightBeamAlpha = Math.max(0, 1 - p * 1.4);
    }
  } else if (age >= 0.55) {
    const cycle = (age + 0.9) % 3.2;
    if (cycle < 0.78) {
      const wp = cycle / 0.78;
      const env = Math.sin(wp * Math.PI);
      wiggleRot = Math.sin(wp * Math.PI * 5) * 0.105 * env;
      wiggleHop = -Math.abs(Math.sin(wp * Math.PI * 2)) * 4.2 * env;
      lidLift = Math.max(0, Math.sin(wp * Math.PI * 2)) * 2.4 * env;
    }
  }

  const scaleX = 1 + landBounce * 0.75 + (isPopped && openAge < 160 ? 0.08 : 0);
  const scaleY = 1 - landBounce - (isPopped && openAge < 160 ? 0.06 : 0);

  const { x, y, width: w, height: h } = gift;
  const left = -w * 0.5;
  const top = -h * 0.5;
  const shimmer = 0.55 + 0.45 * Math.sin(t * 3.1 + gift.placedAt * 0.001);

  ctx.save();
  ctx.translate(x, y + h * 0.5);

  // Soft shadow on snow beneath gift
  ctx.fillStyle = 'rgba(18, 30, 56, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.58 * (1 - Math.abs(wiggleHop) * 0.02), 6.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Luminous golden starlight halo (cached sprite, zero per-frame gradient cost)
  const sprites = getEffectSprites();
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const auraR = 44 + shimmer * 6 + (isPopped ? 14 : 0);
  ctx.globalAlpha = Math.min(1, 0.38 + shimmer * 0.2 + warmth * 0.12 + (isPopped ? 0.25 : 0));
  ctx.drawImage(sprites.warmGlow, -auraR, -h * 0.5 - auraR, auraR * 2, auraR * 2);
  ctx.restore();

  ctx.translate(0, wiggleHop);
  ctx.rotate(wiggleRot);
  ctx.scale(scaleX, scaleY);
  ctx.translate(0, -h * 0.5);

  // Warm golden magic beam streaming out of the open box
  if (lightBeamAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beamGrad = ctx.createLinearGradient(0, top + 6, 0, top - 62);
    beamGrad.addColorStop(0, `rgba(255, 240, 170, ${(lightBeamAlpha * 0.65).toFixed(3)})`);
    beamGrad.addColorStop(0.6, `rgba(255, 224, 128, ${(lightBeamAlpha * 0.25).toFixed(3)})`);
    beamGrad.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(left + 4, top + 7);
    ctx.lineTo(left - 18, top - 62);
    ctx.lineTo(left + w + 18, top - 62);
    ctx.lineTo(left + w - 4, top + 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Peeking cute surprise toy (Gingerbread man or Christmas Teddy!) emerging from the open box
  if (toyPop > 0.02) {
    ctx.save();
    // Clip slightly above box opening so the figure smoothly rises from inside
    ctx.beginPath();
    ctx.rect(left - 24, top - 70, w + 48, 78);
    ctx.clip();

    const riseY = top + 18 - toyPop * 25;
    const wave = Math.sin(t * 16) * 0.35;
    ctx.translate(0, riseY);
    ctx.rotate(Math.sin(t * 7.5) * 0.06);

    if (gift.surpriseToy === 'teddy') {
      // Cute Christmas Teddy Bear with tiny Santa hat
      ctx.fillStyle = '#a86b3a';
      ctx.beginPath();
      ctx.arc(-8.5, -10.5, 4.4, 0, Math.PI * 2);
      ctx.arc(8.5, -10.5, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dfb182';
      ctx.beginPath();
      ctx.arc(-8.5, -10.5, 2.3, 0, Math.PI * 2);
      ctx.arc(8.5, -10.5, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Teddy body & waving paws
      ctx.fillStyle = '#a86b3a';
      ctx.beginPath();
      ctx.ellipse(0, 7, 10.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(dir * 9.5, 3);
        ctx.rotate(dir * (-0.55 + wave));
        ctx.fillStyle = '#9a5f31';
        ctx.beginPath();
        ctx.ellipse(dir * 3.5, -2, 4.6, 3.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Teddy head & cream snout
      ctx.fillStyle = '#b47440';
      ctx.beginPath();
      ctx.arc(0, -3.5, 9.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#edd1ad';
      ctx.beginPath();
      ctx.ellipse(0, -1, 4.8, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eyes & button nose
      ctx.fillStyle = '#1f1610';
      ctx.beginPath();
      ctx.arc(-3.6, -5.2, 1.35, 0, Math.PI * 2);
      ctx.arc(3.6, -5.2, 1.35, 0, Math.PI * 2);
      ctx.ellipse(0, -2, 2.1, 1.45, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tiny Santa hat on Teddy
      ctx.fillStyle = '#c81f2f';
      ctx.beginPath();
      ctx.moveTo(-6.5, -11.5);
      ctx.quadraticCurveTo(0, -22, 9, -15.5);
      ctx.lineTo(6, -11.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff9f0';
      ctx.beginPath();
      ctx.roundRect(-7.5, -13, 14.5, 3.2, 1.6);
      ctx.arc(9.4, -15.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cute smiling Lebkuchenmann (Gingerbread Man) with icing & red bow tie
      ctx.fillStyle = '#b8682b';
      ctx.strokeStyle = '#7e3f14';
      ctx.lineWidth = 0.9;
      // Torso
      ctx.beginPath();
      ctx.roundRect(-9.5, 1, 19, 15, 7);
      ctx.fill();
      ctx.stroke();
      // Waving gingerbread arms
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(dir * 8.5, 4);
        ctx.rotate(dir * (-0.5 + wave));
        ctx.fillStyle = '#b8682b';
        ctx.beginPath();
        ctx.roundRect(dir > 0 ? -1 : -8.5, -2.6, 9.5, 5.2, 2.6);
        ctx.fill();
        ctx.stroke();
        // White icing wrist squiggle
        ctx.strokeStyle = '#fff9ee';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(dir * 6, -2);
        ctx.lineTo(dir * 6, 2);
        ctx.stroke();
        ctx.restore();
      }
      // Head
      ctx.fillStyle = '#c27031';
      ctx.strokeStyle = '#7e3f14';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, -5.5, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // White icing eyes, rosy cheeks & big smile
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(-3.2, -7.2, 1.45, 0, Math.PI * 2);
      ctx.arc(3.2, -7.2, 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f1712';
      ctx.beginPath();
      ctx.arc(-3.1, -7.2, 0.75, 0, Math.PI * 2);
      ctx.arc(3.1, -7.2, 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(235, 102, 108, 0.65)';
      ctx.beginPath();
      ctx.arc(-5.4, -4.6, 1.6, 0, Math.PI * 2);
      ctx.arc(5.4, -4.6, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fffaf0';
      ctx.lineWidth = 1.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -5.2, 4.1, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
      // Festive crimson bow tie + green candy button
      ctx.fillStyle = '#d12034';
      ctx.beginPath();
      ctx.moveTo(0, 2.5);
      ctx.lineTo(-4.8, 0.3);
      ctx.lineTo(-4.8, 4.7);
      ctx.closePath();
      ctx.moveTo(0, 2.5);
      ctx.lineTo(4.8, 0.3);
      ctx.lineTo(4.8, 4.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2da854';
      ctx.beginPath();
      ctx.arc(0, 8.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Dark inner box rim visible when lid lifts
  if (lidLift > 1) {
    ctx.fillStyle = '#53320d';
    ctx.beginPath();
    ctx.roundRect(left + 1, top + 5, w - 2, 5, 1.5);
    ctx.fill();
  }

  // Main shimmering antique-gold satin box body + traveling sheen + ribbons (pre-baked 2x sprites)
  const giftSprites = getSantaGiftSprites(w, h);
  ctx.drawImage(
    giftSprites.bodyBase,
    left - giftSprites.bodyPad,
    top - giftSprites.bodyPad,
    giftSprites.bodyLogicalW,
    giftSprites.bodyLogicalH
  );

  // Traveling satin sheen highlight clipped to body (zero per-frame gradient allocation)
  const sheenX = left + (((t * 0.35) % 1.8) - 0.4) * w;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top + 6, w, h - 6, 3.5);
  ctx.clip();
  ctx.drawImage(
    giftSprites.sheenStrip,
    sheenX - giftSprites.sheenCenterX,
    top,
    giftSprites.sheenW,
    h
  );
  ctx.restore();

  // Embossed ivory-gold stars, gold border trim & royal-crimson velvet ribbons
  ctx.drawImage(
    giftSprites.bodyOverlay,
    left - giftSprites.bodyPad,
    top - giftSprites.bodyPad,
    giftSprites.bodyLogicalW,
    giftSprites.bodyLogicalH
  );

  // Detached lid & lush double-loop bow (lifts & tilts open when popped!)
  ctx.save();
  ctx.translate(left - 1, top + 4 - lidLift);
  ctx.rotate(lidTilt);
  ctx.translate(-(left - 1), -(top + 4));
  ctx.drawImage(
    giftSprites.lid,
    left - giftSprites.lidPadX,
    top - giftSprites.lidPadTop,
    giftSprites.lidLogicalW,
    giftSprites.lidLogicalH
  );
  ctx.restore();

  // Twinkling star glints around the gift inviting a tap
  const glintA = Math.max(0, Math.sin(t * 4.2 + gift.placedAt * 0.002));
  const glintB = Math.max(0, Math.sin(t * 4.2 + 2.1 + gift.placedAt * 0.002));
  if (glintA > 0.15) {
    drawFourPointGlint(ctx, left + 2, top - 4 - lidLift * 0.4, 5.2 * glintA, `rgba(255, 248, 210, ${glintA.toFixed(3)})`);
  }
  if (glintB > 0.15) {
    drawFourPointGlint(ctx, left + w - 2, top + 4, 4.4 * glintB, `rgba(255, 238, 170, ${glintB.toFixed(3)})`);
  }

  ctx.restore();
}

function drawSpecialGiftTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  t: number,
  charred: boolean
): void {
  ctx.save();
  ctx.translate(x + 15, top + 17);
  ctx.rotate((charred ? 0.34 : 0.24) + Math.sin(t * 1.8) * (charred ? 0.01 : 0.03));
  ctx.fillStyle = charred ? '#403b38' : '#fdf4e1';
  ctx.strokeStyle = charred ? '#1f1c1b' : '#d3a64c';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(-8, -5.5, 16, 11, 1.8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = charred ? '#262220' : '#b98732';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-7, -4.5);
  ctx.lineTo(0, 1);
  ctx.lineTo(7, -4.5);
  ctx.stroke();
  ctx.restore();
}

function drawSpecialGreetingGift(
  ctx: CanvasRenderingContext2D,
  warmth: number,
  t: number,
  greetingOpened: boolean,
  fireSeq?: TreeFireRescueState
): void {
  const { x, y, height: h } = SPECIAL_GIFT;
  const sprites = getEffectSprites();
  const shimmer = 0.55 + 0.45 * Math.sin(t * 2.3);
  const top = y - h * 0.5;
  const giftTopEdge = top - 16;
  const giftBottomEdge = y + h * 0.5 + 14;

  // During the angel's golden restoration sweep: smoothly reveal the fresh red/gold gift from top to bottom
  if (fireSeq && fireSeq.active && fireSeq.phase === 'angel_magic' && fireSeq.restoreProgress > 0) {
    const sweepY = fireSeq.restoreSweepY;
    const restoredRatio = Math.max(
      0,
      Math.min(1, (sweepY - giftTopEdge) / Math.max(1, giftBottomEdge - giftTopEdge))
    );

    // Returning golden aura as the angel restores the gift
    if (restoredRatio > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const auraR = 54 + shimmer * 6;
      ctx.globalAlpha =
        restoredRatio *
        Math.min(1, (greetingOpened ? 0.34 : 0.54) + shimmer * 0.22 + warmth * 0.14);
      ctx.drawImage(sprites.warmGlow, x - auraR, y - 2 - auraR, auraR * 2, auraR * 2);
      ctx.restore();
    }

    // Portion below the magic sweep: still charred
    if (sweepY < giftBottomEdge) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 62, sweepY, 124, giftBottomEdge - sweepY + 12);
      ctx.clip();
      ctx.drawImage(sprites.charredSpecialGiftBody, x - 50, y - 46, 100, 84);
      drawSpecialGiftTag(ctx, x, top, t, true);
      ctx.restore();
    }

    // Portion above the magic sweep: renewed gleaming crimson & gold
    if (sweepY > giftTopEdge) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 62, giftTopEdge - 12, 124, sweepY - (giftTopEdge - 12));
      ctx.clip();
      ctx.drawImage(sprites.specialGiftBody, x - 50, y - 46, 100, 84);
      drawSpecialGiftTag(ctx, x, top, t, false);
      ctx.restore();
    }

    // Magical golden burst right as the angel's sweep passes over the gift
    if (restoredRatio > 0.05 && restoredRatio < 0.98) {
      const burst = Math.sin(restoredRatio * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = burst * 0.78;
      const r = 42 + burst * 18;
      ctx.drawImage(sprites.warmGlow, x - r, sweepY - r, r * 2, r * 2);
      ctx.restore();
    }

    if (restoredRatio > 0.65) {
      const glintAlphaScale = (restoredRatio - 0.65) / 0.35;
      const glintA = (0.35 + 0.65 * Math.max(0, Math.sin(t * 2.8))) * glintAlphaScale;
      const glintB = (0.35 + 0.65 * Math.max(0, Math.sin(t * 2.8 + 2.1))) * glintAlphaScale;
      drawFourPointGlint(ctx, x - 18, top - 6, 4.8 * glintA, `rgba(255, 246, 204, ${glintA.toFixed(3)})`);
      drawFourPointGlint(ctx, x + 22, top + 4, 4.2 * glintB, `rgba(255, 242, 192, ${glintB.toFixed(3)})`);
    }
    return;
  }

  // During fire / extinguishing / charred smoking: cross-fade into charred gift & fade out inviting glow
  if (fireSeq && fireSeq.active) {
    const charAmt = Math.max(0, Math.min(1, fireSeq.charProgress));
    const freshAmt = 1 - charAmt;

    if (freshAmt > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const auraR = 54 + shimmer * 6;
      ctx.globalAlpha =
        freshAmt * Math.min(1, (greetingOpened ? 0.34 : 0.54) + shimmer * 0.22 + warmth * 0.14);
      ctx.drawImage(sprites.warmGlow, x - auraR, y - 2 - auraR, auraR * 2, auraR * 2);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = freshAmt;
      ctx.drawImage(sprites.specialGiftBody, x - 50, y - 46, 100, 84);
      drawSpecialGiftTag(ctx, x, top, t, false);
      ctx.restore();
    }

    if (charAmt > 0.02) {
      ctx.save();
      ctx.globalAlpha = charAmt;
      ctx.drawImage(sprites.charredSpecialGiftBody, x - 50, y - 46, 100, 84);
      drawSpecialGiftTag(ctx, x, top, t, true);
      ctx.restore();
    }

    // Subtle warm ember shimmer on top of the gift while the fire is actively burning
    if (fireSeq.fireIntensity > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const emberPulse = 0.55 + 0.45 * Math.sin(t * 11.5);
      ctx.globalAlpha = fireSeq.fireIntensity * 0.42 * emberPulse;
      ctx.drawImage(sprites.warmGlow, x - 34, top - 24, 68, 52);
      ctx.restore();
    }

    if (freshAmt > 0.15) {
      const glintA = (0.35 + 0.65 * Math.max(0, Math.sin(t * 2.8))) * freshAmt;
      const glintB = (0.35 + 0.65 * Math.max(0, Math.sin(t * 2.8 + 2.1))) * freshAmt;
      drawFourPointGlint(ctx, x - 18, top - 6, 4.8 * glintA, `rgba(255, 246, 204, ${glintA.toFixed(3)})`);
      drawFourPointGlint(ctx, x + 22, top + 4, 4.2 * glintB, `rgba(255, 242, 192, ${glintB.toFixed(3)})`);
    }
    return;
  }

  // Normal festive state: gentle inviting golden aura via cached glow sprite
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const auraR = 54 + shimmer * 6;
  ctx.globalAlpha = Math.min(1, (greetingOpened ? 0.34 : 0.54) + shimmer * 0.22 + warmth * 0.14);
  ctx.drawImage(sprites.warmGlow, x - auraR, y - 2 - auraR, auraR * 2, auraR * 2);
  ctx.restore();

  // Pre-rendered heirloom crimson box, golden satin ribbon & double-loop bow (anchor at (50, 46))
  ctx.drawImage(sprites.specialGiftBody, x - 50, y - 46, 100, 84);

  // Little cream parchment letter tag tucked onto the ribbon (gentle live sway)
  drawSpecialGiftTag(ctx, x, top, t, false);

  // Two tiny breathing glint stars near the golden bow so users notice it warmly
  const glintA = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.8));
  const glintB = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.8 + 2.1));
  drawFourPointGlint(ctx, x - 18, top - 6, 4.8 * glintA, `rgba(255, 246, 204, ${glintA.toFixed(3)})`);
  drawFourPointGlint(ctx, x + 22, top + 4, 4.2 * glintB, `rgba(255, 242, 192, ${glintB.toFixed(3)})`);
}

function drawEffectParticles(
  ctx: CanvasRenderingContext2D,
  particles: EffectParticle[],
  now: number
): void {
  for (const p of particles) {
    if (now < p.bornAt) continue;
    const progress = (now - p.bornAt) / p.lifeMs;
    const alpha = Math.max(0, 1 - progress);

    if (p.kind === 'star') {
      const twinkle = 0.72 + 0.28 * Math.sin(now * 0.022 + p.bornAt);
      const sz = p.radius * (1.12 - progress * 0.38);
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.15) * twinkle;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation ?? 0);
      ctx.fillStyle = p.color;
      drawMiniStar(ctx, 0, 0, sz);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.7, sz * 0.24), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'sparkle') {
      ctx.save();
      ctx.globalAlpha = alpha;
      drawFourPointGlint(ctx, p.x, p.y, p.radius * (1.2 - progress * 0.4), p.color);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.radius);
      g.addColorStop(0, 'rgba(225, 234, 248, 0.7)');
      g.addColorStop(1, 'rgba(225, 234, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawSubtleVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  ctx.drawImage(getEffectSprites().vignette, 0, 0, width, height);
}

function drawMiniStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number
): void {
  const innerR = outerR * 0.42;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFourPointGlint(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  if (size <= 0.4) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.quadraticCurveTo(cx, cy, cx + size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + size);
  ctx.quadraticCurveTo(cx, cy, cx - size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - size);
  ctx.closePath();
  ctx.fill();
}

/**
 * Generates a high-resolution JPEG Blob of the winter landscape & decorated tree
 * completely free of UI toolbars and overlays.
 */
export async function exportSceneToJpegBlob(
  scene: SceneState,
  ambient: RendererAmbientState
): Promise<Blob> {
  const exportWidth = 1080;
  const exportHeight = 1920;

  const offscreen = document.createElement('canvas');
  offscreen.width = exportWidth;
  offscreen.height = exportHeight;
  const ctx = offscreen.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  // Frame the tree generously for a crisp portrait card (9:16) without bottom toolbar reserve
  const transform = computeStageTransform(exportWidth, exportHeight, 90, 90);
  const exportAmbient: RendererAmbientState = {
    ...ambient,
    warmth: computeTargetWarmth(scene),
    parallax: { x: 0, y: 0, targetX: 0, targetY: 0 },
  };

  renderChristmasScene(ctx, scene, exportAmbient, transform, performance.now(), true);

  return new Promise<Blob>((resolve, reject) => {
    offscreen.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('JPEG export failed'));
      },
      'image/jpeg',
      0.92
    );
  });
}
