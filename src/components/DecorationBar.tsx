import React, { useEffect, useState } from 'react';
import { Trash2, Wand2 } from 'lucide-react';
import { BaublePaletteId, DecorationTool, GarlandStyle, NatureVariant } from '../types';
import { useI18n } from '../i18n';
import { BAUBLE_PALETTES, NATURE_OPTIONS } from '../scene/treeData';

const IDLE_HINT_DELAY_MS = 7000;
const HINT_STEP_MS = 380;
const TOOL_COUNT = 6;

interface DecorationBarProps {
  activeTool: DecorationTool;
  baublePalette: BaublePaletteId;
  natureVariant: NatureVariant;
  garlandStyle: GarlandStyle;
  canReset: boolean;
  vertical?: boolean;
  paused?: boolean;
  onSelectTool: (tool: DecorationTool) => void;
  onSelectBaublePalette: (palette: BaublePaletteId) => void;
  onSelectNatureVariant: (variant: NatureVariant) => void;
  onCycleGarland: () => void;
  onMagicTree: () => void;
  onReset: () => void;
}

export const DecorationBar: React.FC<DecorationBarProps> = ({
  activeTool,
  baublePalette,
  natureVariant,
  garlandStyle,
  canReset,
  vertical = false,
  paused = false,
  onSelectTool,
  onSelectBaublePalette,
  onSelectNatureVariant,
  onCycleGarland,
  onMagicTree,
  onReset,
}) => {
  const { t } = useI18n();
  const [hintIndex, setHintIndex] = useState<number | null>(null);
  const [trashWiggleTick, setTrashWiggleTick] = useState(0);

  // If the user does not select any ornament tool for > 7 seconds, softly light up
  // the 6 ornament icons one by one in a warm golden wave to signal interactivity.
  useEffect(() => {
    if (activeTool !== null || paused) {
      setHintIndex(null);
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;

    const runStep = (step: number) => {
      if (cancelled) return;
      if (step < TOOL_COUNT) {
        setHintIndex(step);
        timerId = window.setTimeout(() => runStep(step + 1), HINT_STEP_MS);
      } else {
        setHintIndex(null);
        timerId = window.setTimeout(() => runStep(0), IDLE_HINT_DELAY_MS);
      }
    };

    timerId = window.setTimeout(() => runStep(0), IDLE_HINT_DELAY_MS);

    return () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      setHintIndex(null);
    };
  }, [activeTool, garlandStyle, paused]);

  const toggleTool = (tool: Exclude<DecorationTool, null>) => {
    onSelectTool(activeTool === tool ? null : tool);
  };

  const iconClass = vertical
    ? 'h-[26px] w-[26px] [@media(max-height:520px)]:h-[22px] [@media(max-height:520px)]:w-[22px]'
    : 'h-[30px] w-[30px]';

  return (
    <div
      className={
        vertical
          ? 'pointer-events-none fixed right-0 bottom-0 top-[max(4.1rem,calc(env(safe-area-inset-top)+3.6rem))] z-30 flex flex-row-reverse items-center pr-[max(0.6rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))]'
          : 'pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center px-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))]'
      }
    >
      {/* Slim, icon-focused decoration toolbar with Abschmücken at the far end */}
      <nav
        aria-label={t.toolbar.navAriaLabel}
        className={
          vertical
            ? 'pointer-events-auto flex max-h-full flex-col items-center justify-center gap-0.5 overflow-y-auto rounded-2xl bg-[#0a172e]/93 border border-[#e7ca80]/26 px-1.5 py-1.5 shadow-[0_12px_36px_rgba(3,8,20,0.58)] [@media(max-height:520px)]:px-1 [@media(max-height:520px)]:py-1'
            : 'pointer-events-auto order-2 flex w-full max-w-[480px] items-center justify-around gap-0.5 rounded-2xl bg-[#0a172e]/93 border border-[#e7ca80]/26 px-1.5 py-1.5 shadow-[0_12px_36px_rgba(3,8,20,0.58)]'
        }
      >
        {/* Kugeln */}
        <ToolButton
          label={t.toolbar.baubles}
          active={activeTool === 'bauble'}
          hinted={hintIndex === 0}
          vertical={vertical}
          onClick={() => toggleTool('bauble')}
        >
          <svg viewBox="0 0 24 24" className={iconClass} fill="none" aria-hidden="true">
            <path d="M12 2.5V5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="9.8" y="4.8" width="4.4" height="2.4" rx="0.8" fill="#e9c46a" />
            <circle
              cx="12"
              cy="14"
              r="7"
              fill={activeTool === 'bauble' ? '#d43548' : 'currentColor'}
              fillOpacity={activeTool === 'bauble' ? '0.95' : '0.22'}
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <ellipse
              cx="9.6"
              cy="11.4"
              rx="1.6"
              ry="1"
              transform="rotate(-30 9.6 11.4)"
              fill="#fff8ec"
              fillOpacity="0.85"
            />
          </svg>
        </ToolButton>

        {/* Natur (Zapfen, Beeren, Äpfel, Eicheln) */}
        <ToolButton
          label={t.toolbar.nature}
          active={activeTool === 'nature'}
          hinted={hintIndex === 1}
          vertical={vertical}
          onClick={() => toggleTool('nature')}
        >
          <svg viewBox="0 0 24 24" className={iconClass} fill="none" aria-hidden="true">
            {/* Pinecone */}
            <ellipse
              cx="9.5"
              cy="13"
              rx="4.6"
              ry="6.4"
              fill={activeTool === 'nature' ? '#8c5330' : 'currentColor'}
              fillOpacity={activeTool === 'nature' ? '0.92' : '0.26'}
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M6.2 10.6C8.2 11.8 10.8 11.8 12.8 10.6M5.8 13.8C8.1 15 10.9 15 13.2 13.8"
              stroke="currentColor"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            {/* Red winter berry cluster */}
            <circle cx="17.2" cy="9.4" r="2.2" fill="#df2636" stroke="#fff3ee" strokeWidth="0.6" />
            <circle cx="18.6" cy="13.5" r="2.1" fill="#c71d2c" stroke="#fff3ee" strokeWidth="0.6" />
            <circle cx="15.8" cy="15.6" r="1.9" fill="#df2636" stroke="#fff3ee" strokeWidth="0.6" />
          </svg>
        </ToolButton>

        {/* Engel */}
        <ToolButton
          label={t.toolbar.angel}
          active={activeTool === 'angel'}
          hinted={hintIndex === 2}
          vertical={vertical}
          onClick={() => toggleTool('angel')}
        >
          <svg viewBox="0 0 24 24" className={iconClass} fill="none" aria-hidden="true">
            <ellipse cx="12" cy="4.2" rx="3.4" ry="1.1" stroke="#f0cd74" strokeWidth="1.35" />
            <circle cx="12" cy="8.2" r="2.2" fill="currentColor" />
            <path
              d="M12 10.6L16.2 19.6H7.8L12 10.6Z"
              fill="currentColor"
              fillOpacity={activeTool === 'angel' ? '0.9' : '0.3'}
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M10.2 12C6.4 9.5 4.2 12.2 6.5 14.8C7.6 15.8 9.2 14.9 10 14.1"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <path
              d="M13.8 12C17.6 9.5 19.8 12.2 17.5 14.8C16.4 15.8 14.8 14.9 14 14.1"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
          </svg>
        </ToolButton>

        {/* Schleifen */}
        <ToolButton
          label={t.toolbar.bows}
          active={activeTool === 'bow'}
          hinted={hintIndex === 3}
          vertical={vertical}
          onClick={() => toggleTool('bow')}
        >
          <svg viewBox="0 0 24 24" className={iconClass} fill="none" aria-hidden="true">
            <path
              d="M12 11.2C9.5 7 4.2 7.2 4.5 11C4.7 13.8 8.7 13.6 12 12.2C15.3 13.6 19.3 13.8 19.5 11C19.8 7.2 14.5 7 12 11.2Z"
              fill={activeTool === 'bow' ? '#d43548' : 'currentColor'}
              fillOpacity={activeTool === 'bow' ? '0.92' : '0.24'}
              stroke="currentColor"
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path
              d="M10.8 12.8L7.6 19.8M13.2 12.8L16.4 19.8"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="12" cy="11.7" r="1.7" fill="#f0cd74" />
          </svg>
        </ToolButton>

        {/* Girlanden (direct cycle on tap) */}
        <ToolButton
          label={t.toolbar.garlandLabels[garlandStyle]}
          active={garlandStyle > 0}
          hinted={hintIndex === 4}
          vertical={vertical}
          onClick={onCycleGarland}
        >
          <svg viewBox="0 0 24 24" className={iconClass} fill="none" aria-hidden="true">
            {garlandStyle === 2 ? (
              <>
                <path
                  d="M3.5 8.5C7 16.5 17 16.5 20.5 8.5"
                  stroke="#d9a127"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M4.2 6.8L5.4 11.4M6.8 9.2L4.6 13.4M8.5 10.7L7.3 15.8M10.8 11.6L10.3 17.2M13.2 11.6L13.7 17.2M15.5 10.7L16.7 15.8M17.2 9.2L19.4 13.4M19.8 6.8L18.6 11.4"
                  stroke="#f7d872"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <path
                  d="M5.4 10.6L8.2 12.6M9.1 13.8L12 12.2M12 15.6L14.9 13.8M15.8 12.6L18.6 10.6"
                  stroke="#fff5c8"
                  strokeWidth="1.05"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <path
                  d="M3.5 8.5C7 16.5 17 16.5 20.5 8.5"
                  stroke="#f1cf79"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <circle cx="6.2" cy="12" r="1.5" fill="currentColor" />
                <circle cx="10" cy="14.2" r="1.6" fill="currentColor" />
                <circle cx="14" cy="14.2" r="1.6" fill="currentColor" />
                <circle cx="17.8" cy="12" r="1.5" fill="currentColor" />
              </>
            )}
          </svg>
        </ToolButton>

        {/* Geschenke */}
        <ToolButton
          label={t.toolbar.gifts}
          active={activeTool === 'gift'}
          hinted={hintIndex === 5}
          vertical={vertical}
          onClick={() => toggleTool('gift')}
        >
          <svg viewBox="0 0 24 24" className={iconClass} fill="none" aria-hidden="true">
            <rect
              x="4.5"
              y="9.5"
              width="15"
              height="10.5"
              rx="1.6"
              fill="currentColor"
              fillOpacity={activeTool === 'gift' ? '0.28' : '0.16'}
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <rect x="3.5" y="7" width="17" height="3" rx="1" stroke="currentColor" strokeWidth="1.4" />
            <path d="M12 7V20" stroke="#f1cf79" strokeWidth="1.7" />
            <path
              d="M12 7C10.5 4.2 7.2 4.4 8 6.8C8.3 7.4 10.6 7.1 12 7ZM12 7C13.5 4.2 16.8 4.4 16 6.8C15.7 7.4 13.4 7.1 12 7Z"
              stroke="#f1cf79"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
          </svg>
        </ToolButton>

        <div
          className={
            vertical
              ? 'my-0.5 h-px w-7 shrink-0 bg-[#e7ca80]/20 [@media(max-height:520px)]:w-5'
              : 'mx-0.5 h-7 w-px shrink-0 bg-[#e7ca80]/20'
          }
          aria-hidden="true"
        />

        {/* Zauberbaum (Auto-decorate festive tree preset) */}
        <button
          type="button"
          onClick={onMagicTree}
          aria-label={t.toolbar.magicTree}
          title={t.toolbar.magicTree}
          className={`flex items-center justify-center rounded-xl text-[#eccd7c] transition-all duration-200 hover:bg-white/10 hover:text-[#fff3ca] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
            vertical
              ? 'h-[44px] w-[44px] shrink-0 [@media(max-height:520px)]:h-[32px] [@media(max-height:520px)]:w-[38px]'
              : 'min-h-[48px] min-w-[36px] sm:min-w-[40px] flex-1 px-0.5 py-1.5'
          }`}
        >
          <Wand2
            className={
              vertical
                ? 'h-[20px] w-[20px] [@media(max-height:520px)]:h-[18px] [@media(max-height:520px)]:w-[18px]'
                : 'h-[22px] w-[22px]'
            }
            aria-hidden="true"
          />
        </button>

        {/* Abschmücken (Trash icon at the far end — only active when tree is decorated) */}
        <button
          type="button"
          disabled={!canReset}
          onClick={() => {
            if (!canReset) return;
            setTrashWiggleTick((n) => n + 1);
            onReset();
          }}
          aria-label={t.toolbar.resetTree}
          title={t.toolbar.resetTree}
          className={`flex items-center justify-center rounded-xl text-[#eccd7c] transition-all duration-200 hover:bg-white/10 hover:text-[#fff3ca] active:scale-95 disabled:pointer-events-none disabled:text-[#dde6f5]/35 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
            vertical
              ? 'h-[44px] w-[44px] shrink-0 [@media(max-height:520px)]:h-[32px] [@media(max-height:520px)]:w-[38px]'
              : 'min-h-[48px] min-w-[36px] sm:min-w-[40px] flex-1 px-0.5 py-1.5'
          }`}
        >
          <span
            key={trashWiggleTick}
            className={trashWiggleTick > 0 ? 'inline-flex animate-trash-wiggle' : 'inline-flex'}
          >
            <Trash2
              className={
                vertical
                  ? 'h-[20px] w-[20px] [@media(max-height:520px)]:h-[18px] [@media(max-height:520px)]:w-[18px]'
                  : 'h-[22px] w-[22px]'
              }
              aria-hidden="true"
            />
          </span>
        </button>
      </nav>

      {/* Compact floating bauble color & stripe selector when Kugeln is active */}
      {activeTool === 'bauble' && (
        <div
          className={
            vertical
              ? 'pointer-events-auto mr-2 flex max-h-full flex-col items-center gap-1 overflow-y-auto rounded-2xl bg-[#0a172e]/93 border border-[#e8cf8a]/28 px-1.5 py-2 shadow-lg [@media(max-height:520px)]:gap-0.5 [@media(max-height:520px)]:px-1 [@media(max-height:520px)]:py-1.5'
              : 'pointer-events-auto order-1 mb-2 flex items-center gap-1 rounded-2xl bg-[#0a172e]/93 border border-[#e8cf8a]/28 px-2 py-1.5 shadow-lg'
          }
          role="radiogroup"
          aria-label={t.toolbar.baubleStyleAriaLabel}
        >
          {BAUBLE_PALETTES.map((pal) => {
            const selected = baublePalette === pal.id;
            const palLabel = t.toolbar.baublePalettes[pal.id];
            return (
              <button
                key={pal.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={palLabel}
                title={palLabel}
                onClick={() => onSelectBaublePalette(pal.id)}
                className={`flex items-center justify-center rounded-full transition-transform duration-150 active:scale-90 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
                  vertical
                    ? 'h-9 w-9 [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:w-8'
                    : 'h-10 w-10'
                } ${selected ? 'bg-white/16 ring-1 ring-[#f2d27d]' : 'hover:bg-white/10'}`}
              >
                <span
                  className={
                    vertical
                      ? 'block h-5 w-5 rounded-full shadow-inner ring-1 ring-white/35'
                      : 'block h-6 w-6 rounded-full shadow-inner ring-1 ring-white/35'
                  }
                  style={{ background: pal.swatchHex }}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Compact floating visual icon selector (Zapfen, Beeren, Äpfel, Eicheln) when Natur is active */}
      {activeTool === 'nature' && (
        <div
          className={
            vertical
              ? 'pointer-events-auto mr-2 flex max-h-full flex-col items-center gap-1 overflow-y-auto rounded-2xl bg-[#0a172e]/93 border border-[#e8cf8a]/28 px-1.5 py-2 shadow-lg [@media(max-height:520px)]:gap-0.5 [@media(max-height:520px)]:px-1 [@media(max-height:520px)]:py-1.5'
              : 'pointer-events-auto order-1 mb-2 flex items-center gap-1 rounded-2xl bg-[#0a172e]/93 border border-[#e8cf8a]/28 px-2 py-1.5 shadow-lg'
          }
          role="radiogroup"
          aria-label={t.toolbar.natureStyleAriaLabel}
        >
          {NATURE_OPTIONS.map((opt) => {
            const selected = natureVariant === opt.id;
            const optLabel = t.toolbar.natureOptions[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={optLabel}
                title={optLabel}
                onClick={() => onSelectNatureVariant(opt.id)}
                className={`flex items-center justify-center rounded-full transition-transform duration-150 active:scale-90 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
                  vertical
                    ? 'h-9 w-9 [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:w-8'
                    : 'h-10 w-10'
                } ${selected ? 'bg-white/16 ring-1 ring-[#f2d27d]' : 'hover:bg-white/10'}`}
              >
                <NatureOptionIcon variant={opt.id} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface ToolButtonProps {
  label: string;
  active: boolean;
  hinted?: boolean;
  vertical?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const ToolButton: React.FC<ToolButtonProps> = ({
  label,
  active,
  hinted = false,
  vertical = false,
  onClick,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    aria-label={label}
    title={label}
    className={`flex items-center justify-center rounded-xl transition-all duration-300 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
      vertical
        ? 'h-[44px] w-[44px] shrink-0 [@media(max-height:520px)]:h-[32px] [@media(max-height:520px)]:w-[38px]'
        : 'min-h-[48px] min-w-[36px] sm:min-w-[40px] flex-1 px-0.5 py-1.5'
    } ${
      hinted
        ? 'bg-[#f5d57a]/30 text-[#fff7da] ring-1 ring-[#fbe18d]/90 shadow-[0_0_20px_rgba(246,217,131,0.62)]'
        : active
          ? 'bg-[#f1cf79]/20 text-[#fbe39d] ring-1 ring-[#f1cf79]/55'
          : 'text-[#dde6f5]/85 hover:bg-white/8 hover:text-white'
    }`}
  >
    <span
      className={`inline-flex items-center justify-center transition-all duration-300 ${
        hinted ? 'motion-safe:scale-110 drop-shadow-[0_0_8px_rgba(255,232,150,0.92)]' : ''
      }`}
    >
      {children}
    </span>
  </button>
);

const NatureOptionIcon: React.FC<{ variant: NatureVariant }> = ({ variant }) => {
  if (variant === 'pinecone') {
    return (
      <svg viewBox="0 0 24 24" className="h-[26px] w-[26px]" fill="none" aria-hidden="true">
        <path d="M12 3.2V6.2" stroke="#6f4328" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="12" cy="13.2" rx="5.8" ry="7.4" fill="#7a4626" stroke="#c8976a" strokeWidth="1.15" />
        <path
          d="M7.6 10.2C10.1 11.9 13.9 11.9 16.4 10.2M6.8 13.6C9.8 15.4 14.2 15.4 17.2 13.6M8.2 17C10.5 18.4 13.5 18.4 15.8 17"
          stroke="#e1b88a"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        <path
          d="M12 6.2V20.2"
          stroke="#422211"
          strokeWidth="0.9"
          strokeOpacity="0.65"
        />
      </svg>
    );
  }

  if (variant === 'berries') {
    return (
      <svg viewBox="0 0 24 24" className="h-[26px] w-[26px]" fill="none" aria-hidden="true">
        <path
          d="M12.5 4.2C11.4 8.2 11.5 13 12.2 19M11.8 9.2L7.8 7.5M12 12L16.5 10.2M11.8 14.8L8.2 16"
          stroke="#8a5a3c"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <circle cx="8.2" cy="8.2" r="2.7" fill="#e01f30" stroke="#7d0b15" strokeWidth="0.7" />
        <circle cx="15.8" cy="9.6" r="2.8" fill="#d41929" stroke="#7d0b15" strokeWidth="0.7" />
        <circle cx="11.8" cy="12.8" r="2.9" fill="#eb2637" stroke="#7d0b15" strokeWidth="0.7" />
        <circle cx="8.4" cy="16.2" r="2.6" fill="#cc1727" stroke="#7d0b15" strokeWidth="0.7" />
        <circle cx="15.2" cy="16.4" r="2.5" fill="#df1e2f" stroke="#7d0b15" strokeWidth="0.7" />
        <circle cx="7.4" cy="7.4" r="0.75" fill="#fff6f6" />
        <circle cx="15" cy="8.7" r="0.75" fill="#fff6f6" />
        <circle cx="10.9" cy="11.9" r="0.8" fill="#fff6f6" />
        <circle cx="7.6" cy="15.4" r="0.7" fill="#fff6f6" />
        <circle cx="14.5" cy="15.6" r="0.7" fill="#fff6f6" />
      </svg>
    );
  }

  if (variant === 'apple') {
    return (
      <svg viewBox="0 0 24 24" className="h-[26px] w-[26px]" fill="none" aria-hidden="true">
        <path
          d="M12 7.8C9 5.6 4.8 8.2 5.2 13.4C5.6 17.8 9 20.5 11.2 19.8C11.7 19.6 12.3 19.6 12.8 19.8C15 20.5 18.4 17.8 18.8 13.4C19.2 8.2 15 5.6 12 7.8Z"
          fill="#d91f2e"
          stroke="#7e0c16"
          strokeWidth="0.9"
        />
        <ellipse
          cx="8.8"
          cy="11.2"
          rx="1.8"
          ry="1"
          transform="rotate(-32 8.8 11.2)"
          fill="#fff0ec"
          fillOpacity="0.82"
        />
        <path d="M12 8C12 5.9 12.7 4.4 13.8 3.5" stroke="#85512d" strokeWidth="1.5" strokeLinecap="round" />
        <path
          d="M12.6 6.2C14.7 3.7 17.8 4.4 18.2 6.2C16.2 7.6 14 7.4 12.6 6.2Z"
          fill="#3fa047"
          stroke="#1f5b28"
          strokeWidth="0.75"
        />
      </svg>
    );
  }

  // Eichel (acorn)
  return (
    <svg viewBox="0 0 24 24" className="h-[26px] w-[26px]" fill="none" aria-hidden="true">
      <path d="M12 3.2C12.5 4.4 12.4 5.5 12 6.5" stroke="#805030" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M7.2 10.6C7 15.4 9.5 19.2 12 20.6C14.5 19.2 17 15.4 16.8 10.6H7.2Z"
        fill="#b87132"
        stroke="#633513"
        strokeWidth="0.9"
      />
      <ellipse
        cx="9.8"
        cy="14.4"
        rx="1.1"
        ry="2.5"
        transform="rotate(8 9.8 14.4)"
        fill="#f9dec0"
        fillOpacity="0.65"
      />
      <path
        d="M5.8 10.8C6 6.8 8.8 5.8 12 5.8C15.2 5.8 18 6.8 18.2 10.8C14.2 12.2 9.8 12.2 5.8 10.8Z"
        fill="#6b4226"
        stroke="#3b2010"
        strokeWidth="0.9"
      />
      <path
        d="M8.2 7.4L10.4 11M11.2 6.6L13.4 11.2M14.4 7L16.1 10.6M15.8 7.4L13.6 11M12.8 6.6L10.6 11.2M9.6 7L7.9 10.6"
        stroke="#d4a774"
        strokeWidth="0.75"
        strokeOpacity="0.62"
      />
    </svg>
  );
};
