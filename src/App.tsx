import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Sparkles } from 'lucide-react';
import { MusicPlaybackState, soundEngine } from './audio/soundEngine';
import { APP_VERSION, BACKGROUND_MUSIC_TRACKS, getSenderNameFromUrl } from './greetingConfig';
import { AppMenu } from './components/AppMenu';
import { DecorationBar } from './components/DecorationBar';
import { MusicPlayerControl } from './components/MusicPlayerControl';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useVersionCheck } from './hooks/useVersionCheck';

const FestiveBanner = lazy(() =>
  import('./components/FestiveBanner').then((m) => ({ default: m.FestiveBanner }))
);
const GreetingLetterModal = lazy(() =>
  import('./components/GreetingLetterModal').then((m) => ({ default: m.GreetingLetterModal }))
);
const InstallHomeScreenModal = lazy(() =>
  import('./components/InstallHomeScreenModal').then((m) => ({
    default: m.InstallHomeScreenModal,
  }))
);
const ShareGreetingModal = lazy(() =>
  import('./components/ShareGreetingModal').then((m) => ({ default: m.ShareGreetingModal }))
);
const SupportModal = lazy(() =>
  import('./components/SupportModal').then((m) => ({ default: m.SupportModal }))
);
const SecretsModal = lazy(() =>
  import('./components/SecretsModal').then((m) => ({ default: m.SecretsModal }))
);
const UpdateAvailableBanner = lazy(() =>
  import('./components/UpdateNotification').then((m) => ({ default: m.UpdateAvailableBanner }))
);
const AppUpdatingOverlay = lazy(() =>
  import('./components/UpdateNotification').then((m) => ({ default: m.AppUpdatingOverlay }))
);
import {
  clientToStage,
  computeStageTransform,
  createAmbientState,
  dismissSnowballSnowman,
  dismissWavingSanta,
  exportSceneToJpegBlob,
  getMoonScreenMetrics,
  isFireRescueSequenceActive,
  isResetAnimationActive,
  isTreeLockedForDecorating,
  isWavingSantaActive,
  renderChristmasScene,
  RendererAmbientState,
  scheduleAutoSantaVisit,
  spawnCandleSmoke,
  spawnSparkles,
  spawnStarRainFountain,
  StageTransform,
  startBulldozerResetAnimation,
  startEmptyTreeShake,
  startTreeFireRescue,
  stepAmbient,
  summonSnowballSnowman,
  triggerAngelVeil,
  triggerMeteorShower,
  triggerSleighFlyby,
  triggerWavingSanta,
  tryCatchShootingStarAtPoint,
  tryTapSnowballSnowman,
  tryTapWavingSanta,
} from './scene/christmasRenderer';
import { ParallaxController } from './scene/parallaxController';
import { resolveTreeDecorationPoint } from './scene/realisticTreeCache';
import {
  BAUBLE_PALETTES,
  clampGiftPosition,
  CONCRETE_NATURE_VARIANTS,
  createInitialCandles,
  GIFT_STYLES,
  isInGiftZone,
  SPECIAL_GIFT,
  STAR_POS,
} from './scene/treeData';
import { buildMagicTreeDecorations } from './scene/magicTreePresets';
import {
  CHRISTMAS_SECRETS,
  loadDiscoveredSecrets,
  saveDiscoveredSecrets,
  SecretId,
} from './secrets';
import { useI18n } from './i18n';
import {
  BaublePaletteId,
  BowVariant,
  ConcreteNatureVariant,
  DecorationTool,
  FigureVariant,
  GarlandStyle,
  NatureVariant,
  PlacedGift,
  PlacedOrnament,
  SceneState,
  SkyMode,
} from './types';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function createInitialScene(): SceneState {
  return {
    candles: createInitialCandles(),
    starLit: false,
    starChangedAt: 0,
    ornaments: [],
    gifts: [],
    garlandStyle: 0,
    garlandChangedAt: 0,
    greetingOpened: false,
    skyMode: 'light-snow',
    moonFlashAt: 0,
  };
}

function hasAnyResettableItems(s: SceneState): boolean {
  return (
    s.ornaments.length > 0 ||
    s.gifts.length > 0 ||
    s.garlandStyle > 0 ||
    s.starLit ||
    s.skyMode !== 'light-snow' ||
    s.candles.some((c) => c.lit)
  );
}

export default function App() {
  const { t } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ambientRef = useRef<RendererAmbientState | null>(null);
  const parallaxRef = useRef<ParallaxController | null>(null);
  const transformRef = useRef<StageTransform>(computeStageTransform(400, 720));

  const [started, setStarted] = useState(false);
  const [musicState, setMusicState] = useState<MusicPlaybackState>(() =>
    soundEngine.getMusicState()
  );
  const [senderName] = useState<string>(() => getSenderNameFromUrl());
  const [letterOpen, setLetterOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [secretsModalOpen, setSecretsModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [musicMenuOpen, setMusicMenuOpen] = useState(false);
  const [discoveredSecrets, setDiscoveredSecrets] = useState<SecretId[]>(() =>
    loadDiscoveredSecrets()
  );
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    install: promptNativeInstall,
  } = usePWAInstall();
  const { availableVersion, dismissUpdate } = useVersionCheck(APP_VERSION);
  const [isExporting, setIsExporting] = useState(false);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [decorationsLocked, setDecorationsLocked] = useState(false);
  const decorationsLockedRef = useRef(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(() =>
    Boolean(getNativeFullscreenElement())
  );
  const [immersiveFallback, setImmersiveFallback] = useState(false);
  const [isLandscape, setIsLandscape] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [festiveBanner, setFestiveBanner] = useState<{ id: number; message: string } | null>(null);

  const [activeTool, setActiveTool] = useState<DecorationTool>(null);
  const [baublePalette, setBaublePalette] = useState<BaublePaletteId>('mix');
  const [natureVariant, setNatureVariant] = useState<NatureVariant>('mix');
  const [figureVariant, setFigureVariant] = useState<FigureVariant>('angel');
  const [bowVariant, setBowVariant] = useState<BowVariant>('bow');
  const [scene, setScene] = useState<SceneState>(createInitialScene);

  // Mirror latest scene & UI state into refs for zero-overhead Canvas & shake callbacks
  const sceneRef = useRef<SceneState>(scene);
  sceneRef.current = scene;
  const startedRef = useRef<boolean>(started);
  startedRef.current = started;
  const letterOpenRef = useRef<boolean>(letterOpen);
  letterOpenRef.current = letterOpen;
  const shareModalOpenRef = useRef<boolean>(shareModalOpen);
  shareModalOpenRef.current = shareModalOpen;
  const installModalOpenRef = useRef<boolean>(installModalOpen);
  installModalOpenRef.current = installModalOpen;
  const secretsModalOpenRef = useRef<boolean>(secretsModalOpen);
  secretsModalOpenRef.current = secretsModalOpen;
  const supportModalOpenRef = useRef<boolean>(supportModalOpen);
  supportModalOpenRef.current = supportModalOpen;
  const menuOpenRef = useRef<boolean>(menuOpen);
  menuOpenRef.current = menuOpen;
  const immersiveFallbackRef = useRef<boolean>(immersiveFallback);
  immersiveFallbackRef.current = immersiveFallback;
  const bottomReserveRef = useRef<number>(84);
  const resizeCanvasRef = useRef<(() => void) | null>(null);
  const wakeCanvasRef = useRef<(() => void) | null>(null);
  const handleShakeRef = useRef<() => void>(() => {});

  // Track festive discovery secrets so each unfolds cleanly at the right moment
  const allLightsSecretRef = useRef(false);
  const angelChoirSecretRef = useRef(false);
  const sleighSecretRef = useRef(false);
  const santaGiftMilestoneRef = useRef(false);
  const magicTreeThemeRef = useRef(0);
  const suppressSecretsFromAutoDecorRef = useRef(false);
  const wishIndexRef = useRef(0);
  const candleLightTimestampsRef = useRef<number[]>([]);
  const resetAfterFireRef = useRef<() => void>(() => {});

  const discoverSecret = useCallback((id: SecretId) => {
    setDiscoveredSecrets((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveDiscoveredSecrets(next);
      return next;
    });
  }, []);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((message: string, durationMs = 2400) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const handleResetSecrets = useCallback(() => {
    setDiscoveredSecrets([]);
    saveDiscoveredSecrets([]);
    allLightsSecretRef.current = false;
    angelChoirSecretRef.current = false;
    sleighSecretRef.current = false;
    santaGiftMilestoneRef.current = false;
    showToast(tRef.current.toasts.secretsReset);
  }, [showToast]);

  const bannerTimerRef = useRef<number | null>(null);
  const bannerIdRef = useRef(0);
  const showFestiveBanner = useCallback((message: string) => {
    bannerIdRef.current += 1;
    setFestiveBanner({ id: bannerIdRef.current, message });
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setFestiveBanner(null);
      bannerTimerRef.current = null;
    }, 4000);
  }, []);

  const santaDelayTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribeMusic = soundEngine.subscribeMusicState(setMusicState);
    return () => {
      unsubscribeMusic();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      if (santaDelayTimerRef.current !== null) {
        window.clearTimeout(santaDelayTimerRef.current);
      }
    };
  }, []);

  // Watch scene state for the 3 festive discovery secrets (all lights, 3 angels, full tree)
  useEffect(() => {
    if (!started || !ambientRef.current) return;
    const fromMagicTree = suppressSecretsFromAutoDecorRef.current;
    suppressSecretsFromAutoDecorRef.current = false;
    const now = performance.now();

    // 1. All 12 candles + treetop star lit -> festive meteor shower + aurora glow
    const litCount = scene.candles.reduce((acc, c) => acc + (c.lit ? 1 : 0), 0);
    const allLit = scene.starLit && litCount === scene.candles.length;
    let finaleTimer: number | null = null;
    if (allLit && !allLightsSecretRef.current) {
      allLightsSecretRef.current = true;
      if (!fromMagicTree) {
        discoverSecret('all-lights');
        triggerMeteorShower(ambientRef.current.magic, now);
        spawnSparkles(ambientRef.current, STAR_POS.x, STAR_POS.y, 20, now, '#fff4bf');
        finaleTimer = window.setTimeout(() => {
          soundEngine.playAllLightsFinale();
        }, 180);
        showFestiveBanner(tRef.current.banners.allLights);
      }
    } else if (litCount < scene.candles.length - 1) {
      allLightsSecretRef.current = false;
    }

    // 2. Three or more angels on the tree -> golden crown halo veil (grand choir plays on placement)
    const angelCount = scene.ornaments.reduce((acc, o) => acc + (o.kind === 'angel' ? 1 : 0), 0);
    if (angelCount >= 3 && !angelChoirSecretRef.current) {
      angelChoirSecretRef.current = true;
      if (!fromMagicTree) {
        discoverSecret('angel-choir');
        triggerAngelVeil(ambientRef.current.magic, now);
        showFestiveBanner(tRef.current.banners.angelChoir);
      }
    } else if (angelCount < 3) {
      angelChoirSecretRef.current = false;
    }

    // 3. Fully decorated tree across all 6 categories -> Santa's sleigh glides past the moon
    const hasBauble = scene.ornaments.some((o) => o.kind === 'bauble');
    const hasNature = scene.ornaments.some(
      (o) =>
        o.kind === 'pinecone' ||
        o.kind === 'berries' ||
        o.kind === 'apple' ||
        o.kind === 'acorn'
    );
    const hasBow = scene.ornaments.some((o) => o.kind === 'bow');
    const isFullyDecorated =
      hasBauble &&
      hasNature &&
      angelCount >= 1 &&
      hasBow &&
      scene.garlandStyle > 0 &&
      scene.gifts.length > 0;

    let sleighTriggeredNow = false;
    if (isFullyDecorated && !sleighSecretRef.current) {
      sleighSecretRef.current = true;
      if (!fromMagicTree) {
        discoverSecret('sleigh-flyby');
        sleighTriggeredNow = true;
        triggerSleighFlyby(ambientRef.current.magic, now);
        soundEngine.playSleighFlyby();
        showFestiveBanner(tRef.current.banners.sleighFlyby);
      }
    }

    // 4. Third gift placed under the tree -> Waving Santa peeks in from bottom-left with "Ho ho ho!"
    if (scene.gifts.length >= 3 && !santaGiftMilestoneRef.current) {
      santaGiftMilestoneRef.current = true;
      const launchSanta = () => {
        if (!ambientRef.current || isResetAnimationActive(ambientRef.current)) return;
        if (triggerWavingSanta(ambientRef.current, performance.now())) {
          soundEngine.playSantaHoHoHo();
        }
      };
      if (sleighTriggeredNow) {
        if (santaDelayTimerRef.current !== null) {
          window.clearTimeout(santaDelayTimerRef.current);
        }
        santaDelayTimerRef.current = window.setTimeout(() => {
          santaDelayTimerRef.current = null;
          launchSanta();
        }, 3600);
      } else {
        launchSanta();
      }
    }

    return () => {
      if (finaleTimer !== null) {
        window.clearTimeout(finaleTimer);
      }
    };
  }, [scene, started, showFestiveBanner, discoverSecret]);

  // Occasional surprise visits from Waving Santa while decorating (never during modals or reset)
  useEffect(() => {
    if (!started) return;
    const intervalId = window.setInterval(() => {
      if (
        document.hidden ||
        letterOpenRef.current ||
        shareModalOpenRef.current ||
        installModalOpenRef.current ||
        secretsModalOpenRef.current ||
        supportModalOpenRef.current ||
        menuOpenRef.current
      ) {
        return;
      }
      const ambient = ambientRef.current;
      if (
        !ambient ||
        isResetAnimationActive(ambient) ||
        isFireRescueSequenceActive(ambient) ||
        isWavingSantaActive(ambient)
      ) {
        return;
      }

      const now = performance.now();
      if (ambient.santaVisit.nextAutoVisitAt === 0) {
        scheduleAutoSantaVisit(ambient, now, true);
        return;
      }
      if (now >= ambient.santaVisit.nextAutoVisitAt) {
        if (triggerWavingSanta(ambient, now)) {
          soundEngine.playSantaHoHoHo();
        }
      }
    }, 1500);

    return () => window.clearInterval(intervalId);
  }, [started]);

  // Main Canvas animation & resize loop (DPR-capped, frame-paced, and paused in background tabs)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!ambientRef.current) {
      ambientRef.current = createAmbientState();
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const parallaxController = new ParallaxController(prefersReducedMotion, () => {
      handleShakeRef.current();
    });
    parallaxController.start();
    parallaxRef.current = parallaxController;

    const MIN_FRAME_MS = prefersReducedMotion ? 100 : 30;
    const MODAL_FRAME_MS = prefersReducedMotion ? 120 : 90;
    let rafId = 0;
    let lastRenderTime = 0;
    let needsImmediateRender = true;
    wakeCanvasRef.current = () => {
      needsImmediateRender = true;
    };

    const orientationTimers: number[] = [];

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = window.innerWidth;
      const height = window.innerHeight;
      const landscape = width > height;
      setIsLandscape((prev) => (prev === landscape ? prev : landscape));

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Portrait reserves bottom space for horizontal toolbar; Landscape places toolbar vertically on the right
      const bottomReserve =
        immersiveFallbackRef.current || landscape ? 14 : height < 660 ? 74 : 84;
      const rightReserve =
        immersiveFallbackRef.current || !landscape ? 0 : height < 520 ? 58 : 70;
      bottomReserveRef.current = bottomReserve;
      const topReserve = 14;
      transformRef.current = computeStageTransform(
        width,
        height,
        bottomReserve,
        topReserve,
        rightReserve
      );
      needsImmediateRender = true;
    };

    const handleOrientationResize = () => {
      resizeCanvas();
      for (const delay of [120, 320]) {
        const id = window.setTimeout(resizeCanvas, delay);
        orientationTimers.push(id);
      }
    };

    resizeCanvasRef.current = resizeCanvas;
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', handleOrientationResize);
    window.visualViewport?.addEventListener('resize', resizeCanvas);
    window.screen?.orientation?.addEventListener?.('change', handleOrientationResize);

    const frame = () => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const now = performance.now();
      const modalCovering =
        letterOpenRef.current ||
        shareModalOpenRef.current ||
        installModalOpenRef.current ||
        secretsModalOpenRef.current ||
        supportModalOpenRef.current;
      const targetFrameMs = modalCovering ? MODAL_FRAME_MS : MIN_FRAME_MS;
      if (!needsImmediateRender && now - lastRenderTime < targetFrameMs) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }

      needsImmediateRender = false;
      lastRenderTime = now;

      const ambient = ambientRef.current!;
      const targetParallax = parallaxController.getTarget();
      ambient.parallax.targetX = targetParallax.x;
      ambient.parallax.targetY = targetParallax.y;
      const fireEvents = stepAmbient(
        ambient,
        sceneRef.current,
        now,
        prefersReducedMotion,
        startedRef.current
      );
      if (fireEvents.shouldClearScene) {
        resetAfterFireRef.current();
      }
      if (fireEvents.shouldPlaySiren) {
        soundEngine.playFireTruckSiren();
      }
      if (fireEvents.shouldPlayWater) {
        soundEngine.playFireHoseWater();
      }
      if (fireEvents.shouldPlayCharredSizzle) {
        soundEngine.playCharredSmokeSizzle();
      }
      if (fireEvents.shouldPlayAngelMagic) {
        soundEngine.playAngelTreeRestoreMagic();
      }
      if (fireEvents.snowballSplats > 0) {
        soundEngine.playSnowballSplat();
      }
      const nextDecorationsLocked = isTreeLockedForDecorating(ambient);
      if (nextDecorationsLocked !== decorationsLockedRef.current) {
        decorationsLockedRef.current = nextDecorationsLocked;
        setDecorationsLocked(nextDecorationsLocked);
        if (nextDecorationsLocked) {
          setActiveTool(null);
        }
      }
      renderChristmasScene(
        ctx,
        sceneRef.current,
        ambient,
        transformRef.current,
        now,
        false,
        bottomReserveRef.current
      );
      rafId = window.requestAnimationFrame(frame);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (rafId === 0) {
        const now = performance.now();
        if (ambientRef.current) {
          ambientRef.current.lastFrameTime = now;
        }
        lastRenderTime = 0;
        needsImmediateRender = true;
        rafId = window.requestAnimationFrame(frame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(frame);
    }

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      for (const id of orientationTimers) {
        window.clearTimeout(id);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('orientationchange', handleOrientationResize);
      window.visualViewport?.removeEventListener('resize', resizeCanvas);
      window.screen?.orientation?.removeEventListener?.('change', handleOrientationResize);
      resizeCanvasRef.current = null;
      wakeCanvasRef.current = null;
      parallaxController.dispose();
      parallaxRef.current = null;
    };
  }, []);

  // Immediately resume full frame-rate render when a covering modal closes
  useEffect(() => {
    if (!letterOpen && !shareModalOpen && !installModalOpen && !secretsModalOpen && !supportModalOpen) {
      wakeCanvasRef.current?.();
    }
  }, [letterOpen, shareModalOpen, installModalOpen, secretsModalOpen, supportModalOpen]);

  // Keep fullscreen state synced with native browser transitions & Escape in fallback mode
  useEffect(() => {
    const syncFullscreen = () => {
      const nativeActive = Boolean(getNativeFullscreenElement());
      setIsNativeFullscreen(nativeActive);
      if (nativeActive) {
        setImmersiveFallback(false);
      }
      window.requestAnimationFrame(() => resizeCanvasRef.current?.());
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && immersiveFallbackRef.current) {
        setImmersiveFallback(false);
      }
    };

    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    resizeCanvasRef.current?.();
  }, [immersiveFallback]);

  const isFullscreen = isNativeFullscreen || immersiveFallback;

  const handleToggleFullscreen = useCallback(async () => {
    const doc = document as FullscreenDocument;
    const root = document.documentElement as FullscreenElement;

    if (immersiveFallbackRef.current) {
      setImmersiveFallback(false);
      return;
    }

    if (getNativeFullscreenElement()) {
      try {
        if (typeof doc.exitFullscreen === 'function') {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ignore browser exit errors
      }
      return;
    }

    try {
      if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen();
        return;
      }
      if (typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Fall back to clean full-canvas view when native fullscreen is unavailable (e.g. iOS Safari)
    }

    setImmersiveFallback(true);
    showToast(tRef.current.toasts.fullscreenActivated);
  }, [showToast]);

  const handleOpenGreetingCard = useCallback(() => {
    soundEngine.unlockAndStartMusic();
    parallaxRef.current?.requestMobileSensorPermission();
    if (ambientRef.current) {
      scheduleAutoSantaVisit(ambientRef.current, performance.now(), true);
    }
    setStarted(true);
  }, []);

  const handleSelectMusicTrack = useCallback(
    (trackIndex: number) => {
      const nextState = soundEngine.selectTrack(trackIndex);
      const track = BACKGROUND_MUSIC_TRACKS[nextState.activeTrackIndex];
      if (nextState.isPlaying && track) {
        showToast(track.label);
      } else {
        showToast(tRef.current.toasts.musicPaused);
      }
    },
    [showToast]
  );

  const handleToggleMusicPlayback = useCallback(() => {
    const nextState = soundEngine.toggleMusicPlayback();
    const track = BACKGROUND_MUSIC_TRACKS[nextState.activeTrackIndex];
    if (nextState.isPlaying && track) {
      showToast(track.label);
    } else {
      showToast(tRef.current.toasts.musicPaused);
    }
  }, [showToast]);

  const handlePreviousMusicTrack = useCallback(() => {
    const nextState = soundEngine.previousTrack();
    const track = BACKGROUND_MUSIC_TRACKS[nextState.activeTrackIndex];
    if (track) {
      showToast(track.label);
    }
  }, [showToast]);

  const handleNextMusicTrack = useCallback(() => {
    const nextState = soundEngine.nextTrack();
    const track = BACKGROUND_MUSIC_TRACKS[nextState.activeTrackIndex];
    if (track) {
      showToast(track.label);
    }
  }, [showToast]);

  const handleCycleGarland = useCallback(() => {
    if (ambientRef.current && isTreeLockedForDecorating(ambientRef.current)) {
      return;
    }
    const now = performance.now();
    const prevStyle = sceneRef.current.garlandStyle;
    const nextStyle = ((prevStyle + 1) % 5) as GarlandStyle;

    setScene((prev) => ({
      ...prev,
      garlandStyle: nextStyle,
      garlandChangedAt: now,
    }));
    if (nextStyle === 2) {
      soundEngine.playMehrLametta();
      discoverSecret('mehr-lametta');
    } else {
      soundEngine.playGarlandCycle(nextStyle > 0);
    }

    if (nextStyle > 0 && ambientRef.current) {
      spawnSparkles(
        ambientRef.current,
        200,
        315,
        10,
        now,
        nextStyle === 4 ? '#ffb8c2' : '#ffe9a8'
      );
    }
  }, [discoverSecret]);

  const handleMagicTree = useCallback(() => {
    const ambient = ambientRef.current;
    if (ambient && isTreeLockedForDecorating(ambient)) {
      return;
    }

    const now = performance.now();
    const presetIndex = magicTreeThemeRef.current;
    magicTreeThemeRef.current += 1;
    const preset = buildMagicTreeDecorations(now, presetIndex);

    suppressSecretsFromAutoDecorRef.current = true;
    candleLightTimestampsRef.current = [];

    setScene((prev) => ({
      ...prev,
      candles: prev.candles.map((c, idx) => ({
        ...c,
        lit: true,
        changedAt: now + idx * 35,
      })),
      starLit: true,
      starChangedAt: now,
      ornaments: preset.ornaments,
      gifts: preset.gifts,
      garlandStyle: preset.garlandStyle,
      garlandChangedAt: now,
    }));

    soundEngine.playGarlandCycle(true);
    if (ambient) {
      spawnSparkles(ambient, STAR_POS.x, STAR_POS.y, 16, now, '#fff2b8');
      spawnSparkles(ambient, 200, 290, 14, now + 120, '#ffe79e');
      spawnSparkles(ambient, 200, 440, 14, now + 240, '#ffe9a8');
    }
    const localizedTheme = tRef.current.magicTreeThemes[preset.themeIndex] ?? preset.styleLabel;
    showToast(tRef.current.toasts.magicTreeApplied(localizedTheme), 2800);
  }, [showToast]);

  const handleAnimatedReset = useCallback(() => {
    const ambient = ambientRef.current;
    const current = sceneRef.current;
    if (!ambient || !hasAnyResettableItems(current)) return;
    if (isResetAnimationActive(ambient) || isFireRescueSequenceActive(ambient)) return;

    const now = performance.now();
    const hadOrnamentsOrGarland = current.ornaments.length > 0 || current.garlandStyle > 0;
    const { hasBulldozer, driveDurationSec, delaySec } = startBulldozerResetAnimation(
      ambient,
      current,
      transformRef.current,
      now
    );

    soundEngine.stopGrandAngelChoir(450);
    soundEngine.playTreeShake(hadOrnamentsOrGarland);
    if (hasBulldozer) {
      decorationsLockedRef.current = true;
      setDecorationsLocked(true);
      setActiveTool(null);
      soundEngine.playBulldozerDrive(delaySec, driveDurationSec);
      discoverSecret('shake-bulldozer');
    }

    setScene((prev) => ({
      ...prev,
      candles: prev.candles.map((c) => (c.lit ? { ...c, lit: false, changedAt: now } : c)),
      starLit: false,
      starChangedAt: prev.starLit ? now : prev.starChangedAt,
      ornaments: [],
      gifts: [],
      garlandStyle: 0,
      garlandChangedAt: now,
      skyMode: 'light-snow',
    }));
    candleLightTimestampsRef.current = [];
    allLightsSecretRef.current = false;
    angelChoirSecretRef.current = false;
    sleighSecretRef.current = false;
    santaGiftMilestoneRef.current = false;
    if (santaDelayTimerRef.current !== null) {
      window.clearTimeout(santaDelayTimerRef.current);
      santaDelayTimerRef.current = null;
    }
    dismissWavingSanta(ambient, now);
    dismissSnowballSnowman(ambient, now);
    ambient.magic.auroraSurgeUntil = 0;
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setFestiveBanner(null);
    showToast(
      hasBulldozer ? tRef.current.toasts.treeClearing : tRef.current.toasts.treeReset
    );
  }, [discoverSecret, showToast]);

  const handleTrashReset = useCallback(() => {
    if (ambientRef.current && isTreeLockedForDecorating(ambientRef.current)) return;
    if (!hasAnyResettableItems(sceneRef.current)) return;
    soundEngine.playWoodReject();
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([45, 65, 45]);
      } catch {
        // Ignore vibration errors on restricted devices
      }
    }
    const isMobileDevice =
      isIOS ||
      isAndroid ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches);
    showToast(
      isMobileDevice
        ? tRef.current.toasts.shakeToResetMobile
        : tRef.current.toasts.shakeToResetDesktop,
      3600
    );
  }, [isIOS, isAndroid, showToast]);

  const handleResetAfterFire = useCallback(() => {
    const now = performance.now();
    soundEngine.stopGrandAngelChoir(450);
    setScene((prev) => ({
      ...prev,
      candles: prev.candles.map((c) => (c.lit ? { ...c, lit: false, changedAt: now } : c)),
      starLit: false,
      starChangedAt: prev.starLit ? now : prev.starChangedAt,
      ornaments: [],
      gifts: [],
      garlandStyle: 0,
      garlandChangedAt: now,
      skyMode: 'light-snow',
    }));
    candleLightTimestampsRef.current = [];
    allLightsSecretRef.current = false;
    angelChoirSecretRef.current = false;
    sleighSecretRef.current = false;
    santaGiftMilestoneRef.current = false;
    if (santaDelayTimerRef.current !== null) {
      window.clearTimeout(santaDelayTimerRef.current);
      santaDelayTimerRef.current = null;
    }
    if (ambientRef.current) {
      dismissSnowballSnowman(ambientRef.current, now);
      ambientRef.current.magic.auroraSurgeUntil = 0;
    }
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setFestiveBanner(null);
  }, []);

  resetAfterFireRef.current = handleResetAfterFire;

  const handleShakeGesture = useCallback(() => {
    if (
      !startedRef.current ||
      letterOpenRef.current ||
      shareModalOpenRef.current ||
      installModalOpenRef.current ||
      secretsModalOpenRef.current ||
      supportModalOpenRef.current ||
      menuOpenRef.current
    ) {
      return;
    }
    const ambient = ambientRef.current;
    if (!ambient || isResetAnimationActive(ambient) || isFireRescueSequenceActive(ambient)) return;

    if (hasAnyResettableItems(sceneRef.current)) {
      handleAnimatedReset();
    } else {
      // Empty tree: shake the spruce joyfully for 4 seconds without triggering a reset/bulldozer
      startEmptyTreeShake(ambient, performance.now());
      soundEngine.playTreeShake(false);
    }
  }, [handleAnimatedReset]);

  handleShakeRef.current = handleShakeGesture;

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (
        !started ||
        letterOpen ||
        shareModalOpen ||
        installModalOpen ||
        secretsModalOpen ||
        supportModalOpen ||
        menuOpen
      ) {
        return;
      }
      if (ambientRef.current && isFireRescueSequenceActive(ambientRef.current)) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const { x, y } = clientToStage(
        e.clientX,
        e.clientY,
        rect,
        transformRef.current,
        ambientRef.current?.parallax
      );
      const now = performance.now();
      const currentScene = sceneRef.current;

      // 0. Priority: Tap the waving Santa at bottom-left -> joyful hop, repeat "Ho ho ho!", sparkles & bonus gift!
      if (ambientRef.current) {
        const santaTap = tryTapWavingSanta(ambientRef.current, localX, localY, now);
        if (santaTap) {
          const santaStagePos = clientToStage(
            rect.left + santaTap.x,
            rect.top + santaTap.y,
            rect,
            transformRef.current,
            ambientRef.current.parallax
          );
          spawnSparkles(ambientRef.current, santaStagePos.x, santaStagePos.y - 12, 18, now, '#ffe892');

          if (santaTap.retriggeredLaugh) {
            soundEngine.playSantaLaugh();
            discoverSecret('santa-laugh');

            const existingSantaGifts = currentScene.gifts.filter((g) => g.isSantaSurprise);

            // Conjure Santa's extra-large animated golden wiggle gift prominently beside the tree
            if (existingSantaGifts.length < 2 && currentScene.gifts.length < 14) {
              const firstSide = existingSantaGifts.length === 0 ? 1 : existingSantaGifts[0].x > 200 ? -1 : 1;
              const targetX = 200 + firstSide * (84 + Math.random() * 26);
              const targetY = 582 + Math.random() * 34;
              const pos = clampGiftPosition(targetX, targetY);
              const width = 52;
              const height = 44;
              const id = `santa-gift-${now}-${Math.random().toString(36).slice(2, 7)}`;

              const bonusGift: PlacedGift = {
                id,
                x: pos.x,
                y: pos.y,
                width,
                height,
                boxColor: '#dfb147',
                ribbonColor: '#b91c2e',
                pattern: 'stars',
                placedAt: now,
                isSantaSurprise: true,
                surpriseToy: existingSantaGifts.length % 2 === 0 ? 'gingerbread' : 'teddy',
              };

              setScene((prev) => ({
                ...prev,
                gifts: [...prev.gifts, bonusGift],
              }));
              spawnSparkles(ambientRef.current, pos.x, pos.y - height * 0.45, 18, now, '#fff1b5');
              showToast(tRef.current.toasts.santaWiggleGift, 3400);
            } else {
              showToast(tRef.current.toasts.santaHoHoHo);
            }
          }
          return;
        }

        // 0a. Priority: Tap the cheeky snowman -> throws a snowball straight toward the screen!
        if (tryTapSnowballSnowman(ambientRef.current, x, y, transformRef.current, now)) {
          soundEngine.playSnowballThrow();
          discoverSecret('snowball-snowman');
          return;
        }
      }

      // 0a. Priority: Catch a golden shooting star gliding across the night sky
      if (ambientRef.current) {
        const caughtStar = tryCatchShootingStarAtPoint(
          ambientRef.current,
          localX,
          localY,
          transformRef.current,
          now
        );
        if (caughtStar) {
          discoverSecret('shooting-star');
          soundEngine.playShootingStarWish();
          const wishes = tRef.current.shootingStarWishes;
          const wish = wishes[wishIndexRef.current % wishes.length];
          wishIndexRef.current += 1;
          showFestiveBanner(wish);
          return;
        }
      }

      // 0b. Priority: Crescent Moon 3-Stage Sky Cycle: Leichter Schnee -> Intensiver Schnee -> Polarlicht
      const moon = getMoonScreenMetrics(transformRef.current, ambientRef.current?.parallax);
      if (Math.hypot(localX - moon.x, localY - moon.y) <= moon.hitRadius) {
        const nextSkyMode: SkyMode =
          currentScene.skyMode === 'light-snow'
            ? 'heavy-snow'
            : currentScene.skyMode === 'heavy-snow'
              ? 'aurora'
              : 'light-snow';

        setScene((prev) => ({
          ...prev,
          skyMode: nextSkyMode,
          moonFlashAt: now,
        }));
        soundEngine.playMoonSnowToggle(nextSkyMode);
        if (nextSkyMode === 'aurora') {
          discoverSecret('moon-aurora');
          showToast(tRef.current.toasts.skyAurora);
        } else if (nextSkyMode === 'heavy-snow') {
          showToast(tRef.current.toasts.skyHeavySnow);
        } else {
          showToast(tRef.current.toasts.skyLightSnow);
        }

        if (ambientRef.current) {
          const moonStagePos = clientToStage(
            rect.left + moon.x,
            rect.top + moon.y,
            rect,
            transformRef.current,
            ambientRef.current.parallax
          );
          spawnSparkles(
            ambientRef.current,
            moonStagePos.x,
            moonStagePos.y,
            nextSkyMode === 'light-snow' ? 10 : 16,
            now,
            nextSkyMode === 'aurora' ? '#8fffe0' : '#c8f4ff'
          );
        }
        return;
      }

      // 1. Priority: Special heirloom greeting gift under the tree
      const sgHalfW = SPECIAL_GIFT.width * 0.5 + SPECIAL_GIFT.hitPadding;
      const sgHalfH = SPECIAL_GIFT.height * 0.5 + SPECIAL_GIFT.hitPadding;
      if (
        Math.abs(x - SPECIAL_GIFT.x) <= sgHalfW &&
        Math.abs(y - SPECIAL_GIFT.y) <= sgHalfH
      ) {
        soundEngine.playOpenLetter();
        if (ambientRef.current) {
          spawnSparkles(ambientRef.current, SPECIAL_GIFT.x, SPECIAL_GIFT.y - 12, 14, now, '#ffea9c');
        }
        setScene((prev) => ({ ...prev, greetingOpened: true }));
        setLetterOpen(true);
        return;
      }

      // 1b. Priority: Tap Santa's living golden wiggle gift -> pops open lid, peeking toy & spraying star rain!
      for (let i = currentScene.gifts.length - 1; i >= 0; i--) {
        const g = currentScene.gifts[i];
        if (!g.isSantaSurprise) continue;
        if (
          Math.abs(x - g.x) <= g.width * 0.5 + 14 &&
          Math.abs(y - g.y) <= g.height * 0.5 + 14
        ) {
          if (!g.openedAt || now - g.openedAt > 650) {
            const toy: 'gingerbread' | 'teddy' = g.surpriseToy ?? 'gingerbread';
            setScene((prev) => ({
              ...prev,
              gifts: prev.gifts.map((item) =>
                item.id === g.id ? { ...item, openedAt: now, surpriseToy: toy } : item
              ),
            }));
            soundEngine.playSantaGiftPop();
            if (ambientRef.current) {
              spawnStarRainFountain(ambientRef.current, g.x, g.y - g.height * 0.42, now);
            }
            showToast(
              toy === 'gingerbread'
                ? tRef.current.toasts.surpriseGingerbread
                : tRef.current.toasts.surpriseTeddy,
              2800
            );
          }
          return;
        }
      }

      // While the tree is burning/charred/restoring or the bulldozer is clearing, block tree & gift interactions
      if (ambientRef.current && isTreeLockedForDecorating(ambientRef.current)) {
        return;
      }

      // 2. Priority: Treetop Star
      const starDist = Math.hypot(x - STAR_POS.x, y - STAR_POS.y);
      if (starDist <= STAR_POS.hitRadius) {
        const nextLit = !currentScene.starLit;
        setScene((prev) => ({
          ...prev,
          starLit: nextLit,
          starChangedAt: now,
        }));
        soundEngine.playStarToggle(nextLit);
        if (nextLit && ambientRef.current) {
          spawnSparkles(ambientRef.current, STAR_POS.x, STAR_POS.y, 18, now, '#fff0b2');
        }
        return;
      }

      // 3. Priority: Any of the 12 Fixed Candles (generous touch radius)
      let closestCandleIdx = -1;
      let closestCandleDist = 26;
      for (let i = 0; i < currentScene.candles.length; i++) {
        const c = currentScene.candles[i];
        const dist = Math.hypot(x - c.x, y - (c.y - 11));
        if (dist < closestCandleDist) {
          closestCandleDist = dist;
          closestCandleIdx = i;
        }
      }

      if (closestCandleIdx !== -1) {
        const target = currentScene.candles[closestCandleIdx];
        const nextLit = !target.lit;
        setScene((prev) => ({
          ...prev,
          candles: prev.candles.map((c, idx) =>
            idx === closestCandleIdx ? { ...c, lit: nextLit, changedAt: now } : c
          ),
        }));

        if (nextLit) {
          soundEngine.playCandleLight(target.freq);
          if (ambientRef.current) {
            spawnSparkles(ambientRef.current, target.x, target.y - 24, 9, now, '#ffe590');
          }

          // Detect lighting candles too fast (5 candles within 2.6 seconds) -> Christmas Tree Fire!
          const recentLights = candleLightTimestampsRef.current.filter((ts) => now - ts <= 2600);
          recentLights.push(now);
          candleLightTimestampsRef.current = recentLights;

          if (
            recentLights.length >= 5 &&
            ambientRef.current &&
            !isResetAnimationActive(ambientRef.current) &&
            !isFireRescueSequenceActive(ambientRef.current)
          ) {
            candleLightTimestampsRef.current = [];
            if (startTreeFireRescue(ambientRef.current, transformRef.current, now)) {
              decorationsLockedRef.current = true;
              setDecorationsLocked(true);
              setActiveTool(null);
              discoverSecret('tree-fire');
              soundEngine.stopGrandAngelChoir(380);
              soundEngine.playTreeFireIgnite();
              showToast(tRef.current.toasts.treeOnFire);
            }
          }
        } else {
          soundEngine.playCandleBlowOut();
          if (ambientRef.current) {
            spawnCandleSmoke(ambientRef.current, target.x, target.y, now);
          }
        }
        return;
      }

      // 3b. Priority: Tap in the snow meadow to the left of the tree -> summon the cheeky snowman!
      if (
        activeTool !== 'gift' &&
        ambientRef.current &&
        x >= -24 &&
        x <= 148 &&
        y >= 515 &&
        y <= 655 &&
        !resolveTreeDecorationPoint(x, y)
      ) {
        const summoned = summonSnowballSnowman(ambientRef.current, now);
        if (summoned) {
          soundEngine.playSnowmanPop();
          spawnSparkles(ambientRef.current, 72, 524, 14, now, '#d8f3ff');
          showToast(tRef.current.toasts.cheekySnowman);
          return;
        }
      }

      // 4. Active tree ornament placement mode (bauble, nature, angel, bow)
      if (
        activeTool === 'bauble' ||
        activeTool === 'nature' ||
        activeTool === 'angel' ||
        activeTool === 'bow'
      ) {
        const branchHit = resolveTreeDecorationPoint(x, y);
        if (!branchHit) {
          showToast(tRef.current.toasts.tapOnTree);
          return;
        }
        const placeX = branchHit.x;
        const placeY = branchHit.y;

        const id = `${activeTool}-${now}-${Math.random().toString(36).slice(2, 7)}`;
        let kind: PlacedOrnament['kind'] = activeTool === 'nature' ? 'pinecone' : activeTool;
        let color = '#c42230';
        let accentColor = '#f3d27a';
        let pattern: PlacedOrnament['pattern'] = 'solid';
        let tilt = 0;

        if (activeTool === 'bauble') {
          const paletteObj =
            BAUBLE_PALETTES.find((p) => p.id === baublePalette) || BAUBLE_PALETTES[0];
          const picked =
            paletteObj.colors[Math.floor(Math.random() * paletteObj.colors.length)];
          color = picked.main;
          accentColor = picked.accent;

          if (baublePalette === 'candy') {
            pattern = 'swirl';
          } else if (baublePalette === 'mix' && Math.random() < 0.3) {
            pattern = 'swirl';
            color = '#c81e2c';
            accentColor = '#fffaf2';
          } else {
            const patterns: Array<PlacedOrnament['pattern']> = ['solid', 'solid', 'stripe', 'star', 'frost'];
            pattern = patterns[Math.floor(Math.random() * patterns.length)];
          }
          soundEngine.playBaublePlace();
        } else if (activeTool === 'nature') {
          const pickedNature: ConcreteNatureVariant =
            natureVariant === 'mix'
              ? CONCRETE_NATURE_VARIANTS[
                  Math.floor(Math.random() * CONCRETE_NATURE_VARIANTS.length)
                ]
              : natureVariant;
          kind = pickedNature;
          if (pickedNature === 'berries') {
            color = '#df1d2b';
            accentColor = '#fff4ee';
            tilt = (Math.random() - 0.5) * 0.44;
          } else if (pickedNature === 'apple') {
            color = '#cf1e2c';
            accentColor = '#2f7a3f';
            tilt = (Math.random() - 0.5) * 0.22;
          } else if (pickedNature === 'acorn') {
            color = '#a3622b';
            accentColor = '#55331d';
            tilt = (Math.random() - 0.5) * 0.36;
          } else {
            color = '#6a3c24';
            accentColor = '#c6986d';
            tilt = (Math.random() - 0.5) * 0.4;
          }
          soundEngine.playNaturePlace(pickedNature);
        } else if (activeTool === 'angel') {
          kind = figureVariant;
          if (figureVariant === 'angel') {
            color = '#f8f0dc';
            accentColor = '#e9c367';
            const existingAngels = currentScene.ornaments.reduce(
              (acc, o) => acc + (o.kind === 'angel' ? 1 : 0),
              0
            );
            if (existingAngels === 2 && !angelChoirSecretRef.current) {
              soundEngine.playGrandAngelChoir();
            } else {
              soundEngine.playAngelPlace();
            }
          } else if (figureVariant === 'snowman') {
            color = '#f4f9fc';
            accentColor = '#e62336';
            tilt = (Math.random() - 0.5) * 0.14;
            soundEngine.playFigurePlace('snowman');
          } else if (figureVariant === 'bear') {
            color = '#b57537';
            accentColor = '#f3cd92';
            tilt = (Math.random() - 0.5) * 0.16;
            soundEngine.playFigurePlace('bear');
          } else {
            color = '#d11423';
            accentColor = '#ffffff';
            tilt = (Math.random() - 0.5) * 0.16;
            soundEngine.playFigurePlace('gnome');
          }
        } else if (activeTool === 'bow') {
          kind = bowVariant;
          if (bowVariant === 'bow') {
            const bowPalette = [
              { main: '#bd2235', accent: '#f0cb70' },
              { main: '#9b1c2c', accent: '#f3d88b' },
              { main: '#c98e2b', accent: '#fff0be' },
            ];
            const chosen = bowPalette[Math.floor(Math.random() * bowPalette.length)];
            color = chosen.main;
            accentColor = chosen.accent;
            soundEngine.playBowPlace();
          } else if (bowVariant === 'star') {
            // Classic festive gold & occasional shimmering silver
            const isSilver = Math.random() < 0.32;
            color = isSilver ? '#e8eef6' : '#f4cf6a';
            accentColor = isSilver ? '#ffffff' : '#fff2be';
            tilt = (Math.random() - 0.5) * 0.24;
            soundEngine.playCharmPlace('star');
          } else if (bowVariant === 'bell') {
            color = '#f2c75a';
            accentColor = '#cf1e31';
            tilt = (Math.random() - 0.5) * 0.18;
            soundEngine.playCharmPlace('bell');
          } else if (bowVariant === 'heart') {
            color = '#cf1e31';
            accentColor = '#f2cf74';
            tilt = (Math.random() - 0.5) * 0.18;
            soundEngine.playCharmPlace('heart');
          } else {
            color = '#d81b2c';
            accentColor = '#fffaf3';
            tilt = (Math.random() - 0.5) * 0.28;
            soundEngine.playCharmPlace('candycane');
          }
        }

        const newOrnament: PlacedOrnament = {
          id,
          kind,
          x: placeX,
          y: placeY,
          color,
          accentColor,
          scale: 0.92 + Math.random() * 0.22,
          placedAt: now,
          swingDir: Math.random() < 0.5 ? -1 : 1,
          tilt,
          pattern,
        };

        setScene((prev) => ({
          ...prev,
          ornaments: [...prev.ornaments, newOrnament],
        }));

        if (ambientRef.current) {
          const sparkleOffsetY = kind === 'bow' ? 0 : 14;
          spawnSparkles(ambientRef.current, placeX, placeY + sparkleOffsetY, 6, now, '#fff1bd');
        }
        return;
      }

      if (activeTool === 'gift') {
        if (!isInGiftZone(x, y) && y < 485) {
          showToast(tRef.current.toasts.tapInSnow);
          return;
        }

        const pos = clampGiftPosition(x, y);
        const style = GIFT_STYLES[Math.floor(Math.random() * GIFT_STYLES.length)];
        const width = 28 + Math.random() * 18;
        const height = 24 + Math.random() * 16;
        const id = `gift-${now}-${Math.random().toString(36).slice(2, 7)}`;

        const newGift: PlacedGift = {
          id,
          x: pos.x,
          y: pos.y,
          width,
          height,
          boxColor: style.boxColor,
          ribbonColor: style.ribbonColor,
          pattern: style.pattern,
          placedAt: now,
        };

        setScene((prev) => ({
          ...prev,
          gifts: [...prev.gifts, newGift],
        }));
        soundEngine.playGiftPlace();

        if (ambientRef.current) {
          spawnSparkles(ambientRef.current, pos.x, pos.y - height * 0.4, 7, now, '#ffe8a3');
        }
        return;
      }

      // 5. No decoration selected: tapping on the tree gently reminds the user to pick an ornament
      if (activeTool === null && resolveTreeDecorationPoint(x, y)) {
        showToast(tRef.current.toasts.selectOrnamentFirst);
      }
    },
    [
      started,
      letterOpen,
      shareModalOpen,
      installModalOpen,
      secretsModalOpen,
      supportModalOpen,
      menuOpen,
      activeTool,
      baublePalette,
      natureVariant,
      figureVariant,
      bowVariant,
      showToast,
      showFestiveBanner,
      discoverSecret,
    ]
  );

  const handleInstallHomeScreen = useCallback(async () => {
    if (isInstallable) {
      const outcome = await promptNativeInstall();
      if (outcome === 'accepted') {
        setInstallModalOpen(false);
        showToast(tRef.current.toasts.installSaving);
        return;
      }
      if (outcome === 'dismissed') {
        return;
      }
    }
    setInstallModalOpen(true);
  }, [isInstallable, promptNativeInstall, showToast]);

  const handleUpdateApp = useCallback(async () => {
    if (isUpdatingApp) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showToast(tRef.current.toasts.offlineUpdate);
      return;
    }

    setMenuOpen(false);
    setIsUpdatingApp(true);
    const startedAt = performance.now();

    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations.map(async (reg) => {
            try {
              await reg.unregister();
            } catch {
              // Ignore individual unregister errors
            }
          })
        );
      }

      if ('caches' in window) {
        const cacheNames = await window.caches.keys();
        await Promise.all(cacheNames.map((name) => window.caches.delete(name)));
      }

      // Force browser HTTP cache to revalidate the entry document before reloading
      await fetch(window.location.href, { cache: 'reload' }).catch(() => {});
    } catch {
      // Proceed to reload even if storage APIs are restricted
    }

    // Ensure the animated update overlay remains visible for 7 seconds before reloading
    const remainingMs = Math.max(0, 7000 - (performance.now() - startedAt));
    if (remainingMs > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, remainingMs));
    }

    window.location.reload();
  }, [isUpdatingApp, showToast]);

  const handleShareOrSave = useCallback(async () => {
    if (isExporting || !ambientRef.current) return;
    setIsExporting(true);

    try {
      const blob = await exportSceneToJpegBlob(sceneRef.current, ambientRef.current);
      const fileName = tRef.current.toasts.photoFileName;
      const file = new File([blob], fileName, { type: 'image/jpeg' });

      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
        const shareData: ShareData = {
          files: [file],
          title: tRef.current.toasts.photoShareTitle,
          text: tRef.current.toasts.photoShareText,
        };
        if (nav.canShare(shareData)) {
          try {
            await nav.share(shareData);
            setIsExporting(false);
            return;
          } catch (err) {
            // If user canceled native share sheet, exit quietly without forcing download
            if (err instanceof Error && err.name === 'AbortError') {
              setIsExporting(false);
              return;
            }
          }
        }
      }

      // Automatic PNG download fallback
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast(tRef.current.toasts.photoSaved(fileName));
    } catch {
      showToast(tRef.current.toasts.photoError);
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, showToast]);

  const hasResettableState = hasAnyResettableItems(scene);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#040a1a]">
      {/* Full-viewport interactive HTML5 Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        aria-label={t.meta.canvasAriaLabel}
        className="block h-full w-full touch-none cursor-pointer"
      />

      {/* Top-left Hamburger Menu */}
      {started && !immersiveFallback && (
        <AppMenu
          open={menuOpen}
          onToggle={() => {
            setMusicMenuOpen(false);
            setMenuOpen((prev) => !prev);
          }}
          onClose={() => setMenuOpen(false)}
          isExporting={isExporting}
          isUpdating={isUpdatingApp}
          showInstallOption={!isInstalled}
          onOpenSupport={() => setSupportModalOpen(true)}
          onShareApp={() => setShareModalOpen(true)}
          onSharePhoto={handleShareOrSave}
          onInstallHomeScreen={handleInstallHomeScreen}
          onUpdateApp={handleUpdateApp}
        />
      )}

      {/* Top-right floating action controls (Secrets Counter, Compact Music Control & Fullscreen) */}
      {started && (
        <div
          className={`pointer-events-none fixed top-0 right-0 flex items-center gap-1.5 sm:gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] ${
            musicMenuOpen ? 'z-50' : 'z-30'
          }`}
        >
          {!immersiveFallback && (
            <button
              type="button"
              onClick={() => {
                setMusicMenuOpen(false);
                setSecretsModalOpen(true);
              }}
              aria-label={t.secrets.buttonAriaLabel(
                discoveredSecrets.length,
                CHRISTMAS_SECRETS.length
              )}
              title={t.secrets.buttonTitle}
              className={`pointer-events-auto flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 shadow-md transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
                discoveredSecrets.length >= CHRISTMAS_SECRETS.length
                  ? 'bg-[#1a2f56]/92 border-[#f2d27d]/65 text-[#fff3ca] shadow-[0_0_12px_rgba(242,210,125,0.28)] hover:bg-[#223c6c]/95'
                  : 'bg-[#0a172e]/90 border-[#e7ca80]/30 text-[#f7ecd5] hover:bg-[#13264a]/95'
              }`}
            >
              <Sparkles className="h-[17px] w-[17px] shrink-0 text-[#eccd7c]" aria-hidden="true" />
              <span className="text-[13px] font-semibold leading-none tabular-nums whitespace-nowrap">
                {discoveredSecrets.length}/{CHRISTMAS_SECRETS.length}
              </span>
            </button>
          )}

          {!immersiveFallback && (
            <MusicPlayerControl
              tracks={BACKGROUND_MUSIC_TRACKS}
              activeTrackIndex={musicState.activeTrackIndex}
              isPlaying={musicState.isPlaying}
              open={musicMenuOpen}
              onToggleOpen={() => {
                setMenuOpen(false);
                setMusicMenuOpen((prev) => !prev);
              }}
              onClose={() => setMusicMenuOpen(false)}
              onTogglePlayPause={handleToggleMusicPlayback}
              onSelectTrack={handleSelectMusicTrack}
              onPreviousTrack={handlePreviousMusicTrack}
              onNextTrack={handleNextMusicTrack}
            />
          )}

          <button
            type="button"
            onClick={() => {
              setMusicMenuOpen(false);
              void handleToggleFullscreen();
            }}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? t.controls.exitFullscreen : t.controls.enterFullscreen}
            title={isFullscreen ? t.controls.exitFullscreen : t.controls.enterFullscreen}
            className={`pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border shadow-md transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
              isFullscreen
                ? 'bg-[#253147]/92 border-[#f2d27d]/65 text-[#fff3ca] shadow-[0_0_12px_rgba(242,210,125,0.3)] hover:bg-[#2f3e59]/95'
                : 'bg-[#0a172e]/90 border-[#e7ca80]/30 text-[#f7ecd5] hover:bg-[#13264a]/95'
            }`}
          >
            {isFullscreen ? (
              <Minimize className="h-[19px] w-[19px]" />
            ) : (
              <Maximize className="h-[19px] w-[19px]" />
            )}
          </button>
        </div>
      )}

      {/* Brief subtle feedback toast (original top position; hidden when menu or song popover is open) */}
      {toastMessage && !menuOpen && !musicMenuOpen && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed left-1/2 top-[max(4.4rem,calc(env(safe-area-inset-top)+3.6rem))] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl bg-[#0b1830]/95 border border-[#e7ca80]/32 px-4 py-2 text-center text-[13px] font-medium leading-snug text-[#f8f0df] shadow-lg ${
            letterOpen ||
            shareModalOpen ||
            installModalOpen ||
            secretsModalOpen ||
            supportModalOpen
              ? 'z-[60]'
              : 'z-40'
          }`}
        >
          {toastMessage}
        </div>
      )}

      {/* Centered festive ribbon banner for magical moments */}
      {festiveBanner && (
        <Suspense fallback={null}>
          <FestiveBanner key={festiveBanner.id} message={festiveBanner.message} />
        </Suspense>
      )}

      {/* Slim Decoration Toolbar (bottom in portrait, vertical right edge in landscape) */}
      {started && !immersiveFallback && (
        <DecorationBar
          activeTool={activeTool}
          baublePalette={baublePalette}
          natureVariant={natureVariant}
          figureVariant={figureVariant}
          bowVariant={bowVariant}
          garlandStyle={scene.garlandStyle}
          canReset={hasResettableState}
          vertical={isLandscape}
          disabled={decorationsLocked}
          paused={
            letterOpen ||
            shareModalOpen ||
            installModalOpen ||
            secretsModalOpen ||
            supportModalOpen ||
            menuOpen ||
            musicMenuOpen
          }
          onSelectTool={setActiveTool}
          onSelectBaublePalette={setBaublePalette}
          onSelectNatureVariant={setNatureVariant}
          onSelectFigureVariant={setFigureVariant}
          onSelectBowVariant={setBowVariant}
          onCycleGarland={handleCycleGarland}
          onMagicTree={handleMagicTree}
          onReset={handleTrashReset}
        />
      )}

      {/* Start Screen Welcome Card */}
      {!started && <WelcomeOverlay senderName={senderName} onOpen={handleOpenGreetingCard} />}

      {/* Personal Christmas Greeting Letter Overlay */}
      {letterOpen && (
        <Suspense fallback={null}>
          <GreetingLetterModal
            open={letterOpen}
            senderName={senderName}
            onClose={() => setLetterOpen(false)}
          />
        </Suspense>
      )}

      {/* Forward / Personalize Greeting Link Modal */}
      {shareModalOpen && (
        <Suspense fallback={null}>
          <ShareGreetingModal
            open={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            onNotify={showToast}
          />
        </Suspense>
      )}

      {/* Christmas Secrets Explorer Modal */}
      {secretsModalOpen && (
        <Suspense fallback={null}>
          <SecretsModal
            open={secretsModalOpen}
            discovered={discoveredSecrets}
            onClose={() => setSecretsModalOpen(false)}
            onResetSecrets={handleResetSecrets}
          />
        </Suspense>
      )}

      {/* Add to Home Screen Guide / Install Modal */}
      {installModalOpen && (
        <Suspense fallback={null}>
          <InstallHomeScreenModal
            open={installModalOpen}
            isIOS={isIOS}
            isAndroid={isAndroid}
            isInstallable={isInstallable}
            onNativeInstall={handleInstallHomeScreen}
            onClose={() => setInstallModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Developer Thank-You / PayPal Support Modal */}
      {supportModalOpen && (
        <Suspense fallback={null}>
          <SupportModal
            open={supportModalOpen}
            onClose={() => setSupportModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Automatic New-Version Notification Banner */}
      {availableVersion &&
        !isUpdatingApp &&
        !menuOpen &&
        !musicMenuOpen &&
        !letterOpen &&
        !shareModalOpen &&
        !installModalOpen &&
        !secretsModalOpen &&
        !supportModalOpen && (
          <Suspense fallback={null}>
            <UpdateAvailableBanner
              version={availableVersion}
              onUpdateNow={handleUpdateApp}
              onDismiss={dismissUpdate}
            />
          </Suspense>
        )}

      {/* Full-screen Animated Updating Overlay (for both auto-prompt and menu updates) */}
      {isUpdatingApp && (
        <Suspense fallback={null}>
          <AppUpdatingOverlay open={isUpdatingApp} />
        </Suspense>
      )}
    </main>
  );
}
