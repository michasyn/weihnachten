import { getTreeHalfWidthAtY, SPECIAL_GIFT, TREE_CENTER_X } from './treeData';

export type FireRescuePhase =
  | 'idle'
  | 'burning'
  | 'extinguishing'
  | 'charred_smoking'
  | 'angel_magic';

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  growRate: number;
  life: number;
  maxLife: number;
  isSteam: boolean;
}

interface WaterDropParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface MagicSparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hue: 'gold' | 'white' | 'ice';
}

export interface TreeFireRescueState {
  active: boolean;
  phase: FireRescuePhase;
  startedAt: number;
  stageRightEdge: number;
  stageLeftEdge: number;
  /** 0 = fresh green tree, 1 = completely charred bare branches */
  charProgress: number;
  /** 0..1 intensity of flames currently burning on the tree */
  fireIntensity: number;
  /**
   * During angel_magic restoration: sweeps from 0 (fully charred) to 1 (fully restored green tree)
   * with a descending golden stardust curtain at `restoreSweepY`.
   */
  restoreProgress: number;
  restoreSweepY: number;
  /** One-shot flags so App.tsx can trigger scene clear & timed audio cues cleanly */
  sceneCleared: boolean;
  sirenAudioFired: boolean;
  waterAudioFired: boolean;
  sizzleAudioFired: boolean;
  angelAudioFired: boolean;
  /** Particle pools */
  embers: EmberParticle[];
  smoke: SmokeParticle[];
  waterDrops: WaterDropParticle[];
  magicSparks: MagicSparkParticle[];
  /** Internal spawn accumulators */
  emberAcc: number;
  smokeAcc: number;
  waterAcc: number;
  sparkAcc: number;
}

// Timeline constants (in seconds from sequence start)
const IGNITE_PEAK_SEC = 1.25;
const CHAR_START_SEC = 1.2;
const CHAR_END_SEC = 3.5;
const SANTA_ENTER_START_SEC = 3.1;
const SANTA_ARRIVE_SEC = 4.65;
const SPRAY_START_SEC = 4.75;
const SPRAY_END_SEC = 8.9;
const SANTA_LEAVE_START_SEC = 9.25;
const SANTA_LEAVE_END_SEC = 10.75;
/** Fire is fully out at 8.9s -> charred tree stands smoking for EXACTLY 10 seconds until 18.9s */
const EXTINGUISHED_SEC = SPRAY_END_SEC;
const CHARRED_HOLD_DURATION_SEC = 10.0;
const ANGEL_START_SEC = EXTINGUISHED_SEC + CHARRED_HOLD_DURATION_SEC; // 18.9s
const ANGEL_ARRIVE_SEC = ANGEL_START_SEC + 1.85; // 20.75s
const RESTORE_START_SEC = ANGEL_START_SEC + 1.95; // 20.85s
const RESTORE_END_SEC = ANGEL_START_SEC + 3.95; // 22.85s
const ANGEL_LEAVE_START_SEC = ANGEL_START_SEC + 4.15; // 23.05s
const SEQUENCE_END_SEC = ANGEL_START_SEC + 5.95; // 24.85s

const FLAME_ANCHORS: ReadonlyArray<{ x: number; y: number; scale: number; phase: number }> = [
  { x: 200, y: 155, scale: 0.66, phase: 0.2 },
  { x: 184, y: 202, scale: 0.78, phase: 1.4 },
  { x: 217, y: 208, scale: 0.8, phase: 2.7 },
  { x: 168, y: 258, scale: 0.92, phase: 0.9 },
  { x: 202, y: 266, scale: 0.98, phase: 3.8 },
  { x: 234, y: 262, scale: 0.9, phase: 5.1 },
  { x: 150, y: 320, scale: 1.04, phase: 2.1 },
  { x: 188, y: 326, scale: 1.12, phase: 4.5 },
  { x: 222, y: 332, scale: 1.08, phase: 1.1 },
  { x: 254, y: 322, scale: 1.02, phase: 3.2 },
  { x: 132, y: 386, scale: 1.14, phase: 0.4 },
  { x: 174, y: 392, scale: 1.2, phase: 2.9 },
  { x: 214, y: 396, scale: 1.18, phase: 5.4 },
  { x: 254, y: 388, scale: 1.12, phase: 1.8 },
  { x: 274, y: 396, scale: 0.98, phase: 4.1 },
  { x: 112, y: 454, scale: 1.18, phase: 3.6 },
  { x: 156, y: 462, scale: 1.26, phase: 0.7 },
  { x: 200, y: 468, scale: 1.3, phase: 2.3 },
  { x: 246, y: 462, scale: 1.24, phase: 4.9 },
  { x: 286, y: 456, scale: 1.12, phase: 1.5 },
  { x: 124, y: 516, scale: 1.16, phase: 5.7 },
  { x: 176, y: 522, scale: 1.22, phase: 2.6 },
  { x: 228, y: 520, scale: 1.2, phase: 0.9 },
  { x: 274, y: 514, scale: 1.12, phase: 3.9 },
];

export interface FireRescueStepEvents {
  shouldClearScene: boolean;
  shouldPlaySiren: boolean;
  shouldPlayWater: boolean;
  shouldPlayCharredSizzle: boolean;
  shouldPlayAngelMagic: boolean;
}

export function createFireRescueState(): TreeFireRescueState {
  return {
    active: false,
    phase: 'idle',
    startedAt: 0,
    stageRightEdge: 440,
    stageLeftEdge: -40,
    charProgress: 0,
    fireIntensity: 0,
    restoreProgress: 0,
    restoreSweepY: 96,
    sceneCleared: false,
    sirenAudioFired: false,
    waterAudioFired: false,
    sizzleAudioFired: false,
    angelAudioFired: false,
    embers: [],
    smoke: [],
    waterDrops: [],
    magicSparks: [],
    emberAcc: 0,
    smokeAcc: 0,
    waterAcc: 0,
    sparkAcc: 0,
  };
}

export function isFireRescueActive(state: TreeFireRescueState): boolean {
  return state.active;
}

/**
 * Returns true while the tree is burning, charred, or still being restored by the angel,
 * and unlocks immediately once the fresh spruce has fully appeared (restoreProgress >= 1).
 */
export function isTreeUnavailableForDecorating(state: TreeFireRescueState): boolean {
  return state.active && state.restoreProgress < 1;
}

export function triggerTreeFireRescue(
  state: TreeFireRescueState,
  now: number,
  stageLeftEdge: number,
  stageRightEdge: number
): boolean {
  if (state.active) return false;
  state.active = true;
  state.phase = 'burning';
  state.startedAt = now;
  state.stageLeftEdge = stageLeftEdge;
  state.stageRightEdge = stageRightEdge;
  state.charProgress = 0;
  state.fireIntensity = 0.08;
  state.restoreProgress = 0;
  state.restoreSweepY = 96;
  state.sceneCleared = false;
  state.sirenAudioFired = false;
  state.waterAudioFired = false;
  state.sizzleAudioFired = false;
  state.angelAudioFired = false;
  state.embers = [];
  state.smoke = [];
  state.waterDrops = [];
  state.magicSparks = [];
  state.emberAcc = 0;
  state.smokeAcc = 0;
  state.waterAcc = 0;
  state.sparkAcc = 0;
  return true;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

function easeInOutQuad(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

/** Computes the exact point on the tree currently being sprayed by Firefighter Santa's hose */
function getSprayTarget(elapsedSec: number): { x: number; y: number } {
  const u = clamp01((elapsedSec - SPRAY_START_SEC) / (SPRAY_END_SEC - SPRAY_START_SEC));
  // Sweeps systematically from lower boughs up to crown and back across the wide branches
  const y = 475 - Math.sin(u * Math.PI * 1.15) * 315 + Math.sin(u * Math.PI * 5.2) * 28;
  const halfW = getTreeHalfWidthAtY(y) * 0.58;
  const x = TREE_CENTER_X + Math.sin(u * Math.PI * 6.5) * halfW;
  return { x, y };
}

/** Computes Firefighter Santa's current stage position & pose */
function getFirefighterSantaPose(
  state: TreeFireRescueState,
  elapsedSec: number
): { visible: boolean; x: number; y: number; facing: -1 | 1; running: boolean; spraying: boolean } {
  if (elapsedSec < SANTA_ENTER_START_SEC || elapsedSec > SANTA_LEAVE_END_SEC) {
    return { visible: false, x: state.stageRightEdge + 90, y: 576, facing: -1, running: false, spraying: false };
  }

  const offX = Math.max(450, state.stageRightEdge + 72);
  const standX = 334;
  const groundY = 576;

  if (elapsedSec < SANTA_ARRIVE_SEC) {
    const u = easeOutCubic((elapsedSec - SANTA_ENTER_START_SEC) / (SANTA_ARRIVE_SEC - SANTA_ENTER_START_SEC));
    return {
      visible: true,
      x: offX + (standX - offX) * u,
      y: groundY,
      facing: -1,
      running: true,
      spraying: false,
    };
  }

  if (elapsedSec <= SANTA_LEAVE_START_SEC) {
    return {
      visible: true,
      x: standX,
      y: groundY,
      facing: -1,
      running: false,
      spraying: elapsedSec >= SPRAY_START_SEC && elapsedSec <= SPRAY_END_SEC,
    };
  }

  const u = easeInOutQuad((elapsedSec - SANTA_LEAVE_START_SEC) / (SANTA_LEAVE_END_SEC - SANTA_LEAVE_START_SEC));
  return {
    visible: true,
    x: standX + (offX - standX) * u,
    y: groundY,
    facing: 1,
    running: true,
    spraying: false,
  };
}

/** Computes Christmas Angel's current stage position, flight tilt, and wand wave angle */
function getAngelPose(
  state: TreeFireRescueState,
  elapsedSec: number
): { visible: boolean; x: number; y: number; wandWave: number; casting: boolean; flipX: boolean } {
  if (elapsedSec < ANGEL_START_SEC || elapsedSec > SEQUENCE_END_SEC) {
    return { visible: false, x: -120, y: 120, wandWave: 0, casting: false, flipX: false };
  }

  const leftOffX = Math.min(-72, state.stageLeftEdge - 72);
  const rightOffX = Math.max(472, state.stageRightEdge + 72);
  const hoverX = 96;
  const hoverY = 258;

  if (elapsedSec < ANGEL_ARRIVE_SEC) {
    const u = easeOutCubic((elapsedSec - ANGEL_START_SEC) / (ANGEL_ARRIVE_SEC - ANGEL_START_SEC));
    const x = leftOffX + (hoverX - leftOffX) * u;
    const y = 112 + (hoverY - 112) * u - Math.sin(u * Math.PI) * 34;
    return { visible: true, x, y, wandWave: 0, casting: false, flipX: false };
  }

  if (elapsedSec < ANGEL_LEAVE_START_SEC) {
    const hoverT = elapsedSec - ANGEL_ARRIVE_SEC;
    const casting = elapsedSec >= RESTORE_START_SEC && elapsedSec <= RESTORE_END_SEC;
    const castU = casting
      ? clamp01((elapsedSec - RESTORE_START_SEC) / (RESTORE_END_SEC - RESTORE_START_SEC))
      : 0;
    const wandWave = casting ? Math.sin(castU * Math.PI * 3.5) * 0.42 : Math.sin(hoverT * 3) * 0.08;
    const bobY = Math.sin(hoverT * 3.6) * 8;
    const driftX = Math.sin(hoverT * 2.1) * 5;
    return {
      visible: true,
      x: hoverX + driftX,
      y: hoverY + bobY,
      wandWave,
      casting,
      flipX: false,
    };
  }

  const u = easeInOutQuad((elapsedSec - ANGEL_LEAVE_START_SEC) / (SEQUENCE_END_SEC - ANGEL_LEAVE_START_SEC));
  const x = hoverX + (rightOffX - hoverX) * u;
  const y = hoverY - u * 185 - Math.sin(u * Math.PI) * 24;
  return { visible: true, x, y, wandWave: 0.15, casting: false, flipX: false };
}

export function stepFireRescue(
  state: TreeFireRescueState,
  now: number,
  dt: number
): FireRescueStepEvents {
  const events: FireRescueStepEvents = {
    shouldClearScene: false,
    shouldPlaySiren: false,
    shouldPlayWater: false,
    shouldPlayCharredSizzle: false,
    shouldPlayAngelMagic: false,
  };

  if (!state.active) return events;

  const elapsedSec = Math.max(0, (now - state.startedAt) / 1000);

  if (elapsedSec >= SEQUENCE_END_SEC) {
    state.active = false;
    state.phase = 'idle';
    state.charProgress = 0;
    state.fireIntensity = 0;
    state.restoreProgress = 0;
    state.embers = [];
    state.smoke = [];
    state.waterDrops = [];
    state.magicSparks = [];
    return events;
  }

  // Determine current phase & one-shot cue triggers
  if (elapsedSec < SPRAY_START_SEC) {
    state.phase = 'burning';
  } else if (elapsedSec < EXTINGUISHED_SEC) {
    state.phase = 'extinguishing';
  } else if (elapsedSec < ANGEL_START_SEC) {
    state.phase = 'charred_smoking';
  } else {
    state.phase = 'angel_magic';
  }

  // Clear ornaments/candles/gifts once tree is engulfed in flames (~2.2s)
  if (!state.sceneCleared && elapsedSec >= 2.15) {
    state.sceneCleared = true;
    events.shouldClearScene = true;
  }
  if (!state.sirenAudioFired && elapsedSec >= SANTA_ENTER_START_SEC - 0.15) {
    state.sirenAudioFired = true;
    events.shouldPlaySiren = true;
  }
  if (!state.waterAudioFired && elapsedSec >= SPRAY_START_SEC) {
    state.waterAudioFired = true;
    events.shouldPlayWater = true;
  }
  if (!state.sizzleAudioFired && elapsedSec >= EXTINGUISHED_SEC + 0.35) {
    state.sizzleAudioFired = true;
    events.shouldPlayCharredSizzle = true;
  }
  if (!state.angelAudioFired && elapsedSec >= ANGEL_START_SEC + 0.25) {
    state.angelAudioFired = true;
    events.shouldPlayAngelMagic = true;
  }

  // Update fire intensity & charring progress
  if (elapsedSec < IGNITE_PEAK_SEC) {
    state.fireIntensity = easeOutCubic(elapsedSec / IGNITE_PEAK_SEC);
  } else if (elapsedSec < SPRAY_START_SEC) {
    state.fireIntensity = 1;
  } else if (elapsedSec < SPRAY_END_SEC) {
    const u = clamp01((elapsedSec - SPRAY_START_SEC) / (SPRAY_END_SEC - SPRAY_START_SEC));
    state.fireIntensity = Math.pow(1 - u, 1.35);
  } else {
    state.fireIntensity = 0;
  }

  if (elapsedSec < CHAR_START_SEC) {
    state.charProgress = 0;
  } else if (elapsedSec < CHAR_END_SEC) {
    state.charProgress = easeInOutQuad((elapsedSec - CHAR_START_SEC) / (CHAR_END_SEC - CHAR_START_SEC));
  } else if (elapsedSec < RESTORE_START_SEC) {
    state.charProgress = 1;
  } else if (elapsedSec < RESTORE_END_SEC) {
    const u = easeInOutQuad((elapsedSec - RESTORE_START_SEC) / (RESTORE_END_SEC - RESTORE_START_SEC));
    state.restoreProgress = u;
    state.restoreSweepY = 98 + u * 526;
    state.charProgress = 1 - u;
  } else {
    state.restoreProgress = 1;
    state.restoreSweepY = 624;
    state.charProgress = 0;
  }

  // --- Spawn embers & dark fire smoke while burning ---
  if (state.fireIntensity > 0.06) {
    state.emberAcc += dt * 42 * state.fireIntensity;
    while (state.emberAcc >= 1) {
      state.emberAcc -= 1;
      const y = 165 + Math.random() * 355;
      const halfW = getTreeHalfWidthAtY(y) * 0.82;
      const x = TREE_CENTER_X + (Math.random() * 2 - 1) * halfW;
      state.embers.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 34,
        vy: -(48 + Math.random() * 75),
        size: 1.4 + Math.random() * 2.4,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.9,
        color: Math.random() < 0.45 ? '#fff1a6' : Math.random() < 0.7 ? '#ff9d2e' : '#ff4d1a',
      });
    }

    state.smokeAcc += dt * 14 * state.fireIntensity;
    while (state.smokeAcc >= 1) {
      state.smokeAcc -= 1;
      const y = 150 + Math.random() * 290;
      const halfW = getTreeHalfWidthAtY(y) * 0.65;
      state.smoke.push({
        x: TREE_CENTER_X + (Math.random() * 2 - 1) * halfW,
        y,
        vx: (Math.random() - 0.5) * 14 - 4,
        vy: -(28 + Math.random() * 26),
        radius: 10 + Math.random() * 12,
        growRate: 14 + Math.random() * 10,
        life: 0,
        maxLife: 1.4 + Math.random() * 0.9,
        isSteam: false,
      });
    }
  }

  // --- Spawn pressurized water splashes & billowing white extinguishing steam during spraying ---
  if (elapsedSec >= SPRAY_START_SEC && elapsedSec <= SPRAY_END_SEC) {
    const target = getSprayTarget(elapsedSec);
    state.waterAcc += dt * 55;
    while (state.waterAcc >= 1) {
      state.waterAcc -= 1;
      const angle = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 72;
      state.waterDrops.push({
        x: target.x + (Math.random() - 0.5) * 14,
        y: target.y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * spd - 14,
        vy: Math.sin(angle) * spd - 24,
        radius: 1.6 + Math.random() * 2.2,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.38,
      });
    }

    state.smokeAcc += dt * 20;
    while (state.smokeAcc >= 1) {
      state.smokeAcc -= 1;
      state.smoke.push({
        x: target.x + (Math.random() - 0.5) * 28,
        y: target.y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 22 - 10,
        vy: -(32 + Math.random() * 34),
        radius: 9 + Math.random() * 11,
        growRate: 18 + Math.random() * 12,
        life: 0,
        maxLife: 1.1 + Math.random() * 0.75,
        isSteam: true,
      });
    }
  }

  // --- Spawn lazy curling hissing smoke wisps during the 10-second charred phase ---
  if (elapsedSec >= EXTINGUISHED_SEC && elapsedSec < RESTORE_END_SEC - 0.4) {
    const smokeRate = elapsedSec < ANGEL_START_SEC ? 9.5 : 4.5 * state.charProgress;
    state.smokeAcc += dt * smokeRate;
    while (state.smokeAcc >= 1) {
      state.smokeAcc -= 1;
      const fromGift = Math.random() < 0.22;
      const y = fromGift ? SPECIAL_GIFT.y - 16 : 170 + Math.random() * 335;
      const x = fromGift
        ? SPECIAL_GIFT.x + (Math.random() - 0.5) * 26
        : TREE_CENTER_X + (Math.random() * 2 - 1) * getTreeHalfWidthAtY(y) * 0.68;
      state.smoke.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 8 + 3,
        vy: -(fromGift ? 14 + Math.random() * 12 : 18 + Math.random() * 18),
        radius: fromGift ? 3.5 + Math.random() * 4.5 : 5.5 + Math.random() * 7.5,
        growRate: fromGift ? 5.5 + Math.random() * 4 : 8 + Math.random() * 7,
        life: 0,
        maxLife: 1.7 + Math.random() * 1.1,
        isSteam: Math.random() < 0.72,
      });
    }
  }

  // --- Spawn golden stardust sparkles trailing the Christmas Angel & cascading down the tree ---
  if (elapsedSec >= ANGEL_START_SEC) {
    const angel = getAngelPose(state, elapsedSec);
    if (angel.visible) {
      const rate = angel.casting ? 48 : 18;
      state.sparkAcc += dt * rate;
      while (state.sparkAcc >= 1) {
        state.sparkAcc -= 1;
        if (angel.casting && Math.random() < 0.68) {
          // Stardust along the descending restoration wave over the tree
          const sweepY = state.restoreSweepY + (Math.random() - 0.5) * 24;
          const halfW = Math.max(22, getTreeHalfWidthAtY(Math.max(130, Math.min(540, sweepY))) * 1.05);
          state.magicSparks.push({
            x: TREE_CENTER_X + (Math.random() * 2 - 1) * halfW,
            y: sweepY,
            vx: (Math.random() - 0.5) * 28,
            vy: -14 + Math.random() * 22,
            size: 2.2 + Math.random() * 3.4,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.65,
            hue: Math.random() < 0.65 ? 'gold' : 'white',
          });
        } else {
          // Stardust drifting from the angel's golden star wand & wings
          const wandTipX = angel.x - 28 + Math.sin(angel.wandWave) * 10;
          const wandTipY = angel.y - 22 - Math.cos(angel.wandWave) * 8;
          state.magicSparks.push({
            x: wandTipX + (Math.random() - 0.5) * 16,
            y: wandTipY + (Math.random() - 0.5) * 16,
            vx: (Math.random() - 0.5) * 32 + (angel.casting ? 28 : 0),
            vy: -10 + Math.random() * 26,
            size: 1.8 + Math.random() * 2.8,
            life: 0,
            maxLife: 0.7 + Math.random() * 0.65,
            hue: Math.random() < 0.55 ? 'gold' : Math.random() < 0.8 ? 'white' : 'ice',
          });
        }
      }
    }
  }

  // Step all particles
  for (let i = state.embers.length - 1; i >= 0; i--) {
    const p = state.embers[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      state.embers.splice(i, 1);
      continue;
    }
    p.x += (p.vx + Math.sin(now * 0.009 + i) * 18) * dt;
    p.y += p.vy * dt;
    p.vy *= 0.99;
  }

  for (let i = state.smoke.length - 1; i >= 0; i--) {
    const p = state.smoke[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      state.smoke.splice(i, 1);
      continue;
    }
    p.x += (p.vx + Math.sin(now * 0.003 + i * 1.7) * 8) * dt;
    p.y += p.vy * dt;
    p.radius += p.growRate * dt;
  }

  for (let i = state.waterDrops.length - 1; i >= 0; i--) {
    const p = state.waterDrops[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      state.waterDrops.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 240 * dt;
  }

  for (let i = state.magicSparks.length - 1; i >= 0; i--) {
    const p = state.magicSparks[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      state.magicSparks.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.97;
  }

  return events;
}

/** Draws intense flickering crimson-orange firelight over the snow & tree behind the tree */
export function drawFireAmbientGlow(
  ctx: CanvasRenderingContext2D,
  state: TreeFireRescueState,
  now: number
): void {
  if (!state.active || state.fireIntensity <= 0.01) return;
  const t = now * 0.001;
  const flicker = 0.86 + 0.14 * Math.sin(t * 21.5) * Math.cos(t * 13.7);
  const alpha = state.fireIntensity * flicker;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Fiery sky & tree aura
  const aura = ctx.createRadialGradient(TREE_CENTER_X, 375, 16, TREE_CENTER_X, 375, 225);
  aura.addColorStop(0, `rgba(255, 148, 38, ${(alpha * 0.56).toFixed(3)})`);
  aura.addColorStop(0.45, `rgba(255, 72, 18, ${(alpha * 0.34).toFixed(3)})`);
  aura.addColorStop(1, 'rgba(220, 30, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(TREE_CENTER_X, 375, 225, 0, Math.PI * 2);
  ctx.fill();

  // Flickering fire reflection on snow meadow
  const snowGlow = ctx.createRadialGradient(TREE_CENTER_X, 568, 12, TREE_CENTER_X, 568, 185);
  snowGlow.addColorStop(0, `rgba(255, 118, 34, ${(alpha * 0.44).toFixed(3)})`);
  snowGlow.addColorStop(0.6, `rgba(235, 58, 14, ${(alpha * 0.18).toFixed(3)})`);
  snowGlow.addColorStop(1, 'rgba(200, 30, 0, 0)');
  ctx.fillStyle = snowGlow;
  ctx.beginPath();
  ctx.ellipse(TREE_CENTER_X, 568, 185, 58, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Draws dancing flames, glowing embers, smoke/steam, water spray, Firefighter Santa, and the Magic Angel */
export function drawFireRescueOverlay(
  ctx: CanvasRenderingContext2D,
  state: TreeFireRescueState,
  now: number
): void {
  if (!state.active) return;
  const elapsedSec = Math.max(0, (now - state.startedAt) / 1000);
  const t = now * 0.001;

  // 1. Smoke & white steam puffs
  for (let i = 0; i < state.smoke.length; i++) {
    const p = state.smoke[i];
    const u = clamp01(p.life / p.maxLife);
    const fade = Math.sin(u * Math.PI);
    ctx.save();
    ctx.globalAlpha = fade * (p.isSteam ? 0.48 : 0.36);
    ctx.fillStyle = p.isSteam ? '#e6f1fc' : '#2c303a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Multi-layered animated flames licking across the tree cone
  if (state.fireIntensity > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < FLAME_ANCHORS.length; i++) {
      const f = FLAME_ANCHORS[i];
      // Flames start around the middle/candles and engulf entire cone quickly
      const spreadDelay = (i % 5) * 0.1;
      const localReveal = clamp01((elapsedSec - spreadDelay) / 0.7);
      const intensity = state.fireIntensity * localReveal;
      if (intensity <= 0.02) continue;

      const wave = Math.sin(t * 14.5 + f.phase * 2.1);
      const sway = Math.cos(t * 9.8 + f.phase * 1.4) * 7 * f.scale;
      const h = (38 + wave * 12) * f.scale * (0.45 + 0.55 * intensity);
      const w = (18 + wave * 3) * f.scale * (0.55 + 0.45 * intensity);

      drawFlameTongue(ctx, f.x, f.y, w, h, sway, intensity);
    }
    ctx.restore();
  }

  // 3. Rising glowing orange-gold embers
  if (state.embers.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < state.embers.length; i++) {
      const p = state.embers[i];
      const alpha = 1 - clamp01(p.life / p.maxLife);
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Firefighter Santa with flashing Blaulicht helmet & pressurized water hose
  const santaPose = getFirefighterSantaPose(state, elapsedSec);
  if (santaPose.visible) {
    const nozzleWorld = { x: santaPose.x - 24, y: santaPose.y - 44 };
    if (santaPose.spraying) {
      const target = getSprayTarget(elapsedSec);
      drawWaterStream(ctx, nozzleWorld.x, nozzleWorld.y, target.x, target.y, t);
    }
    drawFirefighterSanta(ctx, state, santaPose, t);
  }

  // 5. Sparkling water splash droplets
  if (state.waterDrops.length > 0) {
    ctx.save();
    for (let i = 0; i < state.waterDrops.length; i++) {
      const p = state.waterDrops[i];
      const alpha = (1 - clamp01(p.life / p.maxLife)) * 0.85;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#d9f4ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Angel's descending golden restoration light curtain
  if (state.phase === 'angel_magic' && state.restoreProgress > 0.01 && state.restoreProgress < 0.99) {
    const sweepY = state.restoreSweepY;
    const halfW = Math.max(40, getTreeHalfWidthAtY(Math.max(130, Math.min(545, sweepY))) * 1.15);
    const waveAlpha = Math.sin(state.restoreProgress * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const band = ctx.createRadialGradient(
      TREE_CENTER_X,
      sweepY,
      4,
      TREE_CENTER_X,
      sweepY,
      halfW + 30
    );
    band.addColorStop(0, `rgba(255, 249, 205, ${(waveAlpha * 0.85).toFixed(3)})`);
    band.addColorStop(0.55, `rgba(255, 214, 96, ${(waveAlpha * 0.42).toFixed(3)})`);
    band.addColorStop(1, 'rgba(255, 200, 80, 0)');
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.ellipse(TREE_CENTER_X, sweepY, halfW + 24, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7. Golden stardust magic sparkles
  if (state.magicSparks.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < state.magicSparks.length; i++) {
      const p = state.magicSparks[i];
      const u = clamp01(p.life / p.maxLife);
      const alpha = Math.sin(u * Math.PI);
      const r = p.size * (0.55 + alpha * 0.65);
      ctx.globalAlpha = alpha * 0.95;
      ctx.fillStyle = p.hue === 'gold' ? '#ffe072' : p.hue === 'ice' ? '#c9ecff' : '#ffffff';
      drawFourPointStar(ctx, p.x, p.y, r);
    }
    ctx.restore();
  }

  // 8. Flying Christmas Angel waving her golden star wand
  const angelPose = getAngelPose(state, elapsedSec);
  if (angelPose.visible) {
    drawMagicChristmasAngel(ctx, angelPose.x, angelPose.y, angelPose.wandWave, angelPose.casting, t);
  }
}

function drawFlameTongue(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  sway: number,
  alpha: number
): void {
  // Outer crimson-orange flame
  ctx.globalAlpha = alpha * 0.72;
  const outer = ctx.createRadialGradient(x, y - h * 0.2, 2, x + sway * 0.3, y - h * 0.35, h * 0.95);
  outer.addColorStop(0, '#ffae2b');
  outer.addColorStop(0.5, '#ff4f14');
  outer.addColorStop(1, 'rgba(210, 22, 0, 0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 1.05, y - h * 0.55, x + sway, y - h);
  ctx.quadraticCurveTo(x + w * 1.05, y - h * 0.55, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.35, x - w, y);
  ctx.closePath();
  ctx.fill();

  // Inner bright golden-white core
  ctx.globalAlpha = alpha * 0.85;
  ctx.fillStyle = '#fff0a4';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.45, y - 2);
  ctx.quadraticCurveTo(x - w * 0.45, y - h * 0.34, x + sway * 0.55, y - h * 0.62);
  ctx.quadraticCurveTo(x + w * 0.45, y - h * 0.34, x + w * 0.45, y - 2);
  ctx.closePath();
  ctx.fill();
}

function drawWaterStream(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  t: number
): void {
  const cx = (x0 + x1) * 0.5;
  const cy = Math.min(y0, y1) - 34 + Math.sin(t * 18) * 4;

  ctx.save();
  ctx.lineCap = 'round';

  // Soft misty outer spray sheath
  ctx.strokeStyle = 'rgba(148, 225, 255, 0.38)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();

  // Main glossy pressurized jet
  ctx.strokeStyle = 'rgba(204, 244, 255, 0.78)';
  ctx.lineWidth = 7.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();

  // Bright sparkling white foam core dashes racing along the stream
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = t * 280;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);

  // Foamy impact burst directly where the stream hits the branches
  const impactGlow = ctx.createRadialGradient(x1, y1, 2, x1, y1, 24);
  impactGlow.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  impactGlow.addColorStop(0.5, 'rgba(176, 236, 255, 0.45)');
  impactGlow.addColorStop(1, 'rgba(176, 236, 255, 0)');
  ctx.fillStyle = impactGlow;
  ctx.beginPath();
  ctx.arc(x1, y1, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFirefighterSanta(
  ctx: CanvasRenderingContext2D,
  state: TreeFireRescueState,
  pose: { x: number; y: number; facing: -1 | 1; running: boolean; spraying: boolean },
  t: number
): void {
  const { x, y, facing, running, spraying } = pose;
  const runCycle = running ? Math.sin(t * 16) : 0;
  const bounceY = running ? -Math.abs(runCycle) * 5.5 : spraying ? Math.sin(t * 14) * 1.4 : 0;

  // Periodic natural eye blink
  const blinkPhase = (t * 0.45) % 1;
  const isBlinking = blinkPhase > 0.93;

  // Trailing fire hose from offscreen right into Santa's hands
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#252b36';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(state.stageRightEdge + 60, y - 4);
  ctx.bezierCurveTo(x + 64, y + 6, x + 28, y - 6, x + facing * 14, y - 34 + bounceY);
  ctx.stroke();
  ctx.strokeStyle = '#e5c84b';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(state.stageRightEdge + 60, y - 4);
  ctx.bezierCurveTo(x + 64, y + 6, x + 28, y - 6, x + facing * 14, y - 34 + bounceY);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y + bounceY);

  // Snow shadow under firefighter boots
  ctx.fillStyle = 'rgba(10, 20, 42, 0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 6 - bounceY, 32, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flip horizontally according to facing direction (default art faces LEFT toward the tree!)
  ctx.scale(-facing, 1);

  // --- Boots with lively running stride ---
  const leftLegSwing = running ? runCycle * 9 : 0;
  const rightLegSwing = running ? -runCycle * 9 : 0;
  for (const [legX, lift] of [
    [-10 + leftLegSwing, running ? Math.max(0, -runCycle) * 5 : 0],
    [10 + rightLegSwing, running ? Math.max(0, runCycle) * 5 : 0],
  ]) {
    ctx.fillStyle = '#b4191e';
    ctx.fillRect(legX - 6, -16 - lift, 12, 11);
    ctx.fillStyle = '#1b1d24';
    ctx.beginPath();
    ctx.ellipse(legX - 3, -2 - lift, 11.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Yellow reflective firefighter boot stripe
    ctx.fillStyle = '#f2d34c';
    ctx.fillRect(legX - 6.5, -8 - lift, 12, 2.2);
  }

  // --- Red Santa Firefighter Coat ---
  const coatGrad = ctx.createLinearGradient(-22, -52, 22, -10);
  coatGrad.addColorStop(0, '#e32726');
  coatGrad.addColorStop(0.65, '#c1171b');
  coatGrad.addColorStop(1, '#8c1015');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.roundRect(-22, -52, 44, 41, 16);
  ctx.fill();

  // Hi-vis yellow & silver firefighter reflective bands on coat
  ctx.fillStyle = '#f5da55';
  ctx.fillRect(-21, -24, 42, 6.5);
  ctx.fillStyle = '#eef4ff';
  ctx.fillRect(-21, -22, 42, 2.4);

  // Black utility belt & brass buckle
  ctx.fillStyle = '#1d2028';
  ctx.fillRect(-22, -33, 44, 5.5);
  ctx.fillStyle = '#f3ca52';
  ctx.beginPath();
  ctx.roundRect(-9, -34, 9, 7.5, 1.5);
  ctx.fill();

  // --- Head, Fluffy Beard & Determined Cute Face ---
  ctx.save();
  ctx.translate(-2, -64);

  // Warm peach face
  ctx.fillStyle = '#fbd0ae';
  ctx.beginPath();
  ctx.ellipse(0, 0, 17.5, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheek
  ctx.fillStyle = 'rgba(235, 96, 86, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-6, 3.5, 4.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy white Santa beard
  ctx.fillStyle = '#f7faff';
  ctx.beginPath();
  ctx.moveTo(-17, 3);
  ctx.bezierCurveTo(-20, 14, -12, 24, -1, 25);
  ctx.bezierCurveTo(10, 24, 18, 16, 15, 4);
  ctx.quadraticCurveTo(0, 10, -17, 3);
  ctx.closePath();
  ctx.fill();

  // White mustache
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-8, 6.5, 8.5, 3.5, -0.1, 0, Math.PI * 2);
  ctx.ellipse(2, 7, 7.5, 3.2, 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Red button nose
  ctx.fillStyle = '#db2820';
  ctx.beginPath();
  ctx.ellipse(-5.5, 2.8, 4.4, 3.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes (with blinking!)
  ctx.strokeStyle = '#251715';
  ctx.fillStyle = '#251715';
  if (isBlinking) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(-6.5, -3);
    ctx.moveTo(-1.5, -3);
    ctx.lineTo(3, -3);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-9, -3.5, 2.2, 0, Math.PI * 2);
    ctx.arc(0.5, -3.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-9.7, -4.3, 0.8, 0, Math.PI * 2);
    ctx.arc(-0.2, -4.3, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Classic German Firefighter Helmet + Flashing Blue Beacon ("Blaulicht") ---
  const helmetGrad = ctx.createLinearGradient(-20, -24, 20, -4);
  helmetGrad.addColorStop(0, '#ffe85c');
  helmetGrad.addColorStop(0.55, '#e8b922');
  helmetGrad.addColorStop(1, '#b88512');
  ctx.fillStyle = helmetGrad;
  ctx.beginPath();
  ctx.arc(1, -9, 18.5, Math.PI * 0.96, Math.PI * 2.08);
  ctx.lineTo(22, -4);
  ctx.quadraticCurveTo(1, -8, -22, -6);
  ctx.closePath();
  ctx.fill();

  // Dark firefighter neck guard at back of helmet
  ctx.fillStyle = '#1f232c';
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.lineTo(21, -4);
  ctx.lineTo(19, 8);
  ctx.lineTo(12, 6);
  ctx.closePath();
  ctx.fill();

  // Red front helmet crest stripe
  ctx.fillStyle = '#d31e24';
  ctx.beginPath();
  ctx.roundRect(-18, -12, 34, 3.6, 1.8);
  ctx.fill();

  // --- Flashing Blue Beacon Light ("Blaulicht") mounted on top of the helmet ---
  const bluePulse = 0.5 + 0.5 * Math.sin(t * 22);
  // Metal beacon collar
  ctx.fillStyle = '#2c3340';
  ctx.beginPath();
  ctx.roundRect(-5, -30, 11, 4.5, 1.5);
  ctx.fill();

  // Translucent blue dome
  const domeGrad = ctx.createRadialGradient(0.5, -34, 1, 0.5, -33, 8);
  domeGrad.addColorStop(0, bluePulse > 0.5 ? '#ffffff' : '#9be2ff');
  domeGrad.addColorStop(0.45, '#2b9dff');
  domeGrad.addColorStop(1, '#0848b8');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.roundRect(-4.5, -39, 10, 10, [5, 5, 1.5, 1.5]);
  ctx.fill();

  // Electric blue beacon light halo pulsing into the winter night!
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beaconRadius = 26 + bluePulse * 24;
  const beaconGlow = ctx.createRadialGradient(0.5, -34, 2, 0.5, -34, beaconRadius);
  beaconGlow.addColorStop(0, `rgba(170, 232, 255, ${(0.55 + bluePulse * 0.42).toFixed(3)})`);
  beaconGlow.addColorStop(0.4, `rgba(38, 146, 255, ${(0.28 + bluePulse * 0.34).toFixed(3)})`);
  beaconGlow.addColorStop(1, 'rgba(18, 92, 255, 0)');
  ctx.fillStyle = beaconGlow;
  ctx.beginPath();
  ctx.arc(0.5, -34, beaconRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore(); // end head

  // --- Arms, Mittens & Brass Fire Hose Nozzle ---
  ctx.save();
  ctx.translate(-8, -42);
  const aimAngle = spraying ? Math.sin(t * 6.5) * 0.2 : 0.12;
  ctx.rotate(aimAngle);

  // Sleeve & white cuff
  ctx.fillStyle = '#d11d22';
  ctx.beginPath();
  ctx.roundRect(-14, -6, 20, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#f7faff';
  ctx.beginPath();
  ctx.roundRect(-16, -6.5, 5, 13, 2.5);
  ctx.fill();

  // Brass hose nozzle pointing forward toward the tree
  ctx.fillStyle = '#d4a134';
  ctx.beginPath();
  ctx.moveTo(-12, -3.5);
  ctx.lineTo(-27, -5.2);
  ctx.lineTo(-27, 3.8);
  ctx.lineTo(-12, 3.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff0a8';
  ctx.fillRect(-26, -3.4, 12, 1.8);

  // Red firefighter mittens gripping the hose
  ctx.fillStyle = '#df2326';
  ctx.beginPath();
  ctx.ellipse(-16, 1.5, 6.2, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

/**
 * Hand-crafted animated Christmas Angel faithful to the user's uploaded artwork:
 * honey-blonde wavy hair, large feathery sky-blue flapping wings, white gown with
 * golden trim & waist belt, cute bare feet, blinking joyful eyes, and golden star wand.
 */
function drawMagicChristmasAngel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wandWave: number,
  casting: boolean,
  t: number
): void {
  const wingFlap = Math.sin(t * (casting ? 10.5 : 7.5)) * 0.22;
  const blinkPhase = (t * 0.36 + 0.4) % 1;
  const isBlinking = blinkPhase > 0.94;
  const scale = 0.86;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft celestial golden halo glow behind the angel
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const haloR = casting ? 92 : 70;
  const halo = ctx.createRadialGradient(0, -8, 10, 0, -8, haloR);
  halo.addColorStop(0, casting ? 'rgba(255, 246, 196, 0.56)' : 'rgba(255, 242, 190, 0.34)');
  halo.addColorStop(0.55, 'rgba(204, 232, 255, 0.18)');
  halo.addColorStop(1, 'rgba(204, 232, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -8, haloR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- 1. LARGE FEATHERY ICE-BLUE ANGEL WINGS (animated flapping!) ---
  for (const dir of [-1, 1] as const) {
    ctx.save();
    ctx.translate(dir * 12, -6);
    ctx.scale(dir, 1);
    ctx.rotate(-0.18 + wingFlap);

    const wingGrad = ctx.createLinearGradient(0, -34, 64, 18);
    wingGrad.addColorStop(0, '#eef9ff');
    wingGrad.addColorStop(0.55, '#cdeaff');
    wingGrad.addColorStop(1, '#a9d8f7');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = '#5f8bb2';
    ctx.lineWidth = 2.1;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(18, -22, 46, -40, 66, -42);
    ctx.bezierCurveTo(64, -26, 56, -15, 48, -11);
    ctx.bezierCurveTo(59, -8, 56, 3, 44, 6);
    ctx.bezierCurveTo(50, 14, 42, 23, 30, 21);
    ctx.bezierCurveTo(28, 28, 17, 29, 10, 22);
    ctx.quadraticCurveTo(4, 16, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft interior feather curves
    ctx.strokeStyle = 'rgba(95, 139, 178, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.quadraticCurveTo(32, -16, 48, -18);
    ctx.moveTo(16, 5);
    ctx.quadraticCurveTo(30, 0, 42, 4);
    ctx.stroke();
    ctx.restore();
  }

  // --- 2. CUTE BARE FEET HOVERING BELOW ROBE ---
  ctx.fillStyle = '#fbd4b4';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 1.8;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * 11, 56, 7.5, 4.6, dir * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // --- 3. FLOWING WHITE ANGEL GOWN WITH GOLDEN TRIM & WAIST SASH ---
  const gownGrad = ctx.createLinearGradient(0, -10, 0, 54);
  gownGrad.addColorStop(0, '#ffffff');
  gownGrad.addColorStop(0.8, '#fbfdff');
  gownGrad.addColorStop(1, '#e8f0fa');
  ctx.fillStyle = gownGrad;
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 2.1;

  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.quadraticCurveTo(-24, 24, -34, 48);
  ctx.quadraticCurveTo(0, 58, 34, 48);
  ctx.quadraticCurveTo(24, 24, 14, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden wavy bottom hem trim
  ctx.strokeStyle = '#f2c74b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-31, 46.5);
  ctx.quadraticCurveTo(0, 56, 31, 46.5);
  ctx.stroke();

  // Golden waist belt
  ctx.fillStyle = '#f2c74b';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-17, 7);
  ctx.quadraticCurveTo(0, 12, 17, 7);
  ctx.lineTo(18, 12);
  ctx.quadraticCurveTo(0, 17, -18, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden neckline trim
  ctx.strokeStyle = '#f2c74b';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, -12, 10, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // --- 4. LEFT OUTSTRETCHED ARM (joyful open hand) ---
  ctx.save();
  ctx.translate(15, -4);
  ctx.rotate(-0.28 + Math.sin(t * 4.5) * 0.08);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, -6);
  ctx.lineTo(24, -10);
  ctx.lineTo(26, 7);
  ctx.lineTo(-2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Gold sleeve cuff
  ctx.strokeStyle = '#f2c74b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(23, -9);
  ctx.lineTo(25, 6);
  ctx.stroke();
  // Hand
  ctx.fillStyle = '#fbd4b4';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(32, -2, 8, 6.2, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // --- 5. RIGHT ARM HOLDING SPARKLING GOLDEN STAR WAND ---
  ctx.save();
  ctx.translate(-15, -4);
  ctx.rotate(0.24 + wandWave);

  // White sleeve
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, -6);
  ctx.lineTo(-24, -8);
  ctx.lineTo(-26, 8);
  ctx.lineTo(2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold sleeve cuff
  ctx.strokeStyle = '#f2c74b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-23, -7);
  ctx.lineTo(-25, 7);
  ctx.stroke();

  // Wand stick
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, 14);
  ctx.lineTo(-42, -30);
  ctx.stroke();
  ctx.strokeStyle = '#f7d154';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-26, 14);
  ctx.lineTo(-42, -30);
  ctx.stroke();

  // Hand gripping wand
  ctx.fillStyle = '#fbd4b4';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(-30, 0, 7.2, 6.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Big bright golden 5-pointed wand star
  ctx.save();
  ctx.translate(-44, -36);
  ctx.rotate(-0.22 + Math.sin(t * 7) * 0.1);
  if (casting) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    sg.addColorStop(0, 'rgba(255, 250, 200, 0.95)');
    sg.addColorStop(0.5, 'rgba(255, 214, 78, 0.5)');
    sg.addColorStop(1, 'rgba(255, 200, 60, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawFivePointStar(ctx, 0, 0, 15, 7.2, '#ffe15d', '#5a3822');
  ctx.restore();

  ctx.restore(); // end right arm

  // --- 6. BACK GOLDEN WAVY HAIR ---
  ctx.fillStyle = '#e0a952';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-26, -34);
  ctx.bezierCurveTo(-34, -18, -32, -4, -22, -4);
  ctx.quadraticCurveTo(0, 2, 24, -3);
  ctx.bezierCurveTo(34, -4, 36, -22, 27, -38);
  ctx.bezierCurveTo(22, -58, -18, -60, -26, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // --- 7. CUTE SMILING ANGEL HEAD & FACE ---
  ctx.fillStyle = '#fbd4b4';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -28, 21, 18.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front wavy golden bangs framing forehead
  ctx.fillStyle = '#e0a952';
  ctx.strokeStyle = '#5a3822';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, -32);
  ctx.bezierCurveTo(-24, -52, 4, -58, 20, -45);
  ctx.bezierCurveTo(25, -40, 24, -30, 20, -26);
  ctx.bezierCurveTo(14, -36, 4, -42, -5, -36);
  ctx.bezierCurveTo(-12, -32, -16, -38, -22, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(242, 130, 122, 0.5)';
  ctx.beginPath();
  ctx.ellipse(-12, -22, 5.2, 3.1, 0, 0, Math.PI * 2);
  ctx.ellipse(11, -22, 5.2, 3.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Big bright expressive brown eyes (with natural blinking!)
  if (isBlinking) {
    ctx.strokeStyle = '#3d2214';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-8.5, -27, 4.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8.5, -27, 4.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else {
    for (const ex of [-8.5, 8.5]) {
      ctx.fillStyle = '#3d2214';
      ctx.beginPath();
      ctx.ellipse(ex, -27, 4.4, 5.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.4, -29, 1.8, 0, Math.PI * 2);
      ctx.arc(ex + 1.3, -25.6, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Happy open smile
  ctx.fillStyle = '#6c2420';
  ctx.beginPath();
  ctx.arc(0, -21, 5.6, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ee7b78';
  ctx.beginPath();
  ctx.ellipse(0, -17.8, 3.4, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number
): void {
  const ir = r * 0.34;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + ir, y - ir);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + ir, y + ir);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - ir, y + ir);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - ir, y - ir);
  ctx.closePath();
  ctx.fill();
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke: string
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
}
