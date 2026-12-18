export interface FlyingSnowball {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  bornAt: number;
  durationMs: number;
  maxRadius: number;
}

export interface SplatLobe {
  angle: number;
  distFrac: number;
  radiusFrac: number;
}

export interface SplatDrop {
  offsetX: number;
  offsetY: number;
  radius: number;
  speed: number;
}

export interface SplatChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  bornAt: number;
  lifeMs: number;
}

export interface ScreenSnowSplat {
  x: number;
  y: number;
  radius: number;
  bornAt: number;
  lifeMs: number;
  lobes: SplatLobe[];
  drops: SplatDrop[];
}

export interface SnowmanPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  bornAt: number;
  lifeMs: number;
}

export interface SnowballSnowmanState {
  phase: 'hidden' | 'entering' | 'idle' | 'exiting';
  phaseStartedAt: number;
  stayUntil: number;
  /** Timestamp of the most recent snowball throw (drives arm swing, hop & cheeky grin) */
  lastThrowAt: number;
  /** Virtual stage coordinates where the snowman stands in the snow */
  stageX: number;
  stageY: number;
  /** Snow puffs in stage coordinates around the snowman base */
  puffs: SnowmanPuff[];
  /** Flying snowballs & screen-space splats (in CSS pixels) */
  flyingBalls: FlyingSnowball[];
  splats: ScreenSnowSplat[];
  chunks: SplatChunk[];
}

export const SNOWMAN_STAGE_X = 72;
export const SNOWMAN_STAGE_Y = 592;
export const SNOWMAN_SCALE = 2;

const ENTER_MS = 520;
const EXIT_MS = 460;
const STAY_DURATION_MS = 22000;
const THROW_COOLDOWN_MS = 340;
const SPLAT_LIFE_MS = 3800;

export function createSnowballSnowmanState(): SnowballSnowmanState {
  return {
    phase: 'hidden',
    phaseStartedAt: 0,
    stayUntil: 0,
    lastThrowAt: 0,
    stageX: SNOWMAN_STAGE_X,
    stageY: SNOWMAN_STAGE_Y,
    puffs: [],
    flyingBalls: [],
    splats: [],
    chunks: [],
  };
}

export function isSnowmanVisible(state: SnowballSnowmanState): boolean {
  return state.phase !== 'hidden';
}

function spawnSnowmanBasePuffs(state: SnowballSnowmanState, now: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI + (Math.random() - 0.5) * 0.4;
    const speed = (22 + Math.random() * 40) * (SNOWMAN_SCALE * 0.72);
    state.puffs.push({
      x: state.stageX + (Math.random() - 0.5) * 26 * SNOWMAN_SCALE,
      y: state.stageY - 4 + (Math.random() - 0.5) * 8,
      vx: Math.cos(a) * speed * (Math.random() < 0.5 ? -1 : 1),
      vy: -(20 + Math.random() * 34) * (SNOWMAN_SCALE * 0.72),
      radius: (3.2 + Math.random() * 4.4) * (SNOWMAN_SCALE * 0.72),
      bornAt: now,
      lifeMs: 580 + Math.random() * 380,
    });
  }
}

/** Summons the cheeky snowman out of the snow bank left of the tree */
export function summonSnowman(state: SnowballSnowmanState, now: number): boolean {
  if (state.phase === 'entering' || state.phase === 'idle') {
    state.stayUntil = Math.max(state.stayUntil, now + STAY_DURATION_MS);
    return false;
  }
  state.phase = 'entering';
  state.phaseStartedAt = now;
  state.stayUntil = now + ENTER_MS + STAY_DURATION_MS;
  state.stageX = SNOWMAN_STAGE_X;
  state.stageY = SNOWMAN_STAGE_Y;
  spawnSnowmanBasePuffs(state, now, 12);
  return true;
}

/** Gently hides the snowman (e.g., during bulldozer clear or tree fire) */
export function dismissSnowman(state: SnowballSnowmanState, now: number): void {
  if (state.phase === 'hidden' || state.phase === 'exiting') return;
  state.phase = 'exiting';
  state.phaseStartedAt = now;
  spawnSnowmanBasePuffs(state, now, 8);
}

/** Hit-test in virtual stage coordinates against the snowman's body & beanie */
export function hitTestSnowman(
  state: SnowballSnowmanState,
  stageX: number,
  stageY: number
): boolean {
  if (state.phase !== 'entering' && state.phase !== 'idle') return false;
  const centerX = state.stageX;
  const centerY = state.stageY - 36 * SNOWMAN_SCALE;
  const dx = (stageX - centerX) / (28 * SNOWMAN_SCALE);
  const dy = (stageY - centerY) / (41 * SNOWMAN_SCALE);
  return dx * dx + dy * dy <= 1;
}

/**
 * Triggers the snowman's cheeky throw animation and launches a snowball in screen space
 * toward the viewport glass. Returns true if a snowball was thrown.
 */
export function triggerSnowmanThrow(
  state: SnowballSnowmanState,
  handScreenX: number,
  handScreenY: number,
  screenWidth: number,
  screenHeight: number,
  now: number
): boolean {
  if (state.phase !== 'entering' && state.phase !== 'idle') return false;
  if (now - state.lastThrowAt < THROW_COOLDOWN_MS) return false;

  state.lastThrowAt = now;
  state.stayUntil = Math.max(state.stayUntil, now + STAY_DURATION_MS);

  // Aim at a playful, clearly visible spot on the middle/upper viewport away from UI controls
  const targetX = screenWidth * (0.24 + Math.random() * 0.52);
  const targetY = screenHeight * (0.2 + Math.random() * 0.36);
  const baseScale = Math.max(0.78, Math.min(1.25, Math.min(screenWidth, screenHeight) / 420));

  state.flyingBalls.push({
    startX: handScreenX,
    startY: handScreenY,
    targetX,
    targetY,
    bornAt: now + 95, // Sync launch with arm forward-swing
    durationMs: 360,
    maxRadius: (28 + Math.random() * 10) * baseScale,
  });

  // Cap concurrent balls/splats to keep mobile performance silky
  if (state.flyingBalls.length > 5) {
    state.flyingBalls.shift();
  }

  return true;
}

function createScreenSplat(x: number, y: number, radius: number, now: number): ScreenSnowSplat {
  const lobes: SplatLobe[] = [];
  const lobeCount = 9;
  for (let i = 0; i < lobeCount; i++) {
    const baseAngle = (i / lobeCount) * Math.PI * 2;
    lobes.push({
      angle: baseAngle + (Math.random() - 0.5) * 0.35,
      distFrac: 0.45 + Math.random() * 0.42,
      radiusFrac: 0.36 + Math.random() * 0.34,
    });
  }

  const drops: SplatDrop[] = [];
  const dropCount = 3 + Math.floor(Math.random() * 2);
  for (let i = 0; i < dropCount; i++) {
    drops.push({
      offsetX: (Math.random() - 0.5) * radius * 1.15,
      offsetY: radius * (0.35 + Math.random() * 0.35),
      radius: 2.4 + Math.random() * 2.2,
      speed: 7 + Math.random() * 9,
    });
  }

  return {
    x,
    y,
    radius,
    bornAt: now,
    lifeMs: SPLAT_LIFE_MS,
    lobes,
    drops,
  };
}

/**
 * Advances the snowman, snow puffs, flying snowballs, and melting screen splats.
 * Returns how many snowballs just impacted the screen this frame (to trigger the "Plopp!" SFX).
 */
export function stepSnowballSnowman(
  state: SnowballSnowmanState,
  now: number,
  dt: number
): number {
  let splatsThisFrame = 0;

  if (state.phase === 'entering' && now - state.phaseStartedAt >= ENTER_MS) {
    state.phase = 'idle';
    state.phaseStartedAt = now;
  } else if (state.phase === 'idle' && now >= state.stayUntil) {
    state.phase = 'exiting';
    state.phaseStartedAt = now;
    spawnSnowmanBasePuffs(state, now, 7);
  } else if (state.phase === 'exiting' && now - state.phaseStartedAt >= EXIT_MS) {
    state.phase = 'hidden';
  }

  // Step stage-space snow puffs
  for (let i = state.puffs.length - 1; i >= 0; i--) {
    const pf = state.puffs[i];
    if (now - pf.bornAt >= pf.lifeMs) {
      state.puffs.splice(i, 1);
      continue;
    }
    pf.x += pf.vx * dt;
    pf.y += pf.vy * dt;
    pf.vx *= 0.95;
    pf.vy += 68 * dt;
  }

  // Step flying snowballs and convert impacts into frosty screen splats
  for (let i = state.flyingBalls.length - 1; i >= 0; i--) {
    const ball = state.flyingBalls[i];
    if (now < ball.bornAt) continue;
    const p = (now - ball.bornAt) / ball.durationMs;
    if (p >= 1) {
      state.flyingBalls.splice(i, 1);
      splatsThisFrame += 1;

      state.splats.push(createScreenSplat(ball.targetX, ball.targetY, ball.maxRadius, now));
      if (state.splats.length > 5) {
        state.splats.shift();
      }

      // Burst playful outward snow chunks on impact
      for (let c = 0; c < 13; c++) {
        const a = (c / 13) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const speed = 85 + Math.random() * 145;
        state.chunks.push({
          x: ball.targetX + Math.cos(a) * ball.maxRadius * 0.45,
          y: ball.targetY + Math.sin(a) * ball.maxRadius * 0.45,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 35,
          radius: 2.6 + Math.random() * 4.4,
          bornAt: now,
          lifeMs: 420 + Math.random() * 280,
        });
      }
    }
  }

  // Step impact snow chunks
  for (let i = state.chunks.length - 1; i >= 0; i--) {
    const ch = state.chunks[i];
    if (now - ch.bornAt >= ch.lifeMs) {
      state.chunks.splice(i, 1);
      continue;
    }
    ch.x += ch.vx * dt;
    ch.y += ch.vy * dt;
    ch.vx *= 0.94;
    ch.vy += 320 * dt;
  }

  // Prune fully melted screen splats
  for (let i = state.splats.length - 1; i >= 0; i--) {
    if (now - state.splats[i].bornAt >= state.splats[i].lifeMs) {
      state.splats.splice(i, 1);
    }
  }

  return splatsThisFrame;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Draws the cheeky knitted-beanie Snowman in virtual stage coordinates (on the left snow bank)
 */
export function drawSnowballSnowman(
  ctx: CanvasRenderingContext2D,
  state: SnowballSnowmanState,
  warmth: number,
  now: number
): void {
  // Draw lingering base snow puffs even as snowman hides
  if (state.puffs.length > 0) {
    ctx.save();
    for (const pf of state.puffs) {
      const p = Math.max(0, Math.min(1, (now - pf.bornAt) / pf.lifeMs));
      const alpha = Math.pow(1 - p, 1.3) * 0.82;
      if (alpha <= 0.02) continue;
      ctx.fillStyle = `rgba(240, 248, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pf.x, pf.y, pf.radius * (0.75 + p * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (state.phase === 'hidden') return;

  let popScale = 1;
  let sinkY = 0;
  let globalAlpha = 1;

  if (state.phase === 'entering') {
    const p = Math.max(0, Math.min(1, (now - state.phaseStartedAt) / ENTER_MS));
    popScale = Math.max(0.05, easeOutBack(p));
    sinkY = (1 - Math.min(1, p * 1.25)) * 26 * SNOWMAN_SCALE;
    globalAlpha = Math.min(1, p * 2.2);
  } else if (state.phase === 'exiting') {
    const p = Math.max(0, Math.min(1, (now - state.phaseStartedAt) / EXIT_MS));
    popScale = Math.max(0.05, 1 - p * 0.65);
    sinkY = p * 28 * SNOWMAN_SCALE;
    globalAlpha = 1 - p;
  }

  const t = now * 0.001;
  const throwAge = state.lastThrowAt > 0 ? now - state.lastThrowAt : 9999;
  const isThrowing = throwAge >= 0 && throwAge < 520;
  const isGiggling = throwAge >= 320 && throwAge < 1750;

  let throwHop = 0;
  let throwLean = 0;
  let rightArmAngle = -0.35 + Math.sin(t * 2.8) * 0.14;
  let leftArmAngle = 0.42 + Math.sin(t * 2.4 + 1.2) * 0.1;

  if (isThrowing) {
    if (throwAge < 110) {
      // Cheeky wind-up leaning back
      const w = throwAge / 110;
      throwLean = -0.18 * w;
      rightArmAngle = -0.35 - 1.05 * w;
      throwHop = -2 * w;
    } else if (throwAge < 260) {
      // Snappy forward whip throw + happy hop!
      const f = (throwAge - 110) / 150;
      throwLean = -0.18 + 0.36 * f;
      rightArmAngle = -1.4 + 2.25 * f;
      throwHop = -Math.sin(f * Math.PI) * 9.5;
      leftArmAngle = 0.42 - 0.55 * Math.sin(f * Math.PI);
    } else {
      // Smooth settle back into cheeky grin
      const s = (throwAge - 260) / 260;
      throwLean = 0.18 * (1 - s);
      rightArmAngle = 0.85 * (1 - s) - 0.35 * s;
      throwHop = 0;
    }
  } else if (isGiggling) {
    // Playful chuckle bounce after snowball splats!
    const gFade = Math.max(0, 1 - (throwAge - 320) / 1430);
    throwHop = -Math.abs(Math.sin(t * 16)) * 3.8 * gFade;
    throwLean = Math.sin(t * 14) * 0.06 * gFade;
    rightArmAngle = -0.65 + Math.sin(t * 18) * 0.28 * gFade;
    leftArmAngle = 0.65 - Math.sin(t * 18) * 0.28 * gFade;
  }

  const idleSway = Math.sin(t * 1.9) * 0.035;

  ctx.save();
  ctx.globalAlpha = globalAlpha;
  ctx.translate(state.stageX, state.stageY + sinkY);

  // Soft blue-indigo snow shadow beneath snowman
  ctx.fillStyle = 'rgba(14, 28, 56, 0.34)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    2 * SNOWMAN_SCALE,
    23 * SNOWMAN_SCALE * popScale,
    6.2 * SNOWMAN_SCALE * popScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const totalScale = SNOWMAN_SCALE * popScale;
  ctx.scale(totalScale, totalScale);
  ctx.translate(0, throwHop);
  ctx.rotate(idleSway + throwLean);

  // Helper for painterly 3D snowballs with subtle candlelight warm rim on tree-facing right side
  const drawSnowSphere = (cx: number, cy: number, rx: number, ry: number) => {
    const grad = ctx.createRadialGradient(
      cx + rx * 0.25,
      cy - ry * 0.28,
      rx * 0.12,
      cx - rx * 0.15,
      cy + ry * 0.15,
      Math.max(rx, ry) * 1.15
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#eef5ff');
    grad.addColorStop(1, '#b8cde8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gentle warm candlelight kiss on the tree-facing right edge
    if (warmth > 0.08) {
      ctx.fillStyle = `rgba(255, 224, 152, ${(warmth * 0.14).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.32, cy - ry * 0.08, rx * 0.56, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(128, 158, 198, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  // 1. Bottom base snowball
  drawSnowSphere(0, -14, 19.5, 16.5);

  // 2. Left twig arm (holding a cheeky spare snowball ready!)
  ctx.save();
  ctx.translate(-13, -36);
  ctx.rotate(leftArmAngle);
  ctx.strokeStyle = '#5c3a22';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, -6);
  ctx.moveTo(-9, -4);
  ctx.lineTo(-13, -11);
  ctx.stroke();

  // Spare little snowball held in left hand
  ctx.fillStyle = '#f6fbff';
  ctx.strokeStyle = 'rgba(138, 170, 210, 0.5)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(-15.5, -7.5, 4.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 3. Middle torso snowball
  drawSnowSphere(0, -35, 14.5, 13);

  // Coal buttons
  ctx.fillStyle = '#242b38';
  ctx.beginPath();
  ctx.arc(1.5, -36.5, 2.1, 0, Math.PI * 2);
  ctx.arc(2, -29.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // 4. Right throwing twig arm
  ctx.save();
  ctx.translate(12, -36);
  ctx.rotate(rightArmAngle);
  ctx.strokeStyle = '#5c3a22';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(14.5, -7);
  ctx.moveTo(10, -4.8);
  ctx.lineTo(13.5, -11.5);
  ctx.stroke();
  // Show snowball in right hand during wind-up right before release
  if (isThrowing && throwAge < 110) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(16, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 5. Cozy knitted crimson & gold striped scarf
  ctx.save();
  // Fluttering scarf tail
  const scarfFlutter = Math.sin(t * 4.2) * 2.2;
  ctx.fillStyle = '#c42231';
  ctx.beginPath();
  ctx.moveTo(5, -45);
  ctx.quadraticCurveTo(13 + scarfFlutter, -38, 11 + scarfFlutter, -26);
  ctx.lineTo(5 + scarfFlutter * 0.7, -27);
  ctx.quadraticCurveTo(7, -36, 1, -44);
  ctx.closePath();
  ctx.fill();
  // Gold stripe on tail
  ctx.strokeStyle = '#f3d177';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6.5 + scarfFlutter * 0.6, -32);
  ctx.lineTo(11 + scarfFlutter * 0.85, -31);
  ctx.stroke();

  // Scarf wrap around neck
  ctx.fillStyle = '#cf2434';
  ctx.beginPath();
  ctx.roundRect(-12, -48.5, 24, 6.2, 3.1);
  ctx.fill();
  ctx.strokeStyle = '#f3d177';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -48);
  ctx.lineTo(-4, -43);
  ctx.moveTo(3, -48);
  ctx.lineTo(5, -43);
  ctx.stroke();
  ctx.restore();

  // 6. Head snowball
  drawSnowSphere(0, -56, 11.2, 10.6);

  // Rosy winter cheeks
  ctx.fillStyle = 'rgba(240, 116, 126, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-5.2, -53.8, 2.5, 1.6, 0, 0, Math.PI * 2);
  ctx.ellipse(6.5, -53.8, 2.5, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive coal eyes (happy curved squinting arcs while giggling!)
  ctx.fillStyle = '#1c2230';
  ctx.strokeStyle = '#1c2230';
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  if (isGiggling) {
    ctx.beginPath();
    ctx.arc(-3.6, -57.2, 2.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4.8, -57.2, 2.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-3.6, -57.8, 1.75, 0, Math.PI * 2);
    ctx.arc(4.8, -57.8, 1.75, 0, Math.PI * 2);
    ctx.fill();
    // Tiny eye glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4.1, -58.4, 0.55, 0, Math.PI * 2);
    ctx.arc(4.3, -58.4, 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cheerful carrot nose pointing slightly toward the viewer/right
  ctx.fillStyle = '#f27824';
  ctx.beginPath();
  ctx.moveTo(0.8, -56.4);
  ctx.lineTo(10.8, -54.5);
  ctx.lineTo(0.8, -53.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#b84b10';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // Cheeky smile (or open laugh while throwing/giggling!)
  if (isThrowing || isGiggling) {
    ctx.fillStyle = '#7e2431';
    ctx.beginPath();
    ctx.arc(1.2, -51.6, 3.3, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#1e2432';
    const smileDots = [
      [-3.5, -51.8],
      [-1.4, -50.8],
      [1.1, -50.5],
      [3.5, -50.9],
      [5.4, -52.0],
    ];
    for (const [sx, sy] of smileDots) {
      ctx.beginPath();
      ctx.arc(sx, sy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. Cozy knitted winter beanie (Mütze) with ribbed white brim & bouncy pom-pom
  ctx.save();
  ctx.translate(-0.5, -64.5);
  ctx.rotate(-0.12);
  // Slouchy crimson knit dome
  ctx.fillStyle = '#c82332';
  ctx.beginPath();
  ctx.moveTo(-10.5, 1.5);
  ctx.bezierCurveTo(-11.5, -10.5, -2, -16, 7.5, -11.5);
  ctx.bezierCurveTo(12, -9, 11.5, -2.5, 10.5, 1.5);
  ctx.closePath();
  ctx.fill();
  // Festive gold knit stripe
  ctx.strokeStyle = '#f2cf72';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9.5, -3.5);
  ctx.quadraticCurveTo(0, -6.5, 9.6, -3.5);
  ctx.stroke();
  // Fluffy cream-white ribbed cuff
  ctx.fillStyle = '#f7f3e9';
  ctx.beginPath();
  ctx.roundRect(-11.5, -0.5, 23, 5.2, 2.6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(182, 174, 160, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // Bouncy knitted white pom-pom
  const pomBob = Math.sin(t * 5.2) * 1.1;
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.arc(8.5, -12.8 + pomBob, 4.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * Draws screen-space flying snowballs rushing toward the glass, outward impact snow chunks,
 * and melting frosty snowball splats on the viewport.
 */
export function drawSnowballScreenEffects(
  ctx: CanvasRenderingContext2D,
  state: SnowballSnowmanState,
  now: number
): void {
  if (
    state.splats.length === 0 &&
    state.chunks.length === 0 &&
    state.flyingBalls.length === 0
  ) {
    return;
  }

  ctx.save();

  // 1. Melting frosty snowball splats clinging to the glass
  for (const sp of state.splats) {
    const age = now - sp.bornAt;
    const p = Math.max(0, Math.min(1, age / sp.lifeMs));
    if (p >= 1) continue;

    // Cling solidly for first 45%, then slowly slide & melt away
    const meltP = Math.max(0, (p - 0.35) / 0.65);
    const alpha = p < 0.08 ? p / 0.08 : Math.pow(1 - meltP, 1.35);
    const slideY = meltP * meltP * 24;
    const stretchY = 1 + meltP * 0.16;
    const cx = sp.x;
    const cy = sp.y + slideY;

    ctx.save();
    ctx.globalAlpha = alpha * 0.92;

    // Soft icy frosted halo around splat
    const halo = ctx.createRadialGradient(cx, cy, sp.radius * 0.2, cx, cy, sp.radius * 1.45);
    halo.addColorStop(0, 'rgba(240, 249, 255, 0.52)');
    halo.addColorStop(0.65, 'rgba(204, 232, 255, 0.24)');
    halo.addColorStop(1, 'rgba(204, 232, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, sp.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Irregular packed snow splat body + scalloped lobes
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, stretchY);

    const snowGrad = ctx.createRadialGradient(
      -sp.radius * 0.2,
      -sp.radius * 0.25,
      sp.radius * 0.1,
      0,
      0,
      sp.radius * 1.15
    );
    snowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.97)');
    snowGrad.addColorStop(0.62, 'rgba(235, 246, 255, 0.92)');
    snowGrad.addColorStop(1, 'rgba(186, 214, 242, 0.78)');
    ctx.fillStyle = snowGrad;

    ctx.beginPath();
    ctx.arc(0, 0, sp.radius * 0.78, 0, Math.PI * 2);
    for (const lobe of sp.lobes) {
      const lx = Math.cos(lobe.angle) * sp.radius * lobe.distFrac;
      const ly = Math.sin(lobe.angle) * sp.radius * lobe.distFrac;
      const lr = sp.radius * lobe.radiusFrac;
      ctx.moveTo(lx + lr, ly);
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    }
    ctx.fill();

    // Crisp sparkly snow highlight flecks
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(-sp.radius * 0.24, -sp.radius * 0.2, sp.radius * 0.16, 0, Math.PI * 2);
    ctx.arc(sp.radius * 0.18, -sp.radius * 0.12, sp.radius * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Gently elongating melting snow drips sliding down the glass
    if (meltP > 0.05) {
      ctx.fillStyle = 'rgba(224, 242, 255, 0.82)';
      for (const drop of sp.drops) {
        const dx = cx + drop.offsetX;
        const dy = cy + drop.offsetY + meltP * drop.speed * 3.1;
        const dr = drop.radius * (1 - meltP * 0.35);
        ctx.beginPath();
        ctx.ellipse(dx, dy, dr * 0.78, dr * 1.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // 2. Outward impact snow splatter chunks
  for (const ch of state.chunks) {
    const p = Math.max(0, Math.min(1, (now - ch.bornAt) / ch.lifeMs));
    const alpha = Math.pow(1 - p, 1.4) * 0.92;
    if (alpha <= 0.02) continue;
    ctx.fillStyle = `rgba(244, 250, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ch.x, ch.y, ch.radius * (1 - p * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Flying snowballs hurtling toward the screen in dramatic 3D perspective!
  for (const ball of state.flyingBalls) {
    if (now < ball.bornAt) continue;
    const p = Math.max(0, Math.min(1, (now - ball.bornAt) / ball.durationMs));
    // Accelerate slightly as it approaches the camera
    const ease = p * p * 0.35 + p * 0.65;
    const arcLift = Math.sin(p * Math.PI) * 58;
    const bx = ball.startX + (ball.targetX - ball.startX) * ease;
    const by = ball.startY + (ball.targetY - ball.startY) * ease - arcLift;
    const startR = 4.3 * SNOWMAN_SCALE;
    const r = startR + Math.pow(p, 1.55) * Math.max(12, ball.maxRadius - startR);

    // Subtle motion trail
    const trailX = ball.startX + (ball.targetX - ball.startX) * Math.max(0, ease - 0.14);
    const trailY =
      ball.startY + (ball.targetY - ball.startY) * Math.max(0, ease - 0.14) - Math.sin(Math.max(0, p - 0.12) * Math.PI) * 58;
    ctx.strokeStyle = 'rgba(235, 246, 255, 0.32)';
    ctx.lineWidth = r * 0.72;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(trailX, trailY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // 3D shaded flying snowball
    const bGrad = ctx.createRadialGradient(
      bx - r * 0.28,
      by - r * 0.28,
      r * 0.12,
      bx,
      by,
      r
    );
    bGrad.addColorStop(0, '#ffffff');
    bGrad.addColorStop(0.65, '#edf6ff');
    bGrad.addColorStop(1, '#a9c6e8');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
