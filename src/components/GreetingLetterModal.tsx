import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { GREETING_TEXT, GREETING_TITLE } from '../greetingConfig';

interface GreetingLetterModalProps {
  open: boolean;
  senderName: string;
  onClose: () => void;
}

export const GreetingLetterModal: React.FC<GreetingLetterModalProps> = ({
  open,
  senderName,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const paragraphs = GREETING_TEXT.split(/\n\s*\n/).filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#050c1b]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="letter-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-gentle-fade-up relative w-full max-w-[400px] max-h-[84dvh] overflow-y-auto rounded-3xl bg-gradient-to-b from-[#fcf6ea] to-[#f4ead5] text-[#2c2218] shadow-[0_28px_70px_rgba(3,7,18,0.72)] border border-[#d6b267]/60 px-6 py-7 sm:px-8 sm:py-9">
        {/* Inner decorative stationery border */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[18px] border border-[#c99f4c]/35"
        />

        {/* Close icon button (44x44 touch target) */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Grußkarte schließen"
          className="absolute top-3.5 right-3.5 z-10 flex h-11 w-11 items-center justify-center rounded-full text-[#6f5734] transition-colors hover:bg-[#e8dac0]/70 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#9e7428] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Fine botanical pine-and-star header ornament */}
        <div className="mb-3 flex justify-center text-[#b3832c]" aria-hidden="true">
          <svg viewBox="0 0 120 26" className="h-6 w-28" fill="none">
            <path d="M12 13H44" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.55" />
            <path d="M76 13H108" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.55" />
            <path
              d="M60 2L62.2 10.6L70.8 13L62.2 15.4L60 24L57.8 15.4L49.2 13L57.8 10.6L60 2Z"
              fill="currentColor"
            />
            <circle cx="44" cy="13" r="1.6" fill="currentColor" fillOpacity="0.65" />
            <circle cx="76" cy="13" r="1.6" fill="currentColor" fillOpacity="0.65" />
          </svg>
        </div>

        <h2
          id="letter-title"
          className="font-storybook text-center text-[2rem] leading-tight font-semibold text-[#7d1d29] mb-5 [text-wrap:balance]"
        >
          {GREETING_TITLE}
        </h2>

        <div className="space-y-4 font-storybook text-[19px] leading-[1.6] text-[#33271c]">
          {paragraphs.map((para, index) => (
            <p key={index} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>

        <div className="mt-7 pt-4 border-t border-[#c99f4c]/30 text-right">
          <p className="font-storybook italic text-[20px] font-medium text-[#7d1d29]">
            Herzliche Grüße, {senderName}
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-[#7d1d29] px-7 py-2.5 text-[14px] font-medium text-[#fcf6ea] shadow-sm transition-transform duration-150 hover:bg-[#932433] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d1d29] cursor-pointer whitespace-nowrap"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
