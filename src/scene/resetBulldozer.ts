import { GarlandStyle, PlacedGift, PlacedOrnament } from '../types';
import { getTreeHalfWidthAtY, TREE_CENTER_X } from './treeData';

export interface FallingOrnament {
  ornament: PlacedOrnament;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  angVel: number;
  releaseAt: number;
  groundY: number;
  landed: boolean;
  bounces: number;
  pushed: boolean;
  scoopOffsetX: number;
  scoopLiftY: number;
}

export interface FallingGarlandPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  angVel: number;
  releaseAt: number;
  groundY: number;
  landed: boolean;
  pushed: boolean;
  scoopOffsetX: number;
  scoopLiftY: number;
  style: GarlandStyle;
  color: string;
  accent: string;
  size: number;
}

export interface PushedGift {
  gift: PlacedGift;
  x: number;
  y: number;
  rotation: number;
  pushed: boolean;
  scoopOffsetX: number;
  scoopLiftY: number;
  wobblePhase: number;
}

export interface ShakeSnowPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  bornAt: number;
  lifeMs: number;
}

export interface ExhaustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  bornAt: number;
  lifeMs: number;
}

export interface BulldozerDriveState {
  active: boolean;
  startAt: number;
  x: number;
  endX: number;
  speed: number;
  groundY: number;
  wheelAngle: number;
  nextExhaustAt: number;
  nextSnowKickAt: number;
}

export interface ResetSequenceState {
  treeShakeStartAt: number;
  treeShakeDurationMs: number;
  nextSnowPuffAt: number;
  snowPuffs: ShakeSnowPuff[];
  fallingOrnaments: FallingOrnament[];
  fallingGarland: FallingGarlandPiece[];
  pushedGifts: PushedGift[];
  exhaustPuffs: ExhaustPuff[];
  bulldozer: BulldozerDriveState | null;
}

export const TREE_SHAKE_DURATION_MS = 4000;
const BULLDOZER_DELAY_MS = 1350;
const BULLDOZER_SCALE = 1.4;
const BULLDOZER_BLADE_LEAD = 68 * BULLDOZER_SCALE;

export function createResetSequenceState(): ResetSequenceState {
  return {
    treeShakeStartAt: 0,
    treeShakeDurationMs: TREE_SHAKE_DURATION_MS,
    nextSnowPuffAt: 0,
    snowPuffs: [],
    fallingOrnaments: [],
    fallingGarland: [],
    pushedGifts: [],
    exhaustPuffs: [],
    bulldozer: null,
  };
}

/** Returns true while the bulldozer clearing sweep is actively running */
export function isBulldozerResetActive(state: ResetSequenceState): boolean {
  return Boolean(state.bulldozer?.active);
}

/** Triggers a pure 4-second tree shake (used when shaking an already empty tree) */
export function triggerTreeShakeOnly(state: ResetSequenceState, now: number): void {
  state.treeShakeStartAt = now;
  state.treeShakeDurationMs = TREE_SHAKE_DURATION_MS;
  state.nextSnowPuffAt = now;
}

/**
 * Computes the current horizontal & rotational tree-shake transform (in virtual stage space)
 * anchored at the base of the spruce trunk. Vigorous at start, decaying smoothly over 4s.
 */
export function getTreeShakeTransform(
  state: ResetSequenceState,
  now: number
): { active: boolean; offsetX: number; rotation: number } {
  if (state.treeShakeStartAt <= 0) {
    return { active: false, offsetX: 0, rotation: 0 };
  }
  const elapsed = now - state.treeShakeStartAt;
  if (elapsed < 0 || elapsed >= state.treeShakeDurationMs) {
    return { active: false, offsetX: 0, rotation: 0 };
  }

  const p = elapsed / state.treeShakeDurationMs; // 0..1
  // Fast crisp attack in the first 120ms, vigorous shake during first half, gentle damped settle to 4s
  const attack = Math.min(1, elapsed / 110);
  const decay = Math.pow(1 - p, 1.55) * Math.exp(-p * 1.15);
  const env = attack * decay;
  const wave =
    Math.sin(elapsed * 0.036) * 0.78 +
    Math.sin(elapsed * 0.059 + 0.8) * 0.22;

  return {
    active: true,
    offsetX: wave * 7.5 * env,
    rotation: wave * 0.044 * env,
  };
}

/**
 * Triggers the full animated reset sequence:
 * 1. Shakes the tree vigorously for 4 seconds with snow puffs tumbling off the branches.
 * 2. Detaches all ornaments (and garland pieces) so they tumble into the snow at the foot of the tree.
 * 3. Summons the Christmas Elf Bulldozer from off-screen right to off-screen left to scoop
 *    every fallen ornament, garland piece, and user-placed gift cleanly out of the scene.
 */
export function triggerBulldozerReset(
  state: ResetSequenceState,
  ornaments: PlacedOrnament[],
  gifts: PlacedGift[],
  garlandStyle: GarlandStyle,
  now: number,
  stageRightEdge = 440,
  stageLeftEdge = -40
): { hasBulldozer: boolean; driveDurationSec: number; delaySec: number } {
  state.treeShakeStartAt = now;
  state.treeShakeDurationMs = TREE_SHAKE_DURATION_MS;
  state.nextSnowPuffAt = now;

  // Snapshot all ornaments into physics-driven falling pieces with organic staggered release
  state.fallingOrnaments = ornaments.map((orn, idx) => {
    const heightRatio = Math.max(0, Math.min(1, (orn.y - 120) / 440));
    // Upper ornaments release slightly later or staggered organically across 60..760ms
    const delay = 55 + ((idx * 137) % 580) + (1 - heightRatio) * 140;
    const spreadDir = orn.x < TREE_CENTER_X ? -1 : 1;
    const vx = spreadDir * (14 + Math.random() * 34) + (Math.random() - 0.5) * 28;
    const groundY = 584 + Math.random() * 28;

    return {
      ornament: { ...orn, placedAt: 0 },
      x: orn.x,
      y: orn.y,
      vx,
      vy: -(24 + Math.random() * 36),
      rotation: orn.tilt || 0,
      angVel: (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 4.2),
      releaseAt: now + delay,
      groundY,
      landed: false,
      bounces: 0,
      pushed: false,
      scoopOffsetX: -(6 + Math.random() * 29),
      scoopLiftY: -(3 + Math.random() * 29),
    };
  });

  // Snapshot active garland into festive tumbling beads / ribbon curls
  state.fallingGarland = [];
  if (garlandStyle > 0) {
    const pieceCount = 18;
    const tiers = [225, 295, 368, 438, 502];
    for (let i = 0; i < pieceCount; i++) {
      const tierY = tiers[i % tiers.length] + (Math.random() - 0.5) * 18;
      const hw = Math.max(24, getTreeHalfWidthAtY(tierY) * 0.84);
      const frac = ((i + 0.5) / pieceCount) * 2 - 1;
      const gx = TREE_CENTER_X + frac * hw * (0.75 + Math.random() * 0.25);

      let color = '#e9c35f';
      let accent = '#fff1b8';
      if (garlandStyle === 1) {
        color = '#e6be58';
        accent = '#fff3c8';
      } else if (garlandStyle === 2) {
        color = i % 2 === 0 ? '#e8b638' : '#f7d872';
        accent = '#fff6ce';
      } else if (garlandStyle === 4) {
        color = i % 2 === 0 ? '#d01224' : '#f42b3f';
        accent = '#ffbcc4';
      } else {
        color = '#ffe89c';
        accent = '#fff9de';
      }

      state.fallingGarland.push({
        x: gx,
        y: tierY,
        vx: (Math.random() - 0.5) * 48,
        vy: -(16 + Math.random() * 28),
        rotation: Math.random() * Math.PI * 2,
        angVel: (Math.random() - 0.5) * 7,
        releaseAt: now + 70 + i * 32 + Math.random() * 90,
        groundY: 586 + Math.random() * 26,
        landed: false,
        pushed: false,
        scoopOffsetX: -(4 + Math.random() * 32),
        scoopLiftY: -(2 + Math.random() * 25),
        style: garlandStyle,
        color,
        accent,
        size:
          garlandStyle === 2 || garlandStyle === 4
            ? 7.5 + Math.random() * 3.5
            : 4 + Math.random() * 2.5,
      });
    }
  }

  // Snapshot all user-placed gifts (the special heirloom greeting gift stays untouched!)
  state.pushedGifts = gifts.map((gift, idx) => ({
    gift: { ...gift, placedAt: 0 },
    x: gift.x,
    y: gift.y,
    rotation: 0,
    pushed: false,
    scoopOffsetX: -(7 + ((idx * 13) % 25)),
    scoopLiftY: -(3 + ((idx * 9) % 22)),
    wobblePhase: idx * 1.4 + Math.random() * 2,
  }));

  const hasItemsToClear =
    state.fallingOrnaments.length > 0 ||
    state.fallingGarland.length > 0 ||
    state.pushedGifts.length > 0;

  if (!hasItemsToClear) {
    state.bulldozer = null;
    return { hasBulldozer: false, driveDurationSec: 0, delaySec: 0 };
  }

  // Always enter cleanly from outside the right screen border and exit cleanly past the left border
  const startX = Math.max(460, stageRightEdge) + 140;
  const endX = Math.min(-60, stageLeftEdge) - 135;
  const speed = 220; // steady, charming cartoon bulldozer speed in virtual stage units/sec
  const travelDistance = Math.max(260, startX - endX);
  const driveDurationSec = travelDistance / speed;

  state.bulldozer = {
    active: true,
    startAt: now + BULLDOZER_DELAY_MS,
    x: startX,
    endX,
    speed,
    groundY: 608,
    wheelAngle: 0,
    nextExhaustAt: now + BULLDOZER_DELAY_MS,
    nextSnowKickAt: now + BULLDOZER_DELAY_MS,
  };

  return {
    hasBulldozer: true,
    driveDurationSec,
    delaySec: BULLDOZER_DELAY_MS / 1000,
  };
}

export function stepResetSequence(
  state: ResetSequenceState,
  now: number,
  dt: number
): void {
  const shake = getTreeShakeTransform(state, now);

  // 1. Spawn snow puffs shaking loose from the spruce branches during the 4s tree shake
  if (shake.active && now >= state.nextSnowPuffAt) {
    const elapsed = now - state.treeShakeStartAt;
    const p = elapsed / state.treeShakeDurationMs;
    if (p < 0.78) {
      const count = p < 0.35 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const py = 150 + Math.random() * 380;
        const hw = Math.max(16, getTreeHalfWidthAtY(py) * 0.92);
        const px = TREE_CENTER_X + (Math.random() * 2 - 1) * hw;
        state.snowPuffs.push({
          x: px,
          y: py,
          vx: shake.offsetX * 5.2 + (Math.random() - 0.5) * 28,
          vy: 14 + Math.random() * 34,
          radius: 2.4 + Math.random() * 4.4,
          bornAt: now,
          lifeMs: 800 + Math.random() * 650,
        });
      }
      state.nextSnowPuffAt = now + (p < 0.35 ? 85 : 175);
    }
  } else if (!shake.active && state.treeShakeStartAt > 0) {
    state.treeShakeStartAt = 0;
  }

  // Advance snow puffs
  for (let i = state.snowPuffs.length - 1; i >= 0; i--) {
    const sp = state.snowPuffs[i];
    if (now - sp.bornAt >= sp.lifeMs) {
      state.snowPuffs.splice(i, 1);
      continue;
    }
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vx *= 0.97;
    sp.vy += 42 * dt;
  }

  // Advance exhaust clouds
  for (let i = state.exhaustPuffs.length - 1; i >= 0; i--) {
    const ep = state.exhaustPuffs[i];
    if (now - ep.bornAt >= ep.lifeMs) {
      state.exhaustPuffs.splice(i, 1);
      continue;
    }
    ep.x += ep.vx * dt;
    ep.y += ep.vy * dt;
    ep.vx += 12 * dt;
    ep.radius += 11 * dt;
  }

  // 2. Step the Elf Bulldozer driving from right to left
  const b = state.bulldozer;
  const bulldozerMoving = Boolean(b && b.active && now >= b.startAt);
  let bladeEdgeX = Infinity;

  if (b && b.active && now >= b.startAt) {
    const dx = b.speed * dt;
    b.x -= dx;
    b.wheelAngle -= dx / (22 * BULLDOZER_SCALE);
    bladeEdgeX = b.x - BULLDOZER_BLADE_LEAD;

    // Cartoon exhaust clouds puffing from the scaled chimney stack
    if (now >= b.nextExhaustAt) {
      state.exhaustPuffs.push({
        x: b.x - 15 * BULLDOZER_SCALE + (Math.random() - 0.5) * 4,
        y: b.groundY - 79 * BULLDOZER_SCALE,
        vx: 16 + Math.random() * 14,
        vy: -(24 + Math.random() * 14),
        radius: 6.0 + Math.random() * 3.2,
        bornAt: now,
        lifeMs: 920 + Math.random() * 340,
      });
      b.nextExhaustAt = now + 150 + Math.random() * 75;
    }

    // Playful snow spray kicking up under the front scoop blade
    if (now >= b.nextSnowKickAt) {
      state.snowPuffs.push({
        x: bladeEdgeX - 6 + Math.random() * 12,
        y: b.groundY - 3 + Math.random() * 6,
        vx: -(32 + Math.random() * 40),
        vy: -(26 + Math.random() * 32),
        radius: 3.0 + Math.random() * 3.4,
        bornAt: now,
        lifeMs: 460 + Math.random() * 240,
      });
      b.nextSnowKickAt = now + 60;
    }
  }

  // 3. Step falling ornaments & scoop them into the bulldozer blade
  const gravity = 590;
  for (const item of state.fallingOrnaments) {
    if (item.pushed && b) {
      const targetX = bladeEdgeX + item.scoopOffsetX;
      const targetY = b.groundY - 6 + item.scoopLiftY + Math.sin(now * 0.018 + item.scoopOffsetX) * 2.2;
      item.x += (targetX - item.x) * Math.min(1, dt * 18);
      item.y += (targetY - item.y) * Math.min(1, dt * 14);
      item.rotation -= 6.5 * dt;
      continue;
    }

    if (now < item.releaseAt) {
      // Still clinging briefly to the shaking tree before popping loose
      continue;
    }

    if (!item.landed) {
      item.vy += gravity * dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.rotation += item.angVel * dt;

      if (item.y >= item.groundY) {
        item.y = item.groundY;
        if (item.bounces === 0 && Math.abs(item.vy) > 120) {
          item.vy = -item.vy * 0.28;
          item.vx *= 0.55;
          item.angVel *= 0.55;
          item.bounces = 1;
        } else {
          item.vy = 0;
          item.vx = 0;
          item.angVel = 0;
          item.landed = true;
        }
      }
    }

    if (bulldozerMoving && bladeEdgeX <= item.x + 12) {
      item.pushed = true;
      item.landed = true;
    }
  }

  // 4. Step falling garland pieces & scoop them into the bulldozer blade
  for (const gp of state.fallingGarland) {
    if (gp.pushed && b) {
      const targetX = bladeEdgeX + gp.scoopOffsetX;
      const targetY = b.groundY - 4 + gp.scoopLiftY + Math.cos(now * 0.02 + gp.scoopOffsetX) * 2;
      gp.x += (targetX - gp.x) * Math.min(1, dt * 18);
      gp.y += (targetY - gp.y) * Math.min(1, dt * 14);
      gp.rotation -= 7.5 * dt;
      continue;
    }

    if (now < gp.releaseAt) continue;

    if (!gp.landed) {
      gp.vy += gravity * 0.85 * dt;
      gp.x += gp.vx * dt;
      gp.y += gp.vy * dt;
      gp.rotation += gp.angVel * dt;

      if (gp.y >= gp.groundY) {
        gp.y = gp.groundY;
        gp.vy = 0;
        gp.vx = 0;
        gp.landed = true;
      }
    }

    if (bulldozerMoving && bladeEdgeX <= gp.x + 12) {
      gp.pushed = true;
      gp.landed = true;
    }
  }

  // 5. Step user-placed gifts & scoop them smoothly with the bulldozer blade
  for (const pg of state.pushedGifts) {
    if (pg.pushed && b) {
      const targetX = bladeEdgeX + pg.scoopOffsetX;
      const targetY =
        b.groundY -
        pg.gift.height * 0.36 +
        pg.scoopLiftY +
        Math.sin(now * 0.016 + pg.wobblePhase) * 2.4;
      pg.x += (targetX - pg.x) * Math.min(1, dt * 16);
      pg.y += (targetY - pg.y) * Math.min(1, dt * 12);
      pg.rotation = Math.sin(now * 0.015 + pg.wobblePhase) * 0.24 - 0.14;
      continue;
    }

    if (bulldozerMoving && bladeEdgeX <= pg.x + pg.gift.width * 0.42) {
      pg.pushed = true;
    }
  }

  // 6. Complete & clean up once the bulldozer has driven fully off the left edge
  if (b && b.active && b.x <= b.endX) {
    b.active = false;
    state.bulldozer = null;
    state.fallingOrnaments = [];
    state.fallingGarland = [];
    state.pushedGifts = [];
  }
}

/** Draws snow puffs shaken off the spruce branches or kicked up by the bulldozer blade */
export function drawShakeSnowPuffs(
  ctx: CanvasRenderingContext2D,
  state: ResetSequenceState,
  now: number
): void {
  if (state.snowPuffs.length === 0) return;

  ctx.save();
  for (const sp of state.snowPuffs) {
    const p = Math.max(0, Math.min(1, (now - sp.bornAt) / sp.lifeMs));
    const alpha = Math.sin(p * Math.PI) * 0.78;
    if (alpha < 0.02) continue;

    ctx.fillStyle = `rgba(232, 244, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.radius * (0.75 + p * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draws fallen garland beads & ribbon curls tumbling and getting pushed by the bulldozer */
export function drawFallingGarlandPieces(
  ctx: CanvasRenderingContext2D,
  state: ResetSequenceState,
  now: number
): void {
  if (state.fallingGarland.length === 0) return;

  ctx.save();
  for (const gp of state.fallingGarland) {
    if (now < gp.releaseAt) continue;

    ctx.save();
    ctx.translate(gp.x, gp.y);
    ctx.rotate(gp.rotation);

    if (gp.style === 2 || gp.style === 4) {
      // Fluffy golden or crimson foil tinsel tuft
      ctx.strokeStyle = gp.style === 4 ? '#7a0814' : '#a87216';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-gp.size * 0.72, 0);
      ctx.lineTo(gp.size * 0.72, 0);
      ctx.stroke();

      ctx.strokeStyle = gp.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let b = -3; b <= 3; b++) {
        const bx = (b / 3) * gp.size * 0.62;
        const spread = gp.size * 0.56;
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx - 1.8, -spread);
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 1.8, spread);
      }
      ctx.stroke();

      ctx.strokeStyle = gp.accent;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let b = -2; b <= 2; b++) {
        const bx = (b / 2) * gp.size * 0.45;
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 1.4, -gp.size * 0.45);
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx - 1.4, gp.size * 0.45);
      }
      ctx.stroke();
    } else {
      // Shimmering gold pearl / fairy-light bead
      ctx.fillStyle = gp.color;
      ctx.beginPath();
      ctx.arc(0, 0, gp.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = gp.accent;
      ctx.beginPath();
      ctx.arc(-gp.size * 0.3, -gp.size * 0.3, gp.size * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Draws the cartoon exhaust puffs floating from the bulldozer chimney */
export function drawBulldozerExhaust(
  ctx: CanvasRenderingContext2D,
  state: ResetSequenceState,
  now: number
): void {
  if (state.exhaustPuffs.length === 0) return;

  ctx.save();
  for (const ep of state.exhaustPuffs) {
    const p = Math.max(0, Math.min(1, (now - ep.bornAt) / ep.lifeMs));
    const alpha = Math.pow(1 - p, 1.35) * 0.72;
    if (alpha < 0.02) continue;

    // Cute fluffy cloud cluster matching the reference illustration
    ctx.fillStyle = `rgba(218, 232, 240, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, ep.radius, 0, Math.PI * 2);
    ctx.arc(ep.x - ep.radius * 0.58, ep.y + ep.radius * 0.14, ep.radius * 0.72, 0, Math.PI * 2);
    ctx.arc(ep.x + ep.radius * 0.56, ep.y + ep.radius * 0.16, ep.radius * 0.66, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTractorWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  rimR: number,
  angle: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Thick black rubber tire
  ctx.fillStyle = '#12151a';
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle tire tread rim highlight so rolling rotation reads clearly
  ctx.save();
  ctx.rotate(angle);
  ctx.strokeStyle = '#29303b';
  ctx.lineWidth = 2.2;
  const lugs = outerR > 22 ? 12 : 8;
  for (let i = 0; i < lugs; i++) {
    const a = (i * Math.PI * 2) / lugs;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (outerR - 3.6), Math.sin(a) * (outerR - 3.6));
    ctx.lineTo(Math.cos(a) * (outerR - 0.5), Math.sin(a) * (outerR - 0.5));
    ctx.stroke();
  }

  // Silver-gray steel rim
  const rimGrad = ctx.createRadialGradient(-rimR * 0.25, -rimR * 0.25, 1, 0, 0, rimR);
  rimGrad.addColorStop(0, '#eef3f7');
  rimGrad.addColorStop(0.7, '#c7cfd6');
  rimGrad.addColorStop(1, '#9ba5ae');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fill();

  // Dark inner hub cap
  ctx.fillStyle = '#6f7882';
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Rotating lug bolts
  ctx.fillStyle = '#4e5660';
  const bolts = 6;
  for (let i = 0; i < bolts; i++) {
    const a = (i * Math.PI * 2) / bolts;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rimR * 0.64, Math.sin(a) * rimR * 0.64, outerR > 22 ? 1.85 : 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Draws the hand-crafted Christmas Elf driving the orange-yellow bulldozer from right to left,
 * faithful to the user's reference illustration:
 * - Warm headlight cone illuminating the snow ahead
 * - Hollow curved front scoop blade pushing ornaments & gifts
 * - Spinning front & big rear wheels, vertical exhaust stack, red taillight
 * - Smiling Christmas elf in green tunic, red Santa hat with bouncing pom-pom,
 *   red mittens on steering wheel, and curled red elf boots
 */
export function drawElfBulldozer(
  ctx: CanvasRenderingContext2D,
  state: ResetSequenceState,
  now: number
): void {
  const b = state.bulldozer;
  if (!b || !b.active || now < b.startAt) return;

  const t = now * 0.001;
  const chugBounce = Math.sin(t * 24) * 1.35;
  const chugPitch = Math.sin(t * 24 + 0.6) * 0.012;
  const elfBob = Math.sin(t * 24 - 0.7) * 1.4;
  const hatWag = Math.sin(t * 14) * 0.08;

  ctx.save();
  ctx.translate(b.x, b.groundY);
  ctx.scale(BULLDOZER_SCALE, BULLDOZER_SCALE);

  // 1. Soft ground shadow on snow beneath wheels & scoop
  ctx.fillStyle = 'rgba(10, 20, 40, 0.38)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 74, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Warm golden headlight beam cutting through the winter night ahead (facing left)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beamGrad = ctx.createRadialGradient(-38, -42, 4, -108, -22, 95);
  beamGrad.addColorStop(0, 'rgba(255, 244, 185, 0.42)');
  beamGrad.addColorStop(0.45, 'rgba(255, 224, 128, 0.18)');
  beamGrad.addColorStop(1, 'rgba(255, 210, 96, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(-36, -44);
  ctx.lineTo(-142, -62);
  ctx.lineTo(-146, 6);
  ctx.lineTo(-36, -34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Apply gentle engine chug suspension bounce to chassis & elf
  ctx.save();
  ctx.translate(0, chugBounce);
  ctx.rotate(chugPitch);

  // 3. Hydraulic push arms connecting chassis to the curved front scoop blade
  ctx.strokeStyle = '#1b1d22';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, -16);
  ctx.lineTo(-56, -14);
  ctx.moveTo(-30, -24);
  ctx.lineTo(-54, -22);
  ctx.stroke();

  // 4. Curved empty front bulldozer blade / scoop (dark slate metal with top lip)
  const bladeGrad = ctx.createLinearGradient(-72, -40, -48, -2);
  bladeGrad.addColorStop(0, '#6a6569');
  bladeGrad.addColorStop(0.55, '#4b474c');
  bladeGrad.addColorStop(1, '#312e32');
  ctx.fillStyle = bladeGrad;
  ctx.strokeStyle = '#252326';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-53, -43);
  ctx.quadraticCurveTo(-50, -16, -71, -2);
  ctx.lineTo(-76, -3);
  ctx.quadraticCurveTo(-57, -18, -57, -43);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Metallic glint along blade curve
  ctx.strokeStyle = 'rgba(235, 232, 238, 0.35)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-54.5, -40);
  ctx.quadraticCurveTo(-53, -18, -70, -5);
  ctx.stroke();

  // 5. Lower dark chassis bar & brake/gas pedals
  ctx.fillStyle = '#3a3e44';
  ctx.fillRect(-20, -10, 48, 5);

  ctx.strokeStyle = '#1a1c20';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, -10);
  ctx.lineTo(1, -24);
  ctx.moveTo(8, -10);
  ctx.lineTo(6, -22);
  ctx.stroke();

  // 6. Vertical orange-brown exhaust stack behind the nose
  const pipeGrad = ctx.createLinearGradient(-17, -74, -9, -74);
  pipeGrad.addColorStop(0, '#a65304');
  pipeGrad.addColorStop(0.5, '#d97a0e');
  pipeGrad.addColorStop(1, '#8c4402');
  ctx.fillStyle = pipeGrad;
  ctx.beginPath();
  ctx.roundRect(-16, -68, 7.5, 26, 3);
  ctx.fill();
  // Top bent tip of exhaust pipe
  ctx.strokeStyle = '#c46a08';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12.2, -67);
  ctx.lineTo(-12.2, -76);
  ctx.lineTo(-15.5, -79);
  ctx.stroke();

  // 7. Smiling Christmas Elf seated in the tractor cab (drawn before outer side fender)
  ctx.save();
  ctx.translate(18, -32 + elfBob);

  // Elf seat cushion
  ctx.fillStyle = '#5a2d0c';
  ctx.beginPath();
  ctx.roundRect(-2, 13, 18, 6, 3);
  ctx.fill();

  // Elf green legs bent forward toward pedals
  ctx.strokeStyle = '#1f7a24';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 12);
  ctx.lineTo(-3, 7);
  ctx.lineTo(-10, 17);
  ctx.stroke();

  // Curled red elf boot pressing pedal
  ctx.fillStyle = '#b81624';
  ctx.beginPath();
  ctx.moveTo(-7, 14);
  ctx.lineTo(-15, 22);
  ctx.quadraticCurveTo(-21, 21, -20, 15.5);
  ctx.quadraticCurveTo(-18, 18.5, -14.5, 16.5);
  ctx.lineTo(-11, 11.5);
  ctx.closePath();
  ctx.fill();
  // Little gold bell on elf knee
  ctx.fillStyle = '#f5cf52';
  ctx.beginPath();
  ctx.arc(-2, 11, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Elf green tunic torso
  const tunicGrad = ctx.createLinearGradient(0, -14, 16, 14);
  tunicGrad.addColorStop(0, '#27912c');
  tunicGrad.addColorStop(1, '#18631c');
  ctx.fillStyle = tunicGrad;
  ctx.beginPath();
  ctx.roundRect(1, -13, 18, 26, 7);
  ctx.fill();

  // Brown belt & gleaming gold buckle
  ctx.fillStyle = '#4e280d';
  ctx.fillRect(1, 2, 18, 5);
  ctx.strokeStyle = '#f8d24c';
  ctx.lineWidth = 1.9;
  ctx.strokeRect(4, 2.3, 6.2, 4.4);

  // Jagged red elf collar with tiny gold bells
  ctx.fillStyle = '#c81c2c';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(5, -7);
  ctx.lineTo(10, -11);
  ctx.lineTo(15, -6.5);
  ctx.lineTo(19, -12);
  ctx.lineTo(17, -16);
  ctx.lineTo(2, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f8d24c';
  ctx.beginPath();
  ctx.arc(5, -7, 1.4, 0, Math.PI * 2);
  ctx.arc(15, -6.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Elf outstretched arm + red mitten holding the steering wheel
  ctx.strokeStyle = '#238528';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -7);
  ctx.lineTo(-8, -5);
  ctx.stroke();

  ctx.fillStyle = '#c81c2c';
  ctx.beginPath();
  ctx.ellipse(-11.5, -5.5, 5.2, 3.8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // Gold mitten cuff
  ctx.strokeStyle = '#f4cb4e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-7, -8.5);
  ctx.lineTo(-6.5, -2.5);
  ctx.stroke();

  // --- Elf Head (smiling cheerfully, facing left) ---
  ctx.save();
  ctx.translate(8, -28);

  // Cute brown hair tufts behind neck
  ctx.fillStyle = '#753f1b';
  ctx.beginPath();
  ctx.arc(10, -1, 7, 0, Math.PI * 2);
  ctx.arc(12, 4, 5, 0, Math.PI * 2);
  ctx.fill();

  // Warm peach face
  const faceGrad = ctx.createRadialGradient(-4, -3, 2, 0, 0, 15);
  faceGrad.addColorStop(0, '#ffe3cf');
  faceGrad.addColorStop(0.75, '#f6c5a7');
  faceGrad.addColorStop(1, '#e6ab89');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
  ctx.fill();

  // Cute button nose facing left
  ctx.fillStyle = '#f3b996';
  ctx.beginPath();
  ctx.ellipse(-13, 0.5, 2.8, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Pointed elf ear on right side of face
  ctx.fillStyle = '#f4bfa0';
  ctx.strokeStyle = '#d49573';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(9, -1);
  ctx.quadraticCurveTo(18, -6.5, 22, -6);
  ctx.quadraticCurveTo(16, 2.5, 9.5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rosy cheek
  ctx.fillStyle = 'rgba(235, 114, 114, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-5.5, 3.8, 3.6, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright expressive green eye with natural cheerful blinking during the drive
  const driveElapsedSec = Math.max(0, (now - b.startAt) / 1000);
  const blinkCycle = (driveElapsedSec + 0.65) % 1.35;
  const blinkDur = 0.19;
  const blinkProgress = blinkCycle < blinkDur ? blinkCycle / blinkDur : -1;
  const eyeOpen =
    blinkProgress >= 0 ? Math.max(0, 1 - Math.sin(blinkProgress * Math.PI) * 1.15) : 1;

  if (eyeOpen > 0.14) {
    ctx.save();
    ctx.translate(-6.5, -3.5);
    ctx.scale(1, eyeOpen);
    ctx.translate(6.5, 3.5);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-6.5, -3.5, 3.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#248238';
    ctx.beginPath();
    ctx.ellipse(-7.4, -3.5, 2.0, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#121a14';
    ctx.beginPath();
    ctx.arc(-7.7, -3.6, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6.8, -4.8, 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper lash line
    ctx.strokeStyle = '#4e2711';
    ctx.lineWidth = 0.85;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-6.5, -3.5, 3.3, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    ctx.restore();
  } else {
    // Cheerful curved closed-eye blink arc
    ctx.strokeStyle = '#4e2711';
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9.7, -3.1);
    ctx.quadraticCurveTo(-6.6, -5.2, -3.4, -3.0);
    ctx.stroke();
  }

  // Friendly brown eyebrow (dips gently during each blink)
  const browDip = (1 - eyeOpen) * 1.1;
  ctx.strokeStyle = '#6b3818';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -8.5 + browDip);
  ctx.quadraticCurveTo(-6.5, -10.5 + browDip, -3.5, -8.6 + browDip);
  ctx.stroke();

  // Big joyful smile
  ctx.fillStyle = '#9e2632';
  ctx.beginPath();
  ctx.moveTo(-10.5, 4.8);
  ctx.quadraticCurveTo(-6, 10.6, -2.2, 5.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-9.6, 5.1);
  ctx.quadraticCurveTo(-6.2, 6.6, -3.0, 5.3);
  ctx.closePath();
  ctx.fill();

  // Front hair bangs peeking under Santa hat
  ctx.fillStyle = '#7e441d';
  ctx.beginPath();
  ctx.moveTo(-12, -9.5);
  ctx.quadraticCurveTo(-6, -15, 2, -12.5);
  ctx.quadraticCurveTo(-3, -10, -9, -7.5);
  ctx.closePath();
  ctx.fill();

  // Iconic Red Santa Hat with bouncing fluffy tail & white pom-pom
  ctx.save();
  ctx.rotate(hatWag);
  const hatGrad = ctx.createLinearGradient(-12, -26, 36, -6);
  hatGrad.addColorStop(0, '#e31e2d');
  hatGrad.addColorStop(0.65, '#c41422');
  hatGrad.addColorStop(1, '#960d18');
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  ctx.moveTo(-11, -11);
  ctx.bezierCurveTo(-4, -30, 18, -32, 30, -18);
  ctx.quadraticCurveTo(36, -12, 43, -12);
  ctx.quadraticCurveTo(33, -3, 18, -8);
  ctx.closePath();
  ctx.fill();

  // White fluffy hat pom-pom at tip
  ctx.fillStyle = '#f2f5f9';
  ctx.beginPath();
  ctx.arc(44, -12, 4.4, 0, Math.PI * 2);
  ctx.fill();

  // White fluffy hat brim across forehead
  ctx.fillStyle = '#f4f7fb';
  ctx.strokeStyle = '#d3dce6';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-12, -9.5);
  ctx.quadraticCurveTo(2, -18.5, 16, -6.5);
  ctx.quadraticCurveTo(18, -3.5, 14, -2.5);
  ctx.quadraticCurveTo(1, -12, -11.5, -5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end Elf Head
  ctx.restore(); // end Elf

  // 8. Steering column & wheel (right in front of elf's mittens)
  ctx.strokeStyle = '#1b1e24';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1, -24);
  ctx.lineTo(7, -37);
  ctx.stroke();
  ctx.strokeStyle = '#14171c';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(2, -41);
  ctx.lineTo(12, -33);
  ctx.stroke();

  // 9. Tractor / Bulldozer Orange-Yellow Body & Hood
  const bodyGrad = ctx.createLinearGradient(-34, -46, 52, -8);
  bodyGrad.addColorStop(0, '#ffa81a');
  bodyGrad.addColorStop(0.52, '#eb8c0d');
  bodyGrad.addColorStop(1, '#c96d04');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#9a4f02';
  ctx.lineWidth = 1.2;

  // Front hood & side cab silhouette
  ctx.beginPath();
  ctx.moveTo(-36, -15);
  ctx.lineTo(-27, -45);
  ctx.lineTo(2, -45);
  ctx.lineTo(4, -20);
  ctx.lineTo(24, -20);
  ctx.quadraticCurveTo(26, -42, 46, -43);
  ctx.lineTo(54, -43);
  ctx.quadraticCurveTo(66, -34, 68, -14);
  ctx.lineTo(-36, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright top highlight along hood & rear fender
  ctx.strokeStyle = 'rgba(255, 232, 165, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-26, -43.5);
  ctx.lineTo(1, -43.5);
  ctx.moveTo(30, -41.5);
  ctx.lineTo(53, -41.5);
  ctx.stroke();

  // Engine hood ventilation grille slats
  ctx.strokeStyle = '#9b5005';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 4; i++) {
    const gy = -39 + i * 3.8;
    ctx.beginPath();
    ctx.moveTo(-10, gy);
    ctx.lineTo(-1, gy);
    ctx.stroke();
  }

  // Headlight housing + warm glowing lens on front nose
  ctx.fillStyle = '#d97a08';
  ctx.beginPath();
  ctx.ellipse(-30.5, -40, 5.2, 5.5, 0, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.fill();
  ctx.fillStyle = '#fff6c4';
  ctx.beginPath();
  ctx.ellipse(-33.5, -40, 2.4, 5.0, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crimson taillight on the rear fender
  ctx.fillStyle = '#d62424';
  ctx.beginPath();
  ctx.roundRect(60, -39, 5.2, 11, 1.5);
  ctx.fill();

  // Rear curved mudguard arch accent
  ctx.strokeStyle = '#d47406';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(44, -22, 27, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  ctx.restore(); // end chug bounce

  // 10. Spinning Front & Big Rear Wheels (grounded cleanly on snow)
  drawTractorWheel(ctx, -20, -16, 16.5, 9.2, b.wheelAngle * 1.45);
  drawTractorWheel(ctx, 43, -24, 24.5, 14.2, b.wheelAngle);

  ctx.restore();
}
