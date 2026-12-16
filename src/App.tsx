import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Maximize,
  Minimize,
  Music,
  Music2,
  Music4,
  RotateCcw,
  Share2,
  Trash2,
} from 'lucide-react';
import { MusicPlaybackState, soundEngine } from './audio/soundEngine';
import { BACKGROUND_MUSIC_TRACKS, getSenderNameFromUrl } from './greetingConfig';
import { DecorationBar } from './components/DecorationBar';
import { FestiveBanner } from './components/FestiveBanner';
import { GreetingLetterModal } from './components/GreetingLetterModal';
import { ShareGreetingModal } from './components/ShareGreetingModal';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import {
  clientToStage,
  computeStageTransform,
  createAmbientState,
  exportSceneToPngBlob,
  getMoonScreenMetrics,
  renderChristmasScene,
  RendererAmbientState,
  spawnCandleSmoke,
  spawnSparkles,
  StageTransform,
  stepAmbient,
  triggerAngelVeil,
  triggerMeteorShower,
  triggerSleighFlyby,
  tryCatchShootingStarAtPoint,
} from './scene/christmasRenderer';
import { ParallaxController } from './scene/parallaxController';
import { resolveTreeDecorationPoint } from './scene/realisticTreeCache';
import {
  BAUBLE_PALETTES,
  clampGiftPosition,
  createInitialCandles,
  GIFT_STYLES,
  isInGiftZone,
  SPECIAL_GIFT,
  STAR_POS,
} from './scene/treeData';
import {
  BaublePaletteId,
  DecorationTool,
  GarlandStyle,
  NatureVariant,
  PlacedGift,
  PlacedOrnament,
  SceneState,
  UndoEntry,
} from './types';

const SHOOTING_STAR_WISHES = [
  'Sternschnuppe gefangen – wünsch dir etwas!',
  'Ein Weihnachtswunsch leuchtet am Himmel',
  'Sternenzauber legt sich über den Baum',
  'Möge dein Wunsch in Erfüllung gehen',
];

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
    heavySnow: false,
    moonFlashAt: 0,
  };
}

export default function App() {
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
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(() =>
    Boolean(getNativeFullscreenElement())
  );
  const [immersiveFallback, setImmersiveFallback] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [festiveBanner, setFestiveBanner] = useState<{ id: number; message: string } | null>(null);

  const [activeTool, setActiveTool] = useState<DecorationTool>(null);
  const [baublePalette, setBaublePalette] = useState<BaublePaletteId>('mix');
  const [natureVariant, setNatureVariant] = useState<NatureVariant>('pinecone');
  const [scene, setScene] = useState<SceneState>(createInitialScene);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);

  // Mirror latest scene & started state into refs for zero-overhead Canvas loop
  const sceneRef = useRef<SceneState>(scene);
  sceneRef.current = scene;
  const startedRef = useRef<boolean>(started);
  startedRef.current = started;
  const immersiveFallbackRef = useRef<boolean>(immersiveFallback);
  immersiveFallbackRef.current = immersiveFallback;
  const resizeCanvasRef = useRef<(() => void) | null>(null);

  // Track festive discovery secrets so each unfolds cleanly at the right moment
  const allLightsSecretRef = useRef(false);
  const angelChoirSecretRef = useRef(false);
  const sleighSecretRef = useRef(false);
  const wishIndexRef = useRef(0);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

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
    };
  }, []);

  // Watch scene state for the 3 festive discovery secrets (all lights, 3 angels, full tree)
  useEffect(() => {
    if (!started || !ambientRef.current) return;
    const now = performance.now();

    // 1. All 12 candles + treetop star lit -> festive meteor shower + aurora glow
    const litCount = scene.candles.reduce((acc, c) => acc + (c.lit ? 1 : 0), 0);
    const allLit = scene.starLit && litCount === scene.candles.length;
    let finaleTimer: number | null = null;
    if (allLit && !allLightsSecretRef.current) {
      allLightsSecretRef.current = true;
      triggerMeteorShower(ambientRef.current.magic, now);
      spawnSparkles(ambientRef.current, STAR_POS.x, STAR_POS.y, 20, now, '#fff4bf');
      finaleTimer = window.setTimeout(() => {
        soundEngine.playAllLightsFinale();
      }, 180);
      showFestiveBanner('Heiligabend-Glanz – alle Lichter erstrahlen!');
    } else if (litCount < scene.candles.length - 1) {
      allLightsSecretRef.current = false;
    }

    // 2. Three or more angels on the tree -> golden crown halo veil (grand choir plays on placement)
    const angelCount = scene.ornaments.reduce((acc, o) => acc + (o.kind === 'angel' ? 1 : 0), 0);
    if (angelCount >= 3 && !angelChoirSecretRef.current) {
      angelChoirSecretRef.current = true;
      triggerAngelVeil(ambientRef.current.magic, now);
      showFestiveBanner('Ein himmlischer Engelschor erklingt!');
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

    if (isFullyDecorated && !sleighSecretRef.current) {
      sleighSecretRef.current = true;
      triggerSleighFlyby(ambientRef.current.magic, now);
      soundEngine.playSleighFlyby();
      showFestiveBanner('Schau zum Mond – der Weihnachtsschlitten fliegt vorbei!');
    }

    return () => {
      if (finaleTimer !== null) {
        window.clearTimeout(finaleTimer);
      }
    };
  }, [scene, started, showFestiveBanner]);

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

    const parallaxController = new ParallaxController(prefersReducedMotion);
    parallaxController.start();
    parallaxRef.current = parallaxController;

    const MIN_FRAME_MS = prefersReducedMotion ? 100 : 30;
    let rafId = 0;
    let lastRenderTime = 0;
    let needsImmediateRender = true;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Reserve bottom space for the slim decoration bar on portrait & desktop
      const bottomReserve = immersiveFallbackRef.current ? 16 : height < 660 ? 74 : 84;
      const topReserve = 14;
      transformRef.current = computeStageTransform(width, height, bottomReserve, topReserve);
      needsImmediateRender = true;
    };

    resizeCanvasRef.current = resizeCanvas;
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', resizeCanvas);

    const frame = () => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const now = performance.now();
      if (!needsImmediateRender && now - lastRenderTime < MIN_FRAME_MS) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }

      needsImmediateRender = false;
      lastRenderTime = now;

      const ambient = ambientRef.current!;
      const targetParallax = parallaxController.getTarget();
      ambient.parallax.targetX = targetParallax.x;
      ambient.parallax.targetY = targetParallax.y;
      stepAmbient(ambient, sceneRef.current, now, prefersReducedMotion, startedRef.current);
      renderChristmasScene(ctx, sceneRef.current, ambient, transformRef.current, now);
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
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('orientationchange', resizeCanvas);
      resizeCanvasRef.current = null;
      parallaxController.dispose();
      parallaxRef.current = null;
    };
  }, []);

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
    showToast('Vollbild-Ansicht aktiviert');
  }, [showToast]);

  const handleOpenGreetingCard = useCallback(() => {
    soundEngine.unlockAndStartMusic();
    parallaxRef.current?.requestMobileSensorPermission();
    setStarted(true);
  }, []);

  const handleSelectMusicTrack = useCallback(
    (trackIndex: number) => {
      const nextState = soundEngine.selectTrack(trackIndex);
      const track = BACKGROUND_MUSIC_TRACKS[trackIndex];
      if (nextState.isPlaying && track) {
        showToast(track.label);
      } else {
        showToast('Musik pausiert');
      }
    },
    [showToast]
  );

  const handleCycleGarland = useCallback(() => {
    const now = performance.now();
    const prevStyle = sceneRef.current.garlandStyle;
    const nextStyle = ((prevStyle + 1) % 4) as GarlandStyle;

    setScene((prev) => ({
      ...prev,
      garlandStyle: nextStyle,
      garlandChangedAt: now,
    }));
    setUndoStack((prev) => [...prev, { type: 'garland', previousStyle: prevStyle }]);
    soundEngine.playGarlandCycle(nextStyle > 0);

    if (nextStyle > 0 && ambientRef.current) {
      spawnSparkles(ambientRef.current, 200, 315, 10, now, '#ffe9a8');
    }
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prevStack) => {
      if (prevStack.length === 0) return prevStack;
      const last = prevStack[prevStack.length - 1];
      const nextStack = prevStack.slice(0, -1);

      if (last.type === 'ornament') {
        setScene((prev) => ({
          ...prev,
          ornaments: prev.ornaments.filter((o) => o.id !== last.id),
        }));
      } else if (last.type === 'gift') {
        setScene((prev) => ({
          ...prev,
          gifts: prev.gifts.filter((g) => g.id !== last.id),
        }));
      } else if (last.type === 'garland') {
        setScene((prev) => ({
          ...prev,
          garlandStyle: last.previousStyle,
          garlandChangedAt: performance.now(),
        }));
      }

      return nextStack;
    });
  }, []);

  const handleConfirmReset = useCallback(() => {
    const now = performance.now();
    setScene((prev) => ({
      ...prev,
      candles: prev.candles.map((c) => (c.lit ? { ...c, lit: false, changedAt: now } : c)),
      starLit: false,
      starChangedAt: prev.starLit ? now : prev.starChangedAt,
      ornaments: [],
      gifts: [],
      garlandStyle: 0,
      garlandChangedAt: now,
      heavySnow: false,
    }));
    setUndoStack([]);
    allLightsSecretRef.current = false;
    angelChoirSecretRef.current = false;
    sleighSecretRef.current = false;
    if (ambientRef.current) {
      ambientRef.current.magic.auroraSurgeUntil = 0;
    }
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setFestiveBanner(null);
    setResetConfirmOpen(false);
    showToast('Weihnachtsbaum zurückgesetzt');
  }, [showToast]);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!started || letterOpen || resetConfirmOpen || shareModalOpen) return;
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
          soundEngine.playShootingStarWish();
          const wish = SHOOTING_STAR_WISHES[wishIndexRef.current % SHOOTING_STAR_WISHES.length];
          wishIndexRef.current += 1;
          showFestiveBanner(wish);
          return;
        }
      }

      // 0b. Priority: Crescent Moon Snowfall Toggle (works even while a decoration tool is active)
      const moon = getMoonScreenMetrics(transformRef.current, ambientRef.current?.parallax);
      if (Math.hypot(localX - moon.x, localY - moon.y) <= moon.hitRadius) {
        const nextHeavySnow = !currentScene.heavySnow;
        setScene((prev) => ({
          ...prev,
          heavySnow: nextHeavySnow,
          moonFlashAt: now,
        }));
        soundEngine.playMoonSnowToggle(nextHeavySnow);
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
            nextHeavySnow ? 16 : 10,
            now,
            '#c8f4ff'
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
        } else {
          soundEngine.playCandleBlowOut();
          if (ambientRef.current) {
            spawnCandleSmoke(ambientRef.current, target.x, target.y, now);
          }
        }
        return;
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
          showToast('Tippe direkt auf den Weihnachtsbaum');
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
          kind = natureVariant;
          if (kind === 'berries') {
            color = '#df1d2b';
            accentColor = '#fff4ee';
            tilt = (Math.random() - 0.5) * 0.44;
          } else if (kind === 'apple') {
            color = '#cf1e2c';
            accentColor = '#2f7a3f';
            tilt = (Math.random() - 0.5) * 0.22;
          } else if (kind === 'acorn') {
            color = '#a3622b';
            accentColor = '#55331d';
            tilt = (Math.random() - 0.5) * 0.36;
          } else {
            color = '#6a3c24';
            accentColor = '#c6986d';
            tilt = (Math.random() - 0.5) * 0.4;
          }
          soundEngine.playNaturePlace(kind);
        } else if (activeTool === 'angel') {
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
        } else if (activeTool === 'bow') {
          const bowPalette = [
            { main: '#bd2235', accent: '#f0cb70' },
            { main: '#9b1c2c', accent: '#f3d88b' },
            { main: '#c98e2b', accent: '#fff0be' },
          ];
          const chosen = bowPalette[Math.floor(Math.random() * bowPalette.length)];
          color = chosen.main;
          accentColor = chosen.accent;
          soundEngine.playBowPlace();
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
        setUndoStack((prev) => [...prev, { type: 'ornament', id }]);

        if (ambientRef.current) {
          const sparkleOffsetY = activeTool === 'bow' ? 0 : 14;
          spawnSparkles(ambientRef.current, placeX, placeY + sparkleOffsetY, 6, now, '#fff1bd');
        }
        return;
      }

      if (activeTool === 'gift') {
        if (!isInGiftZone(x, y) && y < 485) {
          showToast('Tippe in den Schnee unter dem Baum');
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
        setUndoStack((prev) => [...prev, { type: 'gift', id }]);
        soundEngine.playGiftPlace();

        if (ambientRef.current) {
          spawnSparkles(ambientRef.current, pos.x, pos.y - height * 0.4, 7, now, '#ffe8a3');
        }
      }
    },
    [
      started,
      letterOpen,
      resetConfirmOpen,
      shareModalOpen,
      activeTool,
      baublePalette,
      natureVariant,
      showToast,
      showFestiveBanner,
    ]
  );

  const handleShareOrSave = useCallback(async () => {
    if (isExporting || !ambientRef.current) return;
    setIsExporting(true);

    try {
      const blob = await exportSceneToPngBlob(sceneRef.current, ambientRef.current);
      const fileName = 'mein-weihnachtsbaum.png';
      const file = new File([blob], fileName, { type: 'image/png' });

      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
        const shareData: ShareData = {
          files: [file],
          title: 'Mein Weihnachtsbaum',
          text: 'Frohe Weihnachten! Schau mal, wie ich meinen Weihnachtsbaum geschmückt habe.',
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
      showToast('Bild als mein-weihnachtsbaum.png gespeichert');
    } catch {
      showToast('Bild konnte nicht erstellt werden');
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, showToast]);

  const hasResettableState =
    scene.ornaments.length > 0 ||
    scene.gifts.length > 0 ||
    scene.garlandStyle > 0 ||
    scene.starLit ||
    scene.heavySnow ||
    scene.candles.some((c) => c.lit);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#040a1a]">
      {/* Full-viewport interactive HTML5 Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        aria-label="Interaktiver Weihnachtsbaum in einer Winterlandschaft"
        className="block h-full w-full touch-none cursor-pointer"
      />

      {/* Top-left floating action controls (Weiterleiten, Screenshot, Undo & Reset) */}
      {started && !immersiveFallback && (
        <div className="pointer-events-none fixed top-0 left-0 z-30 flex items-center gap-1.5 min-[410px]:gap-2 p-2.5 min-[410px]:p-3 pt-[max(0.625rem,env(safe-area-inset-top))] min-[410px]:pt-[max(0.75rem,env(safe-area-inset-top))] pl-[max(0.625rem,env(safe-area-inset-left))] min-[410px]:pl-[max(0.75rem,env(safe-area-inset-left))]">
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            aria-label="Weihnachtsgruß weiterleiten"
            title="Weihnachtsgruß weiterleiten"
            className="pointer-events-auto flex h-[38px] w-[38px] min-[410px]:h-11 min-[410px]:w-11 items-center justify-center rounded-full bg-[#0a172e]/90 border border-[#e7ca80]/30 text-[#f7ecd5] shadow-md transition-transform duration-150 hover:bg-[#13264a]/95 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
          >
            <Share2 className="h-[18px] w-[18px] min-[410px]:h-[19px] min-[410px]:w-[19px]" />
          </button>

          <button
            type="button"
            onClick={handleShareOrSave}
            disabled={isExporting}
            aria-label="Bild speichern oder teilen"
            title="Bild speichern oder teilen"
            className="pointer-events-auto flex h-[38px] w-[38px] min-[410px]:h-11 min-[410px]:w-11 items-center justify-center rounded-full bg-[#0a172e]/90 border border-[#e7ca80]/30 text-[#f7ecd5] shadow-md transition-transform duration-150 hover:bg-[#13264a]/95 active:scale-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
          >
            {isExporting ? (
              <Check className="h-[18px] w-[18px] min-[410px]:h-5 min-[410px]:w-5 text-[#f2d27d]" />
            ) : (
              <Camera className="h-[18px] w-[18px] min-[410px]:h-5 min-[410px]:w-5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            aria-label="Rückgängig"
            title="Rückgängig"
            className="pointer-events-auto flex h-[38px] w-[38px] min-[410px]:h-11 min-[410px]:w-11 items-center justify-center rounded-full bg-[#0a172e]/90 border border-[#e7ca80]/30 text-[#f7ecd5] shadow-md transition-all duration-150 hover:bg-[#13264a]/95 active:scale-95 disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
          >
            <RotateCcw className="h-[17px] w-[17px] min-[410px]:h-[19px] min-[410px]:w-[19px]" />
          </button>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            disabled={!hasResettableState}
            aria-label="Alles zurücksetzen"
            title="Alles zurücksetzen"
            className="pointer-events-auto flex h-[38px] w-[38px] min-[410px]:h-11 min-[410px]:w-11 items-center justify-center rounded-full bg-[#0a172e]/90 border border-[#e7ca80]/30 text-[#f7ecd5] shadow-md transition-all duration-150 hover:bg-[#13264a]/95 active:scale-95 disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
          >
            <Trash2 className="h-[17px] w-[17px] min-[410px]:h-[19px] min-[410px]:w-[19px]" />
          </button>
        </div>
      )}

      {/* Top-right floating action controls (3 Music-Note Track Buttons & Fullscreen) */}
      {started && (
        <div className="pointer-events-none fixed top-0 right-0 z-30 flex items-center gap-1.5 min-[410px]:gap-2 p-2.5 min-[410px]:p-3 pt-[max(0.625rem,env(safe-area-inset-top))] min-[410px]:pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.625rem,env(safe-area-inset-right))] min-[410px]:pr-[max(0.75rem,env(safe-area-inset-right))]">
          {!immersiveFallback && (
            <div
              role="group"
              aria-label="Hintergrundmusik auswählen"
              className="pointer-events-auto flex h-[38px] min-[410px]:h-11 items-center gap-0.5 rounded-full bg-[#0a172e]/90 border border-[#e7ca80]/30 p-[3px] shadow-md"
            >
              {BACKGROUND_MUSIC_TRACKS.map((track, index) => {
                const isActive = musicState.isPlaying && musicState.activeTrackIndex === index;
                const NoteIcon = index === 0 ? Music2 : index === 1 ? Music : Music4;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => handleSelectMusicTrack(index)}
                    aria-pressed={isActive}
                    aria-label={
                      isActive
                        ? `${track.label} pausieren`
                        : `${track.label} abspielen`
                    }
                    title={
                      isActive
                        ? `${track.label} pausieren`
                        : `${track.label} abspielen`
                    }
                    className={`relative flex h-[32px] w-[32px] min-[410px]:h-[38px] min-[410px]:w-[38px] items-center justify-center rounded-full transition-all duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
                      isActive
                        ? 'bg-[#e7ca80]/26 text-[#fff3ca] ring-1 ring-[#f2d27d]/80 shadow-[0_0_12px_rgba(242,210,125,0.35)]'
                        : 'text-[#cfd9eb]/78 hover:bg-white/8 hover:text-[#f8f0df]'
                    }`}
                  >
                    <NoteIcon className="h-[15px] w-[15px] min-[410px]:h-[17px] min-[410px]:w-[17px] -translate-x-[2px] -translate-y-[1px]" />
                    <span
                      className={`absolute right-[4px] bottom-[4px] min-[410px]:right-[6px] min-[410px]:bottom-[5px] text-[9px] min-[410px]:text-[9.5px] font-semibold leading-none tracking-tight ${
                        isActive ? 'text-[#ffe8a3]' : 'text-[#cfd9eb]/80'
                      }`}
                    >
                      {track.id}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? 'Vollbildmodus beenden' : 'Vollbildmodus aktivieren'}
            title={isFullscreen ? 'Vollbildmodus beenden' : 'Vollbildmodus aktivieren'}
            className={`pointer-events-auto flex h-[38px] w-[38px] min-[410px]:h-11 min-[410px]:w-11 items-center justify-center rounded-full border shadow-md transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
              isFullscreen
                ? 'bg-[#253147]/92 border-[#f2d27d]/65 text-[#fff3ca] shadow-[0_0_12px_rgba(242,210,125,0.3)] hover:bg-[#2f3e59]/95'
                : 'bg-[#0a172e]/90 border-[#e7ca80]/30 text-[#f7ecd5] hover:bg-[#13264a]/95'
            }`}
          >
            {isFullscreen ? (
              <Minimize className="h-[17px] w-[17px] min-[410px]:h-[19px] min-[410px]:w-[19px]" />
            ) : (
              <Maximize className="h-[17px] w-[17px] min-[410px]:h-[19px] min-[410px]:w-[19px]" />
            )}
          </button>
        </div>
      )}

      {/* Brief subtle feedback toast (never blocks the tree) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-[max(4.4rem,calc(env(safe-area-inset-top)+3.6rem))] z-40 -translate-x-1/2 rounded-xl bg-[#0b1830]/95 border border-[#e7ca80]/32 px-4 py-2 text-[13px] font-medium text-[#f8f0df] shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}

      {/* Centered festive ribbon banner for magical moments */}
      {festiveBanner && <FestiveBanner key={festiveBanner.id} message={festiveBanner.message} />}

      {/* Slim Bottom Decoration Toolbar */}
      {started && !immersiveFallback && (
        <DecorationBar
          activeTool={activeTool}
          baublePalette={baublePalette}
          natureVariant={natureVariant}
          garlandStyle={scene.garlandStyle}
          paused={letterOpen || resetConfirmOpen || shareModalOpen}
          onSelectTool={setActiveTool}
          onSelectBaublePalette={setBaublePalette}
          onSelectNatureVariant={setNatureVariant}
          onCycleGarland={handleCycleGarland}
        />
      )}

      {/* Start Screen Welcome Card */}
      {!started && <WelcomeOverlay senderName={senderName} onOpen={handleOpenGreetingCard} />}

      {/* Personal Christmas Greeting Letter Overlay */}
      <GreetingLetterModal
        open={letterOpen}
        senderName={senderName}
        onClose={() => setLetterOpen(false)}
      />

      {/* Forward / Personalize Greeting Link Modal */}
      <ShareGreetingModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        onNotify={showToast}
      />

      {/* Gentle inline Reset Confirmation Dialog */}
      {resetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#050c1b]/74"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetConfirmOpen(false);
          }}
        >
          <div className="animate-gentle-fade-up w-full max-w-[320px] rounded-2xl bg-[#0e1e3a]/97 border border-[#e7ca80]/30 p-6 text-center text-[#f7f1e3] shadow-2xl">
            <h2 id="reset-dialog-title" className="font-storybook text-[1.55rem] font-semibold mb-2">
              Alles zurücksetzen?
            </h2>
            <p className="text-[14px] text-[#cfd9eb]/85 mb-6 leading-relaxed">
              Schmuck, Geschenke, Kerzen, der Stern und verstärkter Schneefall werden zurückgesetzt.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#e7ca80]/25 bg-white/6 px-4 py-2 text-[14px] font-medium text-[#e6edf9] transition-colors hover:bg-white/12 cursor-pointer whitespace-nowrap"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="flex-1 min-h-[44px] rounded-xl bg-[#b82839] px-4 py-2 text-[14px] font-medium text-[#fff8f0] transition-colors hover:bg-[#cf3042] cursor-pointer whitespace-nowrap"
              >
                Zurücksetzen
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
