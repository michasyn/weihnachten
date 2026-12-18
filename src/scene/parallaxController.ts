/**
 * Multi-Input 3D Parallax Controller
 * ------------------------------------------------------------
 * Drives smooth 2.5D depth parallax from:
 * 1. Smartphone tilt sensors (DeviceOrientationEvent) with automatic
 *    iOS 13+ permission request on user gesture and ergonomic resting-angle calibration.
 * 2. Gentle desktop mouse-follow fallback when no tilt sensor is active.
 * 3. Automatic deactivation when prefers-reduced-motion is enabled.
 */

interface SensorEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export interface ParallaxVector {
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Soft-knee response curve: responsive around center, cushioned smoothly near edges */
function softCurve(v: number): number {
  const clamped = clamp(v, -1, 1);
  return Math.tanh(clamped * 1.15) / Math.tanh(1.15);
}

function getScreenAngle(): number {
  if (typeof window === 'undefined') return 0;
  if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  const legacyOrientation = (window as Window & { orientation?: number }).orientation;
  return typeof legacyOrientation === 'number' ? legacyOrientation : 0;
}

export class ParallaxController {
  private readonly reducedMotion: boolean;
  private onShakeCallback: (() => void) | null = null;
  private targetX = 0;
  private targetY = 0;
  private readonly targetVec: ParallaxVector = { x: 0, y: 0 };

  private orientationBound = false;
  private motionBound = false;
  private hasLiveSensorData = false;
  private hasLiveMotionData = false;
  private hasBaseline = false;
  private baseX = 0;
  private baseY = 45;

  // Vigorous shake detection state (mobile accelerometer + orientation velocity fallback + desktop mouse)
  private lastShakeTriggeredAt = 0;
  private gravityX = 0;
  private gravityY = 0;
  private gravityZ = 0;
  private hasGravityInit = false;
  private motionSpikeTimes: number[] = [];
  private lastMotionSpikeAt = 0;

  // Fallback orientation-rate shake tracker when devicemotion isn't exposed
  private lastOrientTime = 0;
  private lastOrientGamma = 0;
  private lastOrientBeta = 0;
  private lastOrientSign = 0;
  private orientReversalTimes: number[] = [];

  // Desktop vigorous mouse-shake tracker (rapid back-and-forth direction reversals)
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;
  private lastMouseTime = 0;
  private mouseDirX = 0;
  private mouseTravelX = 0;
  private mouseReversalTimes: number[] = [];

  private started = false;

  constructor(reducedMotion: boolean, onShake?: () => void) {
    this.reducedMotion = reducedMotion;
    this.onShakeCallback = onShake ?? null;
  }

  public setOnShake(cb: (() => void) | null): void {
    this.onShakeCallback = cb;
  }

  public start(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;

    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', this.handlePointerLeave, { passive: true });
    document.addEventListener('mouseleave', this.handlePointerLeave, { passive: true });
    window.addEventListener('orientationchange', this.handleOrientationChange, { passive: true });

    // Attach deviceorientation & devicemotion immediately on platforms that don't require iOS permission
    const orientCtor = window.DeviceOrientationEvent as unknown as
      | SensorEventWithPermission
      | undefined;
    if (orientCtor && typeof orientCtor.requestPermission !== 'function') {
      this.attachOrientationListener();
    }

    const motionCtor = window.DeviceMotionEvent as unknown as
      | SensorEventWithPermission
      | undefined;
    if (motionCtor && typeof motionCtor.requestPermission !== 'function') {
      this.attachMotionListener();
    }
  }

  /**
   * Must be called directly inside a user tap/click gesture (e.g. "Weihnachtsbaum-Simulator starten")
   * so iOS Safari allows both DeviceOrientation and DeviceMotion permission prompts.
   */
  public requestMobileSensorPermission(): void {
    if (typeof window === 'undefined') return;

    const orientCtor = window.DeviceOrientationEvent as unknown as
      | SensorEventWithPermission
      | undefined;
    if (orientCtor) {
      if (typeof orientCtor.requestPermission === 'function') {
        try {
          orientCtor
            .requestPermission()
            .then((result) => {
              if (result === 'granted') {
                this.attachOrientationListener();
              }
            })
            .catch(() => {
              // Silently continue without tilt sensor if denied or unsupported
            });
        } catch {
          // Guard against non-HTTPS or restricted iframe contexts
        }
      } else {
        this.attachOrientationListener();
      }
    }

    const motionCtor = window.DeviceMotionEvent as unknown as
      | SensorEventWithPermission
      | undefined;
    if (motionCtor) {
      if (typeof motionCtor.requestPermission === 'function') {
        try {
          motionCtor
            .requestPermission()
            .then((result) => {
              if (result === 'granted') {
                this.attachMotionListener();
              }
            })
            .catch(() => {
              // Silently continue without motion sensor
            });
        } catch {
          // Guard against restricted contexts
        }
      } else {
        this.attachMotionListener();
      }
    }
  }

  public getTarget(): ParallaxVector {
    if (this.reducedMotion) {
      this.targetVec.x = 0;
      this.targetVec.y = 0;
    } else {
      this.targetVec.x = this.targetX;
      this.targetVec.y = this.targetY;
    }
    return this.targetVec;
  }

  public dispose(): void {
    if (!this.started || typeof window === 'undefined') return;
    this.started = false;
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerleave', this.handlePointerLeave);
    document.removeEventListener('mouseleave', this.handlePointerLeave);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    if (this.orientationBound) {
      window.removeEventListener('deviceorientation', this.handleDeviceOrientation);
      this.orientationBound = false;
    }
    if (this.motionBound) {
      window.removeEventListener('devicemotion', this.handleDeviceMotion);
      this.motionBound = false;
    }
  }

  private attachOrientationListener(): void {
    if (this.orientationBound || typeof window === 'undefined') return;
    this.orientationBound = true;
    window.addEventListener('deviceorientation', this.handleDeviceOrientation, { passive: true });
  }

  private attachMotionListener(): void {
    if (this.motionBound || typeof window === 'undefined') return;
    this.motionBound = true;
    window.addEventListener('devicemotion', this.handleDeviceMotion, { passive: true });
  }

  private emitShakeIfReady(now: number): void {
    // 3.8s cooldown prevents accidental double-triggers during one shake gesture
    if (now - this.lastShakeTriggeredAt < 3800) return;
    this.lastShakeTriggeredAt = now;
    this.motionSpikeTimes = [];
    this.orientReversalTimes = [];
    this.mouseReversalTimes = [];
    this.onShakeCallback?.();
  }

  private handleOrientationChange = (): void => {
    this.hasBaseline = false;
  };

  private handleDeviceMotion = (e: DeviceMotionEvent): void => {
    const acc = e.acceleration;
    const accG = e.accelerationIncludingGravity;
    let linX = 0;
    let linY = 0;
    let linZ = 0;

    if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
      linX = acc.x;
      linY = acc.y;
      linZ = acc.z;
    } else if (accG && accG.x !== null && accG.y !== null && accG.z !== null) {
      // High-pass filter out constant gravity vector
      if (!this.hasGravityInit) {
        this.gravityX = accG.x;
        this.gravityY = accG.y;
        this.gravityZ = accG.z;
        this.hasGravityInit = true;
        return;
      }
      const alpha = 0.8;
      this.gravityX = alpha * this.gravityX + (1 - alpha) * accG.x;
      this.gravityY = alpha * this.gravityY + (1 - alpha) * accG.y;
      this.gravityZ = alpha * this.gravityZ + (1 - alpha) * accG.z;
      linX = accG.x - this.gravityX;
      linY = accG.y - this.gravityY;
      linZ = accG.z - this.gravityZ;
    } else {
      return;
    }

    if (!Number.isFinite(linX) || !Number.isFinite(linY) || !Number.isFinite(linZ)) return;
    const mag = Math.hypot(linX, linY, linZ);
    if (mag > 0.15) {
      this.hasLiveMotionData = true;
    }

    // Require genuinely vigorous shaking: 4 distinct high-G jolts (> 15 m/s²) within 950ms
    const now = performance.now();
    if (mag > 15.0 && now - this.lastMotionSpikeAt > 110) {
      this.lastMotionSpikeAt = now;
      this.motionSpikeTimes.push(now);
      this.motionSpikeTimes = this.motionSpikeTimes.filter((t) => now - t <= 950);
      if (this.motionSpikeTimes.length >= 4) {
        this.emitShakeIfReady(now);
      }
    }
  };

  private handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (e.beta === null || e.gamma === null) return;
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;

    const now = performance.now();

    // Fallback vigorous tilt-shake detection ONLY if DeviceMotion accelerometer isn't delivering data
    if (!this.hasLiveMotionData && this.lastOrientTime > 0) {
      const dtMs = now - this.lastOrientTime;
      if (dtMs >= 16 && dtMs <= 250) {
        const dGamma = e.gamma - this.lastOrientGamma;
        const dBeta = e.beta - this.lastOrientBeta;
        const dominantDelta = Math.abs(dGamma) >= Math.abs(dBeta) ? dGamma : dBeta;
        const degPerSec = (Math.abs(dominantDelta) / dtMs) * 1000;
        const sign = dominantDelta > 0 ? 1 : -1;

        if (degPerSec > 290 && Math.abs(dominantDelta) > 16) {
          if (this.lastOrientSign !== 0 && sign !== this.lastOrientSign) {
            this.orientReversalTimes.push(now);
            this.orientReversalTimes = this.orientReversalTimes.filter((t) => now - t <= 850);
            if (this.orientReversalTimes.length >= 4) {
              this.emitShakeIfReady(now);
            }
          }
          this.lastOrientSign = sign;
        }
      }
    }
    this.lastOrientTime = now;
    this.lastOrientGamma = e.gamma;
    this.lastOrientBeta = e.beta;

    if (this.reducedMotion) return;

    // Ignore gimbal-lock flips when phone is held nearly upside-down
    if (Math.abs(e.beta) > 135) return;

    // Mark real tilt hardware active once non-zero orientation readings arrive
    if (Math.abs(e.beta) > 0.01 || Math.abs(e.gamma) > 0.01) {
      this.hasLiveSensorData = true;
    }

    // Align tilt axes with current screen orientation
    const angle = getScreenAngle();
    let rawX = e.gamma;
    let rawY = e.beta;
    if (angle === 90) {
      rawX = e.beta;
      rawY = -e.gamma;
    } else if (angle === -90 || angle === 270) {
      rawX = -e.beta;
      rawY = e.gamma;
    } else if (angle === 180) {
      rawX = -e.gamma;
      rawY = -e.beta;
    }

    if (!this.hasBaseline) {
      // Anchor neutral vertical pitch to the user's natural holding posture;
      // keep horizontal baseline close to upright level
      this.baseX = clamp(rawX * 0.35, -10, 10);
      this.baseY = clamp(rawY, -35, 85);
      this.hasBaseline = true;
    } else {
      // Very gentle background adaptation so changing posture never pins the scene
      this.baseY += (clamp(rawY, -35, 85) - this.baseY) * 0.008;
      if (Math.abs(rawX) < 16) {
        this.baseX += (rawX * 0.25 - this.baseX) * 0.004;
      }
    }

    const deltaX = rawX - this.baseX;
    const deltaY = rawY - this.baseY;

    // Natural window parallax: tilting right shifts foreground right & background left
    this.targetX = softCurve(deltaX / 26);
    this.targetY = softCurve(deltaY / 22);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    // Once a smartphone tilt/motion sensor is actively driving the scene, never let touch taps override it
    if (this.hasLiveSensorData) return;
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

    const now = performance.now();

    // Desktop vigorous mouse-shake detection: 5 rapid wide horizontal reversals within 780ms
    if (e.pointerType === 'mouse') {
      if (this.lastMouseX !== null && this.lastMouseY !== null) {
        const dtMs = now - this.lastMouseTime;
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;

        if (dtMs > 220) {
          // Pause resets stroke accumulation so casual mouse moves never accumulate
          this.mouseDirX = 0;
          this.mouseTravelX = 0;
        } else if (dtMs > 0) {
          const speed = Math.hypot(dx, dy) / dtMs;
          const stepSign = dx > 2 ? 1 : dx < -2 ? -1 : 0;

          if (stepSign !== 0) {
            if (this.mouseDirX === 0) {
              this.mouseDirX = stepSign;
              this.mouseTravelX = Math.abs(dx);
            } else if (stepSign === this.mouseDirX) {
              this.mouseTravelX += Math.abs(dx);
            } else {
              // Direction reversed — count only if previous sweep was wide & fast (vigorous shake)
              if (this.mouseTravelX >= 52 && speed >= 0.85) {
                this.mouseReversalTimes.push(now);
                this.mouseReversalTimes = this.mouseReversalTimes.filter((t) => now - t <= 780);
                if (this.mouseReversalTimes.length >= 5) {
                  this.emitShakeIfReady(now);
                }
              }
              this.mouseDirX = stepSign;
              this.mouseTravelX = Math.abs(dx);
            }
          }
        }
      }
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.lastMouseTime = now;
    }

    if (this.reducedMotion) return;

    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const normX = (e.clientX / w - 0.5) * 2;
    const normY = (e.clientY / h - 0.5) * 2;

    this.targetX = softCurve(normX);
    this.targetY = softCurve(normY);
  };

  private handlePointerLeave = (): void => {
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.mouseDirX = 0;
    this.mouseTravelX = 0;
    if (this.hasLiveSensorData) return;
    this.targetX = 0;
    this.targetY = 0;
  };
}
