import React, { useEffect } from 'react';
import { MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface InstallHomeScreenModalProps {
  open: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInstallable: boolean;
  onNativeInstall: () => void;
  onClose: () => void;
}

export const InstallHomeScreenModal: React.FC<InstallHomeScreenModalProps> = ({
  open,
  isIOS,
  isAndroid,
  isInstallable,
  onNativeInstall,
  onClose,
}) => {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030916]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-homescreen-title"
      onClick={onClose}
    >
      <div
        className="animate-gentle-fade-up relative max-h-[calc(100dvh-2rem)] w-full max-w-[390px] overflow-y-auto rounded-[24px] bg-[#0c1b36] border border-[#e7ca80]/38 p-6 text-[#f7f1e3] shadow-[0_24px_70px_rgba(2,7,18,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.install.closeAriaLabel}
          className="absolute top-3.5 right-3.5 flex h-10 w-10 items-center justify-center rounded-full text-[#d8e1f0]/75 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header with bespoke App Icon preview */}
        <div className="flex flex-col items-center text-center mb-5">
          <div className="relative mb-3 rounded-[20px] p-1 bg-[#14284c] border border-[#f2d27d]/45 shadow-[0_10px_28px_rgba(3,9,22,0.7)]">
            <img
              src="./pwa-192x192.png"
              alt={t.install.iconAlt}
              width={72}
              height={72}
              referrerPolicy="no-referrer"
              className="block h-[72px] w-[72px] rounded-[16px] object-cover"
            />
          </div>
          <span className="text-[11px] font-medium text-[#d3deef]/80 tracking-wide mb-2">
            {t.meta.shortAppName}
          </span>
          <h2
            id="install-homescreen-title"
            className="font-serif-festive text-[25px] leading-tight font-semibold text-[#fbf3df] [text-wrap:balance]"
          >
            {t.install.title}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#cfd9eb]/85">
            {t.install.subtitle}
          </p>
        </div>

        {isInstallable ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={onNativeInstall}
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#f3d888] to-[#cca043] px-4 py-2.5 text-[15px] font-semibold text-[#1b1204] shadow-[0_6px_18px_rgba(232,191,92,0.35)] transition-transform active:scale-[0.98] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-[#fff0be] cursor-pointer"
            >
              <Smartphone className="h-[18px] w-[18px] shrink-0" />
              <span>{t.install.nativeInstallButton}</span>
            </button>
          </div>
        ) : isIOS ? (
          <ol className="space-y-3 text-[13.5px] leading-snug text-[#eef3fb]">
            <li className="flex items-start gap-3 rounded-xl bg-[#081327]/90 border border-[#e7ca80]/18 px-3.5 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e7ca80]/20 text-[12px] font-semibold text-[#f5d98a]">
                1
              </span>
              <span className="pt-0.5">
                {t.install.iosStep1Before}{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-[#f7dfa0]">
                  <Share className="inline h-3.5 w-3.5" />
                  {t.install.iosStep1ShareLabel}
                </span>
                {t.install.iosStep1After.startsWith('-') || t.install.iosStep1After.startsWith('.')
                  ? t.install.iosStep1After
                  : ` ${t.install.iosStep1After}`}
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-[#081327]/90 border border-[#e7ca80]/18 px-3.5 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e7ca80]/20 text-[12px] font-semibold text-[#f5d98a]">
                2
              </span>
              <span className="pt-0.5">
                {t.install.iosStep2Before}{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-[#f7dfa0]">
                  <PlusSquare className="inline h-3.5 w-3.5" />
                  {t.install.iosStep2ActionLabel}
                </span>
                {t.install.iosStep2After}
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-[#081327]/90 border border-[#e7ca80]/18 px-3.5 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e7ca80]/20 text-[12px] font-semibold text-[#f5d98a]">
                3
              </span>
              <span className="pt-0.5">
                {t.install.iosStep3Before}{' '}
                <strong className="text-[#f7dfa0]">{t.install.iosStep3AddLabel}</strong>
                {t.install.iosStep3After.startsWith('.')
                  ? t.install.iosStep3After
                  : ` ${t.install.iosStep3After}`}
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-[13.5px] leading-snug text-[#eef3fb]">
            <li className="flex items-start gap-3 rounded-xl bg-[#081327]/90 border border-[#e7ca80]/18 px-3.5 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e7ca80]/20 text-[12px] font-semibold text-[#f5d98a]">
                1
              </span>
              <span className="pt-0.5">
                {t.install.otherStep1Before}{' '}
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#f7dfa0]">
                  <MoreVertical className="inline h-3.5 w-3.5" />
                  {t.install.otherStep1MenuLabel}
                </span>{' '}
                {isAndroid ? t.install.otherStep1AndroidAfter : t.install.otherStep1DesktopAfter}
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-[#081327]/90 border border-[#e7ca80]/18 px-3.5 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e7ca80]/20 text-[12px] font-semibold text-[#f5d98a]">
                2
              </span>
              <span className="pt-0.5">
                {t.install.otherStep2Before}{' '}
                <strong className="text-[#f7dfa0]">{t.install.otherStep2AddLabel}</strong>{' '}
                {t.install.otherStep2Or}{' '}
                <strong className="text-[#f7dfa0]">{t.install.otherStep2InstallLabel}</strong>
                {t.install.otherStep2After}
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-[#081327]/90 border border-[#e7ca80]/18 px-3.5 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e7ca80]/20 text-[12px] font-semibold text-[#f5d98a]">
                3
              </span>
              <span className="pt-0.5">
                {t.install.otherStep3Before}{' '}
                <strong className="text-[#f7dfa0]">{t.install.otherStep3ConfirmLabel}</strong>
                {t.install.otherStep3After.startsWith(':')
                  ? t.install.otherStep3After
                  : ` ${t.install.otherStep3After}`}
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 flex w-full min-h-[42px] items-center justify-center rounded-xl border border-[#e7ca80]/28 bg-[#12264a] px-4 py-2 text-[14px] font-medium text-[#f5ecd9] transition-colors hover:bg-[#1a3360] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
        >
          {t.install.gotItButton}
        </button>
      </div>
    </div>
  );
};
