import React, { useEffect } from 'react';
import { ExternalLink, Heart, X } from 'lucide-react';

interface SupportModalProps {
  open: boolean;
  onClose: () => void;
}

const PAYPAL_ME_BASE_URL = 'https://paypal.me/agenturfreiheit';

const PRESET_AMOUNTS = [
  { euros: 1, label: '1 €', href: `${PAYPAL_ME_BASE_URL}/1EUR` },
  { euros: 2, label: '2 €', href: `${PAYPAL_ME_BASE_URL}/2EUR` },
  { euros: 5, label: '5 €', href: `${PAYPAL_ME_BASE_URL}/5EUR` },
] as const;

export const SupportModal: React.FC<SupportModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-5 bg-[#050c1b]/76"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-gentle-fade-up relative w-full max-w-[360px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-[#0e1e3a]/97 border border-[#e7ca80]/32 px-6 py-7 text-[#f7f1e3] shadow-[0_24px_60px_rgba(3,8,20,0.72)]">
        {/* Delicate gold inner hairline frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[18px] border border-[#e7c980]/18"
        />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Schließen"
          className="absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full text-[#d9e2f2]/75 transition-colors hover:bg-white/10 hover:text-[#fdf6e7] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Subtle golden heart emblem */}
        <div className="mb-3 flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e7ca80]/32 bg-[#f1cf79]/10 text-[#f2d27d]">
            <Heart className="h-5 w-5" />
          </div>
        </div>

        <h2
          id="support-dialog-title"
          className="font-storybook text-balance text-center text-[1.75rem] leading-tight font-semibold text-[#fdf6e7] mb-2.5 pr-4 pl-4"
        >
          Kleines Dankeschön
        </h2>

        <p className="text-center text-[13.5px] leading-relaxed text-[#cfd9eb]/88 mb-6">
          Gefällt dir der Weihnachtsbaum-Simulator? Mit einem kleinen Dankeschön unterstützt du die
          kostenlose Weiterentwicklung – ganz freiwillig. Vielen Dank &amp; frohe Weihnachten!
        </p>

        {/* Preset PayPal amount links */}
        <div className="grid grid-cols-3 gap-2.5">
          {PRESET_AMOUNTS.map((item) => (
            <a
              key={item.euros}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${item.label} per PayPal senden`}
              className="flex min-h-[52px] items-center justify-center rounded-xl bg-gradient-to-b from-[#eed082] to-[#cfa042] px-3 py-2.5 text-[16px] font-semibold tabular-nums whitespace-nowrap text-[#1b1407] shadow-[0_6px_18px_rgba(222,175,72,0.26)] transition-all duration-150 hover:brightness-105 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5da91]"
            >
              {item.label}
            </a>
          ))}
        </div>

        {/* Custom amount link */}
        <a
          href={PAYPAL_ME_BASE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#e7ca80]/32 bg-white/6 px-4 py-2.5 text-[14.5px] font-medium whitespace-nowrap text-[#f5ecd9] transition-colors hover:bg-white/12 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#f2d27d]"
        >
          <span>Anderer Betrag</span>
          <ExternalLink className="h-4 w-4 shrink-0 text-[#e8cb82]" />
        </a>

        {/* Clean unboxed PayPal destination hint */}
        <p className="mt-4 text-center text-[12px] text-[#cfd9eb]/65">
          Sicher über PayPal <span aria-hidden="true">·</span> paypal.me/agenturfreiheit
        </p>
      </div>
    </div>
  );
};
