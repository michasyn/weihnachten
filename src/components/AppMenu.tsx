import React, { useEffect } from 'react';
import {
  Camera,
  Check,
  Info,
  Menu,
  RefreshCw,
  RotateCcw,
  Share2,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { APP_VERSION } from '../greetingConfig';

interface AppMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  canUndo: boolean;
  canReset: boolean;
  isExporting: boolean;
  isUpdating: boolean;
  showInstallOption: boolean;
  onShareApp: () => void;
  onSharePhoto: () => void;
  onUndo: () => void;
  onReset: () => void;
  onInstallHomeScreen: () => void;
  onUpdateApp: () => void;
}

export const AppMenu: React.FC<AppMenuProps> = ({
  open,
  onToggle,
  onClose,
  canUndo,
  canReset,
  isExporting,
  isUpdating,
  showInstallOption,
  onShareApp,
  onSharePhoto,
  onUndo,
  onReset,
  onInstallHomeScreen,
  onUpdateApp,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <>
      {/* Transparent backdrop so tapping outside closes the menu without triggering canvas taps */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-[#040a18]/35"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      {/* Top-left Hamburger button */}
      <div className="pointer-events-none fixed top-0 left-0 z-40 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pl-[max(0.75rem,env(safe-area-inset-left))]">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={open ? 'Menü schließen' : 'Menü öffnen'}
          title={open ? 'Menü schließen' : 'Menü öffnen'}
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
            aria-label="Hauptmenü"
            className="pointer-events-auto animate-gentle-fade-up mt-2.5 w-[268px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#0b1933]/97 border border-[#e7ca80]/32 p-2 text-[#f7f1e3] shadow-[0_20px_50px_rgba(3,8,20,0.75)]"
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
              <span>App mit Freunden teilen</span>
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
              <span>Foto vom Baum teilen</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={!canUndo}
              onClick={() => {
                onClose();
                onUndo();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium text-[#f7f0df] transition-colors hover:bg-white/10 active:bg-white/14 disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
            >
              <RotateCcw className="h-[18px] w-[18px] shrink-0 text-[#eccd7c]" />
              <span>Rückgängig</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={!canReset}
              onClick={() => {
                onClose();
                onReset();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] font-medium text-[#f7f0df] transition-colors hover:bg-white/10 active:bg-white/14 disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
            >
              <Trash2 className="h-[18px] w-[18px] shrink-0 text-[#eccd7c]" />
              <span>Abschmücken</span>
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
                <span>Symbol auf Startbildschirm</span>
              </button>
            )}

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
              <span>App aktualisieren</span>
            </button>

            {/* Divider & App info */}
            <div className="my-1.5 border-t border-[#e7ca80]/20" />

            <div className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-[#cfd9eb]/85">
              <Info className="mt-0.5 h-[17px] w-[17px] shrink-0 text-[#e8cb82]/80" />
              <div className="min-w-0 leading-snug">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#e8cb82]/80 mb-0.5">
                  Infos zur App
                </p>
                <p className="text-[13px] font-medium text-[#f5ecd9]">
                  Weihnachtsbaum-Simulator
                </p>
                <p className="text-[12px] text-[#c7d4ea]/85">
                  Version {APP_VERSION}
                </p>
                <p className="text-[12px] text-[#c7d4ea]/75">
                  © 2026 Michael Plein MICHASYN
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
