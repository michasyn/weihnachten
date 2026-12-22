import { SecretId } from '../secrets';
import { BaublePaletteId, BowVariant, FigureVariant, GarlandStyle, NatureVariant } from '../types';

export type LanguageCode = 'de' | 'en' | 'es' | 'fr' | 'it' | 'pl' | 'ru';
export type LanguagePreference = 'auto' | LanguageCode;

export interface LanguageOption {
  code: LanguageCode;
  nativeName: string;
  shortCode: string;
}

export interface SecretTranslation {
  title: string;
  discoveredText: string;
  hint: string;
}

export interface CountdownCopy {
  christmasEveHeadline: string;
  christmasEveDetail: string;
  christmasDaysHeadline: string;
  christmasDaysDetail: string;
  formatDaysHeadline: (days: number) => string;
  formatDaysDetail: (hours: number, minutes: number) => string;
  formatHoursHeadline: (hours: number, minutes: number) => string;
  hoursDetail: string;
}

export interface TranslationDictionary {
  meta: {
    pageTitle: string;
    pageDescription: string;
    appName: string;
    shortAppName: string;
    canvasAriaLabel: string;
  };
  welcome: {
    greetingFrom: (senderName: string) => string;
    title: string;
    intro: string;
    startButton: string;
  };
  letter: {
    closeAriaLabel: string;
    title: string;
    paragraphs: readonly string[];
    closing: (senderName: string) => string;
    closeButton: string;
  };
  menu: {
    openAriaLabel: string;
    closeAriaLabel: string;
    mainMenuAriaLabel: string;
    shareApp: string;
    sharePhoto: string;
    installHomeScreen: string;
    supportThankYou: string;
    updateApp: string;
    language: string;
    languageAuto: string;
    languageAutoShort: (detectedShort: string) => string;
    countdownTitle: string;
    appInfoTitle: string;
    version: (version: string) => string;
  };
  countdown: CountdownCopy;
  secrets: {
    buttonAriaLabel: (count: number, total: number) => string;
    buttonTitle: string;
    modalTitle: string;
    allDiscovered: string;
    progress: (count: number, total: number) => string;
    closeAriaLabel: string;
    lockedTitle: (index: number) => string;
    hintPrefix: (hint: string) => string;
    resetButton: string;
    resetConfirmPrompt: string;
    resetConfirmButton: string;
    resetCancelButton: string;
    items: Record<SecretId, SecretTranslation>;
  };
  share: {
    closeAriaLabel: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    defaultPreviewName: string;
    previewLabel: string;
    previewFromPrefix: string;
    previewClosingPrefix: string;
    shareLinkButton: string;
    copyLinkButton: string;
    linkCopiedButton: string;
    copyPersonalLinkButton: string;
    nativeShareTitle: (name: string) => string;
    nativeShareText: (name: string) => string;
    toastCopied: string;
    toastCopyFailed: string;
  };
  install: {
    closeAriaLabel: string;
    iconAlt: string;
    title: string;
    subtitle: string;
    nativeInstallButton: string;
    iosStep1Before: string;
    iosStep1ShareLabel: string;
    iosStep1After: string;
    iosStep2Before: string;
    iosStep2ActionLabel: string;
    iosStep2After: string;
    iosStep3Before: string;
    iosStep3AddLabel: string;
    iosStep3After: string;
    otherStep1Before: string;
    otherStep1MenuLabel: string;
    otherStep1AndroidAfter: string;
    otherStep1DesktopAfter: string;
    otherStep2Before: string;
    otherStep2AddLabel: string;
    otherStep2Or: string;
    otherStep2InstallLabel: string;
    otherStep2After: string;
    otherStep3Before: string;
    otherStep3ConfirmLabel: string;
    otherStep3After: string;
    gotItButton: string;
  };
  support: {
    closeAriaLabel: string;
    title: string;
    description: string;
    sendAmountAriaLabel: (label: string) => string;
    otherAmount: string;
    secureViaPayPal: string;
  };
  toolbar: {
    navAriaLabel: string;
    baubles: string;
    nature: string;
    angel: string;
    bows: string;
    gifts: string;
    magicTree: string;
    resetTree: string;
    baubleStyleAriaLabel: string;
    natureStyleAriaLabel: string;
    figureStyleAriaLabel: string;
    bowStyleAriaLabel: string;
    garlandLabels: Record<GarlandStyle, string>;
    baublePalettes: Record<BaublePaletteId, string>;
    natureOptions: Record<NatureVariant, string>;
    figureOptions: Record<FigureVariant, string>;
    bowOptions: Record<BowVariant, string>;
  };
  controls: {
    musicGroupAriaLabel: string;
    musicMenuTitle: string;
    openMusicMenu: string;
    closeMusicMenu: string;
    previousTrack: string;
    nextTrack: string;
    pauseMusic: string;
    playMusic: string;
    pauseTrack: (label: string) => string;
    playTrack: (label: string) => string;
    exitFullscreen: string;
    enterFullscreen: string;
  };
  magicTreeThemes: readonly [string, string, string, string, string, string];
  shootingStarWishes: readonly [string, string, string, string];
  banners: {
    allLights: string;
    angelChoir: string;
    sleighFlyby: string;
  };
  toasts: {
    fullscreenActivated: string;
    musicPaused: string;
    magicTreeApplied: (style: string) => string;
    treeClearing: string;
    treeReset: string;
    secretsReset: string;
    shakeToResetMobile: string;
    shakeToResetDesktop: string;
    santaWiggleGift: string;
    santaHoHoHo: string;
    skyAurora: string;
    skyHeavySnow: string;
    skyLightSnow: string;
    surpriseGingerbread: string;
    surpriseTeddy: string;
    treeOnFire: string;
    cheekySnowman: string;
    tapOnTree: string;
    tapInSnow: string;
    selectOrnamentFirst: string;
    installSaving: string;
    offlineUpdate: string;
    updatingApp: string;
    photoShareTitle: string;
    photoShareText: string;
    photoFileName: string;
    photoSaved: (fileName: string) => string;
    photoError: string;
  };
  update: {
    availableTitle: string;
    availableSubtitle: (version: string) => string;
    updateNow: string;
    later: string;
    updatingTitle: string;
    updatingSubtitle: string;
  };
}
