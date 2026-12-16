/**
 * Multi-Input 3D Parallax Controller
 * ------------------------------------------------------------
 * Drives smooth 2.5D depth parallax from:
 * 1. Smartphone tilt sensors (DeviceOrientationEvent) with automatic
 *    iOS 13+ permission request on user gesture and ergonomic resting-angle calibration.
 * 2. Gentle desktop mouse-follow fallback when no tilt sensor is active.
 * 3. Automatic deactivation when prefers-reduced-motion is enabled.
 */

interface DeviceOrientationEventWithPermission {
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
  private targetX = 0;
  private targetY = 0;

  private orientationBound = false;
  private hasLiveSensorData = false;
  private hasBaseline = false;
  private baseX = 0;
  private baseY = 45;

  private started = false;

  constructor(reducedMotion: boolean) {
    this.reducedMotion = reducedMotion;
  }

  public start(): void {
    if (this.started || this.reducedMotion || typeof window === 'undefined') return;
    this.started = true;

    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', this.handlePointerLeave, { passive: true });
    document.addEventListener('mouseleave', this.handlePointerLeave, { passive: true });
    window.addEventListener('orientationchange', this.handleOrientationChange, { passive: true });

    // Attach deviceorientation immediately on platforms that don't require iOS permission
    const ctor = window.DeviceOrientationEvent as unknown as
      | DeviceOrientationEventWithPermission
      | undefined;
    if (ctor && typeof ctor.requestPermission !== 'function') {
      this.attachOrientationListener();
    }
  }

  /**
   * Must be called directly inside a user tap/click gesture (e.g. "Weihnachtsgruß öffnen")
   * so iOS Safari allows the DeviceOrientation permission prompt.
   */
  public requestMobileSensorPermission(): void {
    if (this.reducedMotion || typeof window === 'undefined') return;

    const ctor = window.DeviceOrientationEvent as unknown as
      | DeviceOrientationEventWithPermission
      | undefined;
    if (!ctor) return;

    if (typeof ctor.requestPermission === 'function') {
      try {
        ctor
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

  public getTarget(): ParallaxVector {
    if (this.reducedMotion) {
      return { x: 0, y: 0 };
    }
    return { x: this.targetX, y: this.targetY };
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
  }

  private attachOrientationListener(): void {
    if (this.orientationBound || typeof window === 'undefined') return;
    this.orientationBound = true;
    window.addEventListener('deviceorientation', this.handleDeviceOrientation, { passive: true });
  }

  private handleOrientationChange = (): void => {
    this.hasBaseline = false;
  };

  private handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (e.beta === null || e.gamma === null) return;
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;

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
    // Once a smartphone tilt sensor is actively driving the scene, never let touch taps override it
    if (this.hasLiveSensorData) return;
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const normX = (e.clientX / w - 0.5) * 2;
    const normY = (e.clientY / h - 0.5) * 2;

    this.targetX = softCurve(normX);
    this.targetY = softCurve(normY);
  };

  private handlePointerLeave = (): void => {
    if (this.hasLiveSensorData) return;
    this.targetX = 0;
    this.targetY = 0;
  };
}
