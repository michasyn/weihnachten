import React from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n';

interface UpdateAvailableBannerProps {
  version: string;
  onUpdateNow: () => void;
  onDismiss: () => void;
}

export const UpdateAvailableBanner: React.FC<UpdateAvailableBannerProps> = ({
  version,
  onUpdateNow,
  onDismiss,
}) => {
  const { t } = useI18n();

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={t.update.availableTitle}
      className="fixed inset-x-0 top-[max(4.4rem,calc(env(safe-area-inset-top)+3.6rem))] z-[55] flex justify-center px-3 pointer-events-none"
    >
      <div className="pointer-events-auto animate-gentle-fade-up w-full max-w-[390px] rounded-2xl bg-[#09162d]/95 border border-[#e7ca80]/45 p-4 text-[#f8f0df] shadow-[0_18px_46px_rgba(2,7,18,0.72),0_0_24px_rgba(231,202,128,0.16)] backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e7ca80]/16 border border-[#e7ca80]/38 text-[#f5d57e] shadow-[0_0_14px_rgba(245,213,126,0.22)]">
            <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold leading-snug text-[#fff6e3]">
              {t.update.availableTitle}
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#cfd9eb]/85">
              {t.update.availableSubtitle(version)}
            </p>
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-[12.5px] font-medium text-[#d7e0ef] transition-colors hover:bg-white/10 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
          >
            {t.update.later}
          </button>
          <button
            type="button"
            onClick={onUpdateNow}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#f4d786] to-[#d9ab43] px-3.5 py-2 text-[12.5px] font-semibold text-[#131c2e] shadow-[0_6px_18px_rgba(231,188,88,0.32)] transition-all hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#fff2c2] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.update.updateNow}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface AppUpdatingOverlayProps {
  open: boolean;
}

export const AppUpdatingOverlay: React.FC<AppUpdatingOverlayProps> = ({ open }) => {
  const { t } = useI18n();

  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-busy="true"
      aria-label={t.update.updatingTitle}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#040b1a]/82 px-5 backdrop-blur-md"
    >
      <div className="animate-gentle-fade-up w-full max-w-[330px] rounded-3xl border border-[#e7ca80]/40 bg-[#0a1830]/96 px-6 py-7 text-center text-[#f8f0df] shadow-[0_24px_64px_rgba(2,6,18,0.8),0_0_32px_rgba(231,202,128,0.14)]">
        {/* Animated golden halo + rotating refresh emblem */}
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-[#f2d27d]/14 animate-ping"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-[#e7ca80]/20 border-t-[#f5d682] border-r-[#f5d682]/70 animate-spin"
          />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#122649] border border-[#e7ca80]/35 text-[#f6d98a] shadow-inner">
            <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
          </div>
          <Sparkles
            className="absolute -top-0.5 -right-0.5 h-4 w-4 text-[#ffe7a3] animate-pulse"
            aria-hidden="true"
          />
        </div>

        <h2 className="mt-5 font-storybook text-[24px] font-semibold leading-tight tracking-wide text-[#fff5df]">
          {t.update.updatingTitle}
        </h2>

        <p className="mt-2 text-[13px] leading-relaxed text-[#cfd9eb]/82">
          {t.update.updatingSubtitle}
        </p>

        {/* Animated golden shimmer progress bar */}
        <div
          aria-hidden="true"
          className="relative mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[#16294b] border border-[#e7ca80]/18"
        >
          <div className="animate-update-shimmer h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-[#f6d98a] to-transparent" />
        </div>
      </div>
    </div>
  );
};
