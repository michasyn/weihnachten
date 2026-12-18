import { StageTransform } from './christmasRenderer';

export interface SantaVisitState {
  active: boolean;
  voiceMode: 'hohoho' | 'laugh';
  startedAt: number;
  /** Time when the latest laugh / Ho-ho-ho cycle began (resets on tap) */
  laughStartedAt: number;
  /** Timestamp when Santa should begin exiting */
  exitAt: number;
  /** Timestamp of latest playful jump-for-joy tap reaction */
  hopAt: number;
  /** Last time the user tapped Santa (for clean cooldown) */
  lastTappedAt: number;
  /** Next scheduled periodic surprise visit (performance.now ms, 0 = unscheduled) */
  nextAutoVisitAt: number;
  /** Current computed screen-space center & hit radius for accurate touch detection */
  screenX: number;
  screenY: number;
  hitRadius: number;
  /** Latest computed anchor scale for sparkles */
  drawScale: number;
}

const ENTER_DURATION_MS = 820;
const STAY_DURATION_MS = 3850;
const EXIT_DURATION_MS = 760;
const TAP_EXTEND_MS = 5300;
const TAP_COOLDOWN_MS = 1800;
const HOP_DURATION_MS = 560;

export function createSantaVisitState(): SantaVisitState {
  return {
    active: false,
    voiceMode: 'hohoho',
    startedAt: 0,
    laughStartedAt: 0,
    exitAt: 0,
    hopAt: 0,
    lastTappedAt: 0,
    nextAutoVisitAt: 0,
    screenX: -200,
    screenY: -200,
    hitRadius: 0,
    drawScale: 1,
  };
}

export function scheduleNextAutoSantaVisit(
  state: SantaVisitState,
  now: number,
  isInitial = false
): void {
  const minDelay = isInitial ? 36000 : 48000;
  const spread = isInitial ? 12000 : 22000;
  state.nextAutoVisitAt = now + minDelay + Math.random() * spread;
}

export function triggerSantaVisit(state: SantaVisitState, now: number): boolean {
  if (state.active) return false;
  state.active = true;
  state.voiceMode = 'hohoho';
  state.startedAt = now;
  state.laughStartedAt = now;
  state.exitAt = now + ENTER_DURATION_MS + STAY_DURATION_MS;
  state.hopAt = 0;
  scheduleNextAutoSantaVisit(state, now + ENTER_DURATION_MS + STAY_DURATION_MS + EXIT_DURATION_MS);
  return true;
}

export function isSantaVisitActive(state: SantaVisitState): boolean {
  return state.active;
}

export function dismissSantaVisit(state: SantaVisitState, now: number): void {
  if (!state.active) return;
  if (state.exitAt > now) {
    state.exitAt = now;
  }
}

export function stepSantaVisit(state: SantaVisitState, now: number): void {
  if (!state.active) return;
  if (now >= state.exitAt + EXIT_DURATION_MS) {
    state.active = false;
    state.hitRadius = 0;
  }
}

export interface SantaTapResult {
  x: number;
  y: number;
  retriggeredLaugh: boolean;
}

/**
 * Checks whether a screen-space pointer tap hits the waving Santa at bottom-left.
 * If hit, extends his visit with a celebratory hop and signals a repeat "Ho ho ho!".
 */
export function tryTapSantaVisit(
  state: SantaVisitState,
  screenX: number,
  screenY: number,
  now: number
): SantaTapResult | null {
  if (!state.active || state.hitRadius <= 0) return null;
  // Don't intercept clicks when Santa is almost completely gone
  if (now > state.exitAt + EXIT_DURATION_MS * 0.45) return null;

  const dx = screenX - state.screenX;
  const dy = screenY - state.screenY;
  if (Math.hypot(dx, dy) > state.hitRadius) {
    return null;
  }

  const canRetrigger = now - state.lastTappedAt >= TAP_COOLDOWN_MS;
  state.hopAt = now;
  if (canRetrigger) {
    state.lastTappedAt = now;
    state.voiceMode = 'laugh';
    state.laughStartedAt = now;
    state.exitAt = Math.max(state.exitAt, now + TAP_EXTEND_MS);
    scheduleNextAutoSantaVisit(state, state.exitAt + EXIT_DURATION_MS);
  }

  return {
    x: state.screenX,
    y: state.screenY,
    retriggeredLaugh: canRetrigger,
  };
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInCubic(t: number): number {
  return t * t * t;
}

/**
 * Computes mouth openness & belly bounce synchronized to either:
 * - 'hohoho': 0.0–1.2s sleigh bells, then 4 jolly "Ho! Ho! Ho! Ho!" beats
 * - 'laugh': lively 5-second hearty belly-laugh bursts when tapped
 */
function computeLaughPulse(
  elapsedSec: number,
  voiceMode: 'hohoho' | 'laugh'
): { mouthOpen: number; bellyBounce: number; speaking: boolean } {
  if (voiceMode === 'laugh') {
    if (elapsedSec > 5.05) {
      return { mouthOpen: 0.14, bellyBounce: 0, speaking: false };
    }
    const envelope = elapsedSec < 0.15 ? elapsedSec / 0.15 : elapsedSec > 4.4 ? Math.max(0, (5.05 - elapsedSec) / 0.65) : 1;
    // Rapid energetic hearty chuckle pulses (~4.8 Hz)
    const chuckle = 0.5 + 0.5 * Math.sin(elapsedSec * Math.PI * 9.4);
    const wave = 0.45 + 0.55 * Math.pow(chuckle, 0.75);
    return {
      mouthOpen: Math.min(1, 0.22 + wave * 0.78 * envelope),
      bellyBounce: Math.min(1, wave * envelope * 1.15),
      speaking: elapsedSec <= 4.95,
    };
  }

  if (elapsedSec < 1.18 || elapsedSec > 3.55) {
    return { mouthOpen: 0.12, bellyBounce: 0, speaking: false };
  }

  // 4 distinct jolly "Ho" syllable peaks matching the uploaded audio track
  const peaks = [1.38, 1.84, 2.32, 2.86];
  let mouth = 0.14;
  let bounce = 0;

  for (let i = 0; i < peaks.length; i++) {
    const dt = elapsedSec - peaks[i];
    const width = i === 3 ? 0.28 : 0.19;
    const g = Math.exp(-(dt * dt) / (2 * width * width));
    if (g > mouth) mouth = g;
    bounce += g;
  }

  return {
    mouthOpen: Math.min(1, mouth),
    bellyBounce: Math.min(1, bounce),
    speaking: elapsedSec >= 1.18 && elapsedSec <= 3.48,
  };
}

/**
 * Draws the animated storybook Santa peeking cheerfully from the bottom-left edge,
 * waving both red mittens, bobbing his pom-pom hat, laughing "Ho ho ho!" with a
 * festive speech bubble, and hopping with joy when tapped.
 */
export function drawWavingSanta(
  ctx: CanvasRenderingContext2D,
  state: SantaVisitState,
  transform: StageTransform,
  now: number,
  bottomBarReservePx: number
): void {
  if (!state.active) return;

  const enterElapsed = now - state.startedAt;
  const exitElapsed = now - state.exitAt;

  let slideProgress = 1;
  if (enterElapsed < ENTER_DURATION_MS) {
    const u = Math.max(0, Math.min(1, enterElapsed / ENTER_DURATION_MS));
    slideProgress = easeOutBack(u);
  } else if (exitElapsed > 0) {
    const u = Math.max(0, Math.min(1, exitElapsed / EXIT_DURATION_MS));
    slideProgress = 1 - easeInCubic(u);
  }

  if (slideProgress <= -0.15) return;

  // Responsive size scaled harmoniously for both narrow mobile screens and wide desktop monitors
  const minDim = Math.min(transform.width, transform.height);
  const santaScale = Math.max(0.76, Math.min(1.22, minDim / 470));
  state.drawScale = santaScale;

  // Resting screen anchor: tucked playfully into the bottom-left corner right above the toolbar
  const restX = Math.max(58 * santaScale, Math.min(transform.width * 0.18, 96 * santaScale));
  const restY = transform.height - bottomBarReservePx - 52 * santaScale;

  // Slide diagonally up-and-in from offscreen bottom-left
  const offX = -98 * santaScale;
  const offY = transform.height - bottomBarReservePx + 108 * santaScale;

  const baseX = offX + (restX - offX) * slideProgress;
  const baseY = offY + (restY - offY) * slideProgress;

  // Joyful hop offset when tapped
  let hopOffsetY = 0;
  let hopScaleX = 1;
  let hopScaleY = 1;
  if (state.hopAt > 0) {
    const hopElapsed = now - state.hopAt;
    if (hopElapsed >= 0 && hopElapsed < HOP_DURATION_MS) {
      const hu = hopElapsed / HOP_DURATION_MS;
      const arc = Math.sin(hu * Math.PI);
      hopOffsetY = -arc * 22 * santaScale;
      hopScaleX = 1 - arc * 0.05;
      hopScaleY = 1 + arc * 0.07;
    }
  }

  const laughSec = Math.max(0, (now - state.laughStartedAt) / 1000);
  const t = now * 0.001;
  const { mouthOpen, bellyBounce, speaking } = computeLaughPulse(laughSec, state.voiceMode);

  // Subtle idle breathing + merry belly chuckle bob
  const idleBob = Math.sin(t * 4.4) * 2.2 * santaScale;
  const chuckleBob = -bellyBounce * 4.2 * santaScale;
  const tilt = 0.08 + Math.sin(t * 5.2) * 0.045 + bellyBounce * 0.04;

  const cx = baseX;
  const cy = baseY + idleBob + chuckleBob + hopOffsetY;

  // Store accurate hit center & generous touch radius for tap interaction
  state.screenX = cx;
  state.screenY = cy - 6 * santaScale;
  state.hitRadius = 62 * santaScale;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(santaScale * hopScaleX, santaScale * hopScaleY);

  // Soft warm ambient snow shadow under Santa's boots
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, slideProgress)) * 0.34;
  ctx.fillStyle = '#061128';
  ctx.beginPath();
  ctx.ellipse(0, 62, 46, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.rotate(tilt);

  // --- 1. BOOTS & RED TROUSER CUFFS ---
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * 20, 48);
    // Trouser leg
    ctx.fillStyle = '#c81f24';
    ctx.beginPath();
    ctx.roundRect(-11, -10, 22, 14, 5);
    ctx.fill();

    // Boot body (charcoal-black with cute rounded toe pointing outward)
    const bootGrad = ctx.createLinearGradient(-14, -2, 14, 16);
    bootGrad.addColorStop(0, '#3a3b42');
    bootGrad.addColorStop(0.5, '#212228');
    bootGrad.addColorStop(1, '#121318');
    ctx.fillStyle = bootGrad;
    ctx.beginPath();
    ctx.ellipse(dir * 5, 8, 17, 9.5, dir * 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Subtle boot toe sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.ellipse(dir * 9, 4.5, 6.5, 2.8, dir * 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Boot sole line
    ctx.strokeStyle = '#4a4c56';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(dir * 5, 9.5, 14.5, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // --- 2. WAVING ARMS & RED MITTENS (behind beard edges, animated cheerfully) ---
  const waveSpeed = speaking ? 12.5 : 8.2;
  const leftWave = Math.sin(t * waveSpeed) * 0.24;
  const rightWave = Math.sin(t * waveSpeed + 0.55) * 0.34;

  drawWavingArm(ctx, -1, leftWave);
  drawWavingArm(ctx, 1, rightWave);

  // --- 3. CHUBBY RED SANTA COAT & FLUFFY WHITE FUR TRIM ---
  const coatGrad = ctx.createRadialGradient(-8, 14, 6, 0, 24, 46);
  coatGrad.addColorStop(0, '#eb322d');
  coatGrad.addColorStop(0.65, '#cc1c1e');
  coatGrad.addColorStop(1, '#981116');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-34, 4);
  ctx.bezierCurveTo(-40, 22, -41, 38, -36, 46);
  ctx.quadraticCurveTo(0, 56, 36, 46);
  ctx.bezierCurveTo(41, 38, 40, 22, 34, 4);
  ctx.closePath();
  ctx.fill();

  // Subtle side coat creases
  ctx.strokeStyle = 'rgba(110, 10, 14, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-24, 24);
  ctx.quadraticCurveTo(-18, 32, -26, 39);
  ctx.moveTo(24, 24);
  ctx.quadraticCurveTo(18, 32, 26, 39);
  ctx.stroke();

  // White vertical center fur placket
  const centerFurGrad = ctx.createLinearGradient(-8, 12, 8, 44);
  centerFurGrad.addColorStop(0, '#ffffff');
  centerFurGrad.addColorStop(1, '#e2e9f5');
  ctx.fillStyle = centerFurGrad;
  ctx.beginPath();
  ctx.roundRect(-7, 14, 14, 30, 4);
  ctx.fill();

  // Plush curved white fur coat hem
  const hemGrad = ctx.createLinearGradient(0, 32, 0, 52);
  hemGrad.addColorStop(0, '#ffffff');
  hemGrad.addColorStop(0.65, '#f2f6fc');
  hemGrad.addColorStop(1, '#d3dceb');
  ctx.fillStyle = hemGrad;
  ctx.beginPath();
  ctx.moveTo(-38, 33);
  ctx.quadraticCurveTo(0, 44, 38, 33);
  ctx.bezierCurveTo(42, 41, 39, 49, 32, 51);
  ctx.quadraticCurveTo(0, 60, -32, 51);
  ctx.bezierCurveTo(-39, 49, -42, 41, -38, 33);
  ctx.closePath();
  ctx.fill();

  // --- 4. HEAD, ROSY CHEEKS & LAUGHING FACE ---
  ctx.save();
  ctx.translate(0, -20 + bellyBounce * -1.4);

  // Warm peach skin face
  const faceGrad = ctx.createRadialGradient(0, -4, 4, 0, 0, 34);
  faceGrad.addColorStop(0, '#ffd8ba');
  faceGrad.addColorStop(0.75, '#f8be99');
  faceGrad.addColorStop(1, '#eaa17a');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(0, -1, 30, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rosy winter blush cheeks
  for (const dir of [-1, 1]) {
    const blushGrad = ctx.createRadialGradient(dir * 18, 5, 1, dir * 18, 5, 10);
    blushGrad.addColorStop(0, 'rgba(238, 102, 92, 0.56)');
    blushGrad.addColorStop(1, 'rgba(238, 102, 92, 0)');
    ctx.fillStyle = blushGrad;
    ctx.beginPath();
    ctx.ellipse(dir * 18, 5, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Happy laughing closed-arc eyes (^ ^)
  ctx.strokeStyle = '#2d1c19';
  ctx.lineWidth = 3.1;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(dir * 13.5, -1.5, 6.6, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  // Plump fluffy white eyebrows (lift playfully during "Ho ho ho!")
  const browLift = -bellyBounce * 2.2;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * 14, -12.5 + browLift);
    ctx.rotate(dir * 0.14);
    ctx.fillStyle = '#f8fbff';
    ctx.strokeStyle = '#cbd6e8';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // --- 5. FLUFFY SCALLOPED WHITE BEARD ---
  const beardGrad = ctx.createLinearGradient(0, 4, 0, 46);
  beardGrad.addColorStop(0, '#ffffff');
  beardGrad.addColorStop(0.75, '#f5f8fd');
  beardGrad.addColorStop(1, '#dce4f2');
  ctx.fillStyle = beardGrad;
  ctx.beginPath();
  ctx.moveTo(-31, 4);
  ctx.bezierCurveTo(-39, 14, -36, 30, -24, 37);
  ctx.bezierCurveTo(-15, 43, -4, 44, 0, 47);
  ctx.bezierCurveTo(6, 43, 18, 42, 26, 36);
  ctx.bezierCurveTo(37, 29, 39, 14, 31, 4);
  ctx.quadraticCurveTo(0, 12, -31, 4);
  ctx.closePath();
  ctx.fill();

  // --- 6. ANIMATED LAUGHING MOUTH ("Ho ho ho!") ---
  const mouthH = 4.2 + mouthOpen * 8.2;
  const mouthW = 6.2 + mouthOpen * 2.2;
  ctx.save();
  ctx.translate(0, 11.5);
  ctx.fillStyle = '#99181b';
  ctx.beginPath();
  ctx.moveTo(-mouthW, -1);
  ctx.quadraticCurveTo(0, 1.5, mouthW, -1);
  ctx.bezierCurveTo(mouthW * 0.9, mouthH, -mouthW * 0.9, mouthH, -mouthW, -1);
  ctx.closePath();
  ctx.fill();

  // Cute pink laughing tongue inside mouth
  ctx.fillStyle = '#f48c84';
  ctx.beginPath();
  ctx.ellipse(0, mouthH * 0.62, mouthW * 0.56, Math.max(1.8, mouthH * 0.34), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- 7. SWEEPING WHITE MUSTACHE ---
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    const mustGrad = ctx.createLinearGradient(0, 3, 28, 14);
    mustGrad.addColorStop(0, '#ffffff');
    mustGrad.addColorStop(1, '#e6edf8');
    ctx.fillStyle = mustGrad;
    ctx.strokeStyle = 'rgba(182, 196, 220, 0.7)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.bezierCurveTo(9, 1, 22, 4, 29, 10 - bellyBounce * 1.6);
    ctx.bezierCurveTo(23, 16, 10, 15, 0, 10.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // --- 8. SHINY RED BUTTON NOSE ---
  const noseGrad = ctx.createRadialGradient(-2.5, 2.5, 1, 0, 4.5, 8.5);
  noseGrad.addColorStop(0, '#ff6c59');
  noseGrad.addColorStop(0.55, '#d6241d');
  noseGrad.addColorStop(1, '#921010');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.ellipse(0, 4.8, 7.2, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glossy nose specular highlight
  ctx.fillStyle = 'rgba(255, 240, 232, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-2.2, 2.8, 2.6, 1.3, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // --- 9. CLASSIC FLOPPY SANTA HAT & BOUNCING POM-POM ---
  const pomSwing = Math.sin(t * 7.2 - 0.6) * 4.5 + bellyBounce * 3.5;

  // Red pointed hat crown curving to the left
  const hatGrad = ctx.createLinearGradient(-34, -46, 26, -16);
  hatGrad.addColorStop(0, '#e9322b');
  hatGrad.addColorStop(0.65, '#c81c1d');
  hatGrad.addColorStop(1, '#961215');
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  ctx.moveTo(-29, -18);
  ctx.bezierCurveTo(-30, -48, -6, -58, 15, -45);
  ctx.bezierCurveTo(26, -38, 30, -27, 28, -17);
  ctx.closePath();
  ctx.fill();

  // Floppy left tail tip of the hat
  ctx.fillStyle = '#c81c1d';
  ctx.beginPath();
  ctx.moveTo(-23, -38);
  ctx.bezierCurveTo(-36, -38, -42, -26, -46, -14 + pomSwing * 0.55);
  ctx.bezierCurveTo(-36, -15 + pomSwing * 0.4, -30, -20, -26, -24);
  ctx.closePath();
  ctx.fill();

  // Fluffy white pom-pom ball at left hat tip
  const pomGrad = ctx.createRadialGradient(-49, -14 + pomSwing * 0.7, 2, -46, -11 + pomSwing * 0.7, 11);
  pomGrad.addColorStop(0, '#ffffff');
  pomGrad.addColorStop(0.7, '#eef3fb');
  pomGrad.addColorStop(1, '#cdd8ea');
  ctx.fillStyle = pomGrad;
  ctx.beginPath();
  ctx.arc(-47, -12 + pomSwing * 0.7, 9.6, 0, Math.PI * 2);
  ctx.fill();

  // Thick fluffy white hat brim
  const brimGrad = ctx.createLinearGradient(0, -30, 0, -10);
  brimGrad.addColorStop(0, '#ffffff');
  brimGrad.addColorStop(0.72, '#f1f5fc');
  brimGrad.addColorStop(1, '#ced8ea');
  ctx.fillStyle = brimGrad;
  ctx.beginPath();
  ctx.moveTo(-33, -10);
  ctx.bezierCurveTo(-36, -24, -18, -32, 0, -32);
  ctx.bezierCurveTo(18, -32, 36, -24, 33, -10);
  ctx.quadraticCurveTo(0, -17, -33, -10);
  ctx.closePath();
  ctx.fill();

  ctx.restore(); // end head
  ctx.restore(); // end Santa body rotation

  // --- 10. FESTIVE "HO HO HO!" / "HA HA HA!" SPEECH BUBBLE ---
  const bubbleDelaySec = state.voiceMode === 'laugh' ? 0.05 : 1.05;
  const bubbleAppear = Math.max(0, Math.min(1, (laughSec - bubbleDelaySec) / 0.24));
  const bubbleFadeOut = exitElapsed > 0 ? Math.max(0, 1 - exitElapsed / 240) : 1;
  const bubbleAlpha = bubbleAppear * bubbleFadeOut * Math.max(0, Math.min(1, slideProgress));
  const bubbleText = state.voiceMode === 'laugh' ? 'Ha ha ha!' : 'Ho ho ho!';

  if (bubbleAlpha > 0.02) {
    const popScale = (0.78 + 0.22 * easeOutBack(bubbleAppear)) * (1 + bellyBounce * 0.06);
    ctx.save();
    ctx.translate(48, -68 - bellyBounce * 3.5);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = bubbleAlpha;

    // Soft 2-layer drop shadow behind speech bubble (avoids expensive per-frame CPU shadowBlur)
    ctx.fillStyle = 'rgba(4, 11, 28, 0.14)';
    ctx.beginPath();
    ctx.roundRect(-50, -16, 100, 38, 19);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 11, 28, 0.22)';
    ctx.beginPath();
    ctx.roundRect(-48.5, -17.5, 97, 35.5, 17.5);
    ctx.fill();

    // Warm ivory speech bubble with crisp golden rim
    const bubbleGrad = ctx.createLinearGradient(0, -22, 0, 18);
    bubbleGrad.addColorStop(0, '#fffdf6');
    bubbleGrad.addColorStop(1, '#f7ecd3');
    ctx.fillStyle = bubbleGrad;
    ctx.strokeStyle = '#dfa944';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.roundRect(-48, -20, 96, 34, 17);
    ctx.fill();
    ctx.stroke();

    // Little curved speech pointer toward Santa's head
    ctx.fillStyle = '#f8eed9';
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.lineTo(-37, 23);
    ctx.lineTo(-15, 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#dfa944';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-27, 13.5);
    ctx.lineTo(-37, 23);
    ctx.lineTo(-16, 13.5);
    ctx.stroke();

    // Festive crimson serif lettering
    ctx.fillStyle = '#b41922';
    ctx.font = '700 17px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bubbleText, 0, -2.5);

    ctx.restore();
  }

  ctx.restore();
}

function drawWavingArm(ctx: CanvasRenderingContext2D, dir: -1 | 1, waveAngle: number): void {
  ctx.save();
  ctx.translate(dir * 30, 10);
  ctx.scale(dir, 1);
  ctx.rotate(-0.42 + waveAngle);

  // Red coat sleeve
  const sleeveGrad = ctx.createLinearGradient(0, -10, 22, 10);
  sleeveGrad.addColorStop(0, '#d92324');
  sleeveGrad.addColorStop(1, '#aa1519');
  ctx.fillStyle = sleeveGrad;
  ctx.beginPath();
  ctx.roundRect(-4, -9, 24, 18, 8);
  ctx.fill();

  // White fluffy wrist cuff
  const cuffGrad = ctx.createLinearGradient(14, -12, 24, 12);
  cuffGrad.addColorStop(0, '#ffffff');
  cuffGrad.addColorStop(1, '#d8e1f0');
  ctx.fillStyle = cuffGrad;
  ctx.beginPath();
  ctx.roundRect(14, -11, 10, 22, 5);
  ctx.fill();

  // Bright red Santa mitten
  const mittenGrad = ctx.createRadialGradient(29, -4, 2, 30, 0, 14);
  mittenGrad.addColorStop(0, '#ef372f');
  mittenGrad.addColorStop(0.7, '#c71c1e');
  mittenGrad.addColorStop(1, '#981116');
  ctx.fillStyle = mittenGrad;

  // Main mitten palm
  ctx.beginPath();
  ctx.ellipse(31, 0, 11.5, 9.5, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Cute upright mitten thumb
  ctx.beginPath();
  ctx.ellipse(24.5, -9, 4.2, 6.8, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Soft mitten highlight
  ctx.fillStyle = 'rgba(255, 220, 210, 0.25)';
  ctx.beginPath();
  ctx.ellipse(33, -3.5, 5, 2.5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
