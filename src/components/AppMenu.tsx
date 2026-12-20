import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  ChevronDown,
  Globe,
  Heart,
  Info,
  Menu,
  RefreshCw,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { APP_VERSION } from '../greetingConfig';
import { LANGUAGE_OPTIONS, LanguagePreference, useI18n } from '../i18n';
import { getChristmasCountdown } from '../secrets';

interface AppMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  isExporting: boolean;
  isUpdating: boolean;
  showInstallOption: boolean;
  onOpenSupport: () => void;
  onShareApp: () => void;
  onSharePhoto: () => void;
  onInstallHomeScreen: () => void;
  onUpdateApp: () => void;
}

export const AppMenu: React.FC<AppMenuProps> = ({
  open,
  onToggle,
  onClose,
  isExporting,
  isUpdating,
  showInstallOption,
  onOpenSupport,
  onShareApp,
  onSharePhoto,
  onInstallHomeScreen,
  onUpdateApp,
}) => {
  const { detectedLang, preference, setPreference, t } = useI18n();
  const [languagePickerOpen, setLanguagePickerOpen] = useState(false);
  const [countdown, setCountdown] = useState(() => getChristmasCountdown(new Date(), t.countdown));

  useEffect(() => {
    if (!open) {
      setLanguagePickerOpen(false);
      return;
    }
    setCountdown(getChristmasCountdown(new Date(), t.countdown));
    const timer = window.setInterval(() => {
      setCountdown(getChristmasCountdown(new Date(), t.countdown));
    }, 30000);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, t.countdown]);

  const detectedShort =
    LANGUAGE_OPTIONS.find((opt) => opt.code === detectedLang)?.shortCode ?? 'DE';
  const activeLanguageLabel =
    preference === 'auto'
      ? t.menu.languageAutoShort(detectedShort)
      : LANGUAGE_OPTIONS.find((opt) => opt.code === preference)?.nativeName ?? 'Deutsch';

  const handleSelectLanguage = (nextPref: LanguagePreference) => {
    setPreference(nextPref);
    setLanguagePickerOpen(false);
  };

  return (
    <>
      {/* Transparent backdrop so tapping outside closes the menu without triggering canvas taps */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-[#040a18]/35"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      {/* Top-left Hamburger button */}
      <div className="pointer-events-none fixed top-0 left-0 z-50 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pl-[max(0.75rem,env(safe-area-inset-left))]">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={open ? t.menu.closeAriaLabel : t.menu.openAriaLabel}
          title={open ? t.menu.closeAriaLabel : t.menu.openAriaLabel}
          className={`pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border shadow-md transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
            open
              ? 'bg-[#1a2f56]/96 border-[#f2d27d]/65 text-[#fff3ca] shadow-[0_0_14px_rgba(242,210,125,0.28)]'
              : 'bg-[#0a172e]/90 border-[#e7ca80]/30 text-[#f7ecd5] hover:bg-[#13264a]/95'
          }`}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        {/* Dropdown menu panel */}
        {open && (
          <div
            role="menu"
            aria-label={t.menu.mainMenuAriaLabel}
            className="pointer-events-auto animate-gentle-fade-up mt-2.5 max-h-[calc(100dvh-5.5rem)] w-[282px] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl bg-[#0b1933]/97 border border-[#e7ca80]/32 p-2 text-[#f7f1e3] shadow-[0_20px_50px_rgba(3,8,20,0.75)]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onClose();
                onShareApp();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium text-[#f7f0df] transition-colors hover:bg-white/10 active:bg-white/14 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
            >
              <Share2 className="h-[18px] w-[18px] shrink-0 text-[#eccd7c]" />
              <span>{t.menu.shareApp}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isExporting}
              onClick={() => {
                onClose();
                onSharePhoto();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium text-[#f7f0df] transition-colors hover:bg-white/10 active:bg-white/14 disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
            >
              {isExporting ? (
                <Check className="h-[18px] w-[18px] shrink-0 text-[#f2d27d]" />
              ) : (
                <Camera className="h-[18px] w-[18px] shrink-0 text-[#eccd7c]" />
              )}
              <span>{t.menu.sharePhoto}</span>
            </button>

            {showInstallOption && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClose();
                  onInstallHomeScreen();
                }}
                className="flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium text-[#f7f0df] transition-colors hover:bg-white/10 active:bg-white/14 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
              >
                <Smartphone className="h-[18px] w-[18px] shrink-0 text-[#eccd7c]" />
                <span>{t.menu.installHomeScreen}</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onClose();
                onOpenSupport();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium text-[#f7f0df] transition-colors hover:bg-white/10 active:bg-white/14 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
            >
              <Heart className="h-[18px] w-[18px] shrink-0 text-[#eccd7c]" />
              <span>{t.menu.supportThankYou}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isUpdating}
              onClick={() => {
                onClose();
                onUpdateApp();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium text-[#f7f0df] transition-colors hover:bg-white/10 active:bg-white/14 disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
            >
              <RefreshCw
                className={`h-[18px] w-[18px] shrink-0 text-[#eccd7c] ${isUpdating ? 'animate-spin' : ''}`}
              />
              <span>{t.menu.updateApp}</span>
            </button>

            {/* Language Switcher */}
            <button
              type="button"
              role="menuitem"
              aria-expanded={languagePickerOpen}
              onClick={() => setLanguagePickerOpen((prev) => !prev)}
              className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium text-[#f7f0df] transition-colors hover:bg-white/10 active:bg-white/14 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Globe className="h-[18px] w-[18px] shrink-0 text-[#eccd7c]" />
                <span className="truncate">{t.menu.language}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[12.5px] font-normal text-[#e8cb82]/90">
                <span className="whitespace-nowrap">{activeLanguageLabel}</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    languagePickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            {languagePickerOpen && (
              <div
                role="radiogroup"
                aria-label={t.menu.language}
                className="mt-1 mb-1 grid grid-cols-2 gap-1.5 rounded-xl bg-[#071226]/90 border border-[#e7ca80]/20 p-1.5"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={preference === 'auto'}
                  onClick={() => handleSelectLanguage('auto')}
                  className={`flex min-h-[38px] items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
                    preference === 'auto'
                      ? 'bg-[#f1cf79]/20 font-semibold text-[#fff3cc] ring-1 ring-[#f1cf79]/50'
                      : 'text-[#d9e3f4]/88 hover:bg-white/8'
                  }`}
                >
                  <span className="truncate">{t.menu.languageAutoShort(detectedShort)}</span>
                  {preference === 'auto' && <Check className="h-3.5 w-3.5 shrink-0 text-[#f2d27d]" />}
                </button>

                {LANGUAGE_OPTIONS.map((option) => {
                  const selected = preference === option.code;
                  return (
                    <button
                      key={option.code}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectLanguage(option.code)}
                      className={`flex min-h-[38px] items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
                        selected
                          ? 'bg-[#f1cf79]/20 font-semibold text-[#fff3cc] ring-1 ring-[#f1cf79]/50'
                          : 'text-[#d9e3f4]/88 hover:bg-white/8'
                      }`}
                    >
                      <span className="truncate">{option.nativeName}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#f2d27d]" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Christmas Countdown */}
            <div className="my-1.5 border-t border-[#e7ca80]/18" />

            <div className="flex items-start gap-3 rounded-xl bg-[#f1cf79]/[0.07] border border-[#e7ca80]/20 px-3 py-2.5">
              <Calendar className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#f2d27d]" />
              <div className="min-w-0 leading-snug">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#e8cb82]/85 mb-0.5">
                  {t.menu.countdownTitle}
                </p>
                <p className="text-[14px] font-semibold text-[#fff3cc]">
                  {countdown.headline}
                </p>
                <p className="text-[12px] text-[#cfd9eb]/85">
                  {countdown.detail}
                </p>
              </div>
            </div>

            {/* Divider & App info */}
            <div className="my-1.5 border-t border-[#e7ca80]/18" />

            <div className="flex items-start gap-3 rounded-xl px-3 py-2 text-[#cfd9eb]/85">
              <Info className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#e8cb82]/80" />
              <div className="min-w-0 leading-snug">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#e8cb82]/80 mb-0.5">
                  {t.menu.appInfoTitle}
                </p>
                <p className="text-[13px] font-medium text-[#f5ecd9]">
                  {t.meta.appName}
                </p>
                <p className="text-[12px] text-[#c7d4ea]/85">
                  {t.menu.version(APP_VERSION)}
                </p>
                <p className="text-[12px] text-[#c7d4ea]/75">
                  © 2026 VIBESYSTEMS Michael Plein
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
