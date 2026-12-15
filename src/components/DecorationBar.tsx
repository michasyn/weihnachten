import React from 'react';
import { BaublePaletteId, DecorationTool, GarlandStyle, NatureVariant } from '../types';
import { BAUBLE_PALETTES, GARLAND_LABELS, NATURE_OPTIONS } from '../scene/treeData';

interface DecorationBarProps {
  activeTool: DecorationTool;
  baublePalette: BaublePaletteId;
  natureVariant: NatureVariant;
  garlandStyle: GarlandStyle;
  onSelectTool: (tool: DecorationTool) => void;
  onSelectBaublePalette: (palette: BaublePaletteId) => void;
  onSelectNatureVariant: (variant: NatureVariant) => void;
  onCycleGarland: () => void;
}

export const DecorationBar: React.FC<DecorationBarProps> = ({
  activeTool,
  baublePalette,
  natureVariant,
  garlandStyle,
  onSelectTool,
  onSelectBaublePalette,
  onSelectNatureVariant,
  onCycleGarland,
}) => {
  const toggleTool = (tool: Exclude<DecorationTool, null>) => {
    onSelectTool(activeTool === tool ? null : tool);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center px-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
      {/* Compact floating bauble color & stripe selector when Kugeln is active */}
      {activeTool === 'bauble' && (
        <div
          className="pointer-events-auto mb-2 flex items-center gap-1 rounded-2xl bg-[#0a172e]/84 border border-[#e8cf8a]/25 px-2 py-1.5 shadow-lg backdrop-blur-md"
          role="radiogroup"
          aria-label="Kugelstil wählen"
        >
          {BAUBLE_PALETTES.map((pal) => {
            const selected = baublePalette === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={pal.label}
                title={pal.label}
                onClick={() => onSelectBaublePalette(pal.id)}
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform duration-150 active:scale-90 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
                  selected ? 'bg-white/16 ring-1 ring-[#f2d27d]' : 'hover:bg-white/10'
                }`}
              >
                <span
                  className="block h-5 w-5 rounded-full shadow-inner ring-1 ring-white/35"
                  style={{ background: pal.swatchHex }}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Compact floating Mix / Zapfen / Beeren selector when Natur is active */}
      {activeTool === 'nature' && (
        <div
          className="pointer-events-auto mb-2 flex items-center gap-1 rounded-2xl bg-[#0a172e]/84 border border-[#e8cf8a]/25 p-1 shadow-lg backdrop-blur-md"
          role="radiogroup"
          aria-label="Naturschmuck wählen"
        >
          {NATURE_OPTIONS.map((opt) => {
            const selected = natureVariant === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onSelectNatureVariant(opt.id)}
                className={`min-h-[34px] rounded-xl px-3.5 py-1 text-[12px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#f2d27d] ${
                  selected
                    ? 'bg-[#f1cf79]/22 text-[#fbe39d] ring-1 ring-[#f1cf79]/50'
                    : 'text-[#d8e3f5]/85 hover:bg-white/8 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Slim, spacious 6-category decoration toolbar */}
      <nav
        aria-label="Baumschmuck auswählen"
        className="pointer-events-auto flex w-full max-w-[460px] items-center justify-around gap-0.5 rounded-2xl bg-[#0a172e]/84 border border-[#e7ca80]/22 px-1.5 py-1.5 shadow-[0_12px_36px_rgba(3,8,20,0.58)] backdrop-blur-md"
      >
        {/* Kugeln */}
        <ToolButton
          label="Kugeln"
          active={activeTool === 'bauble'}
          onClick={() => toggleTool('bauble')}
        >
          <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" aria-hidden="true">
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

        {/* Natur (Zapfen & Beeren) */}
        <ToolButton
          label="Natur"
          active={activeTool === 'nature'}
          onClick={() => toggleTool('nature')}
        >
          <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" aria-hidden="true">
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
          label="Engel"
          active={activeTool === 'angel'}
          onClick={() => toggleTool('angel')}
        >
          <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" aria-hidden="true">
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
          label="Schleifen"
          active={activeTool === 'bow'}
          onClick={() => toggleTool('bow')}
        >
          <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" aria-hidden="true">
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
          label={GARLAND_LABELS[garlandStyle]}
          active={garlandStyle > 0}
          onClick={onCycleGarland}
        >
          <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" aria-hidden="true">
            <path
              d="M3.5 8.5C7 16.5 17 16.5 20.5 8.5"
              stroke={garlandStyle === 2 ? '#e04255' : '#f1cf79'}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <circle cx="6.2" cy="12" r="1.5" fill="currentColor" />
            <circle cx="10" cy="14.2" r="1.6" fill="currentColor" />
            <circle cx="14" cy="14.2" r="1.6" fill="currentColor" />
            <circle cx="17.8" cy="12" r="1.5" fill="currentColor" />
          </svg>
        </ToolButton>

        {/* Geschenke */}
        <ToolButton
          label="Geschenke"
          active={activeTool === 'gift'}
          onClick={() => toggleTool('gift')}
        >
          <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" aria-hidden="true">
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
      </nav>
    </div>
  );
};

interface ToolButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const ToolButton: React.FC<ToolButtonProps> = ({ label, active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`flex min-h-[48px] min-w-[46px] flex-1 flex-col items-center justify-center rounded-xl px-1 py-1 transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
      active
        ? 'bg-[#f1cf79]/20 text-[#fbe39d] ring-1 ring-[#f1cf79]/55'
        : 'text-[#dde6f5]/85 hover:bg-white/8 hover:text-white'
    }`}
  >
    {children}
    <span className="mt-1 text-[10px] leading-none font-medium tracking-tight whitespace-nowrap max-w-[58px] truncate">
      {label}
    </span>
  </button>
);
