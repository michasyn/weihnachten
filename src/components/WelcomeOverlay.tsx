import React from 'react';
import { GREETING_TITLE } from '../greetingConfig';

interface WelcomeOverlayProps {
  senderName: string;
  onOpen: () => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({ senderName, onOpen }) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#060f22]/72"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-heading"
    >
      <div className="animate-gentle-fade-up relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[360px] overflow-y-auto rounded-3xl bg-[#0d1c36]/94 border border-[#e7c980]/34 shadow-[0_24px_60px_rgba(3,8,20,0.68)] px-7 py-9 text-center text-[#f9f3e6] [@media(max-height:460px)]:py-5">
        {/* Delicate gold inner hairline frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[18px] border border-[#e7c980]/20"
        />

        {/* Storybook star crest */}
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center text-[#f1cf7a] [@media(max-height:460px)]:mb-2 [@media(max-height:460px)]:h-8 [@media(max-height:460px)]:w-8">
          <svg viewBox="0 0 40 40" className="h-9 w-9 [@media(max-height:460px)]:h-7 [@media(max-height:460px)]:w-7" fill="none" aria-hidden="true">
            <path
              d="M20 3L22.8 15.2L35 18L22.8 20.8L20 33L17.2 20.8L5 18L17.2 15.2L20 3Z"
              fill="currentColor"
              fillOpacity="0.92"
            />
            <path
              d="M20 9L21.3 16.7L29 18L21.3 19.3L20 27L18.7 19.3L11 18L18.7 16.7L20 9Z"
              fill="#fff7dc"
            />
          </svg>
        </div>

        <p className="text-[12px] font-medium tracking-[0.16em] text-[#e8cb82]/85 mb-2 [@media(max-height:460px)]:mb-1">
          Ein Weihnachtsgruß von {senderName}
        </p>

        <h1
          id="welcome-heading"
          className="font-storybook text-[2.35rem] leading-[1.08] font-semibold text-[#fdf6e7] tracking-wide mb-4 [text-wrap:balance] [@media(max-height:460px)]:mb-2 [@media(max-height:460px)]:text-[1.85rem]"
        >
          {GREETING_TITLE}
        </h1>

        <p className="text-[14.5px] leading-relaxed text-[#dbe4f3]/88 mb-7 [@media(max-height:460px)]:mb-4 [@media(max-height:460px)]:text-[13.5px]">
          Zünde die Kerzen an, schmücke den Baum nach Herzenslust und entdecke das goldene Geschenk
          darunter.
        </p>

        <button
          type="button"
          onClick={onOpen}
          className="w-full min-h-[48px] rounded-2xl bg-gradient-to-b from-[#eed082] to-[#cfa042] px-4 py-3 text-[14.5px] sm:text-[15px] font-semibold text-[#1b1407] shadow-[0_8px_24px_rgba(222,175,72,0.3)] transition-transform duration-150 hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5da91] cursor-pointer whitespace-nowrap"
        >
          Weihnachtsbaum-Simulator starten
        </button>
      </div>
    </div>
  );
};
