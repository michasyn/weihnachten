import React, { useEffect } from 'react';
import {
  ChevronDown,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { BackgroundMusicTrack } from '../greetingConfig';
import { useI18n } from '../i18n';

interface MusicPlayerControlProps {
  tracks: readonly BackgroundMusicTrack[];
  activeTrackIndex: number;
  isPlaying: boolean;
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onTogglePlayPause: () => void;
  onSelectTrack: (index: number) => void;
  onPreviousTrack: () => void;
  onNextTrack: () => void;
}

export const MusicPlayerControl: React.FC<MusicPlayerControlProps> = ({
  tracks,
  activeTrackIndex,
  isPlaying,
  open,
  onToggleOpen,
  onClose,
  onTogglePlayPause,
  onSelectTrack,
  onPreviousTrack,
  onNextTrack,
}) => {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const activeTrack = tracks[activeTrackIndex] ?? tracks[0];
  const displayTrackNumber = activeTrack ? activeTrack.id : activeTrackIndex + 1;

  const playPauseLabel = isPlaying
    ? activeTrack
      ? t.controls.pauseTrack(activeTrack.label)
      : t.controls.pauseMusic
    : activeTrack
      ? t.controls.playTrack(activeTrack.label)
      : t.controls.playMusic;

  const menuToggleLabel = open ? t.controls.closeMusicMenu : t.controls.openMusicMenu;

  return (
    <>
      {/* Transparent click-outside backdrop when song list popover is open */}
      {open && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 bg-[#040a18]/30"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      <div className="relative z-50">
        {/* Compact double-pill in the top-right bar: Play/Pause + Song Menu */}
        <div
          role="group"
          aria-label={t.controls.musicGroupAriaLabel}
          className="pointer-events-auto flex h-11 items-center gap-0.5 rounded-full bg-[#0a172e]/90 border border-[#e7ca80]/30 p-[3px] shadow-md"
        >
          {/* Direct 1-tap Play / Pause button */}
          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-pressed={isPlaying}
            aria-label={playPauseLabel}
            title={playPauseLabel}
            className={`flex h-[38px] w-[38px] items-center justify-center rounded-full transition-all duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
              isPlaying
                ? 'bg-[#e7ca80]/26 text-[#fff3ca] ring-1 ring-[#f2d27d]/80 shadow-[0_0_12px_rgba(242,210,125,0.35)]'
                : 'text-[#cfd9eb]/85 hover:bg-white/8 hover:text-[#f8f0df]'
            }`}
          >
            {isPlaying ? (
              <Pause className="h-[16px] w-[16px]" aria-hidden="true" />
            ) : (
              <Play className="h-[16px] w-[16px] translate-x-[1px]" aria-hidden="true" />
            )}
          </button>

          <span className="h-5 w-px bg-[#e7ca80]/20" aria-hidden="true" />

          {/* Song list dropdown trigger showing current song number */}
          <button
            type="button"
            onClick={onToggleOpen}
            aria-expanded={open}
            aria-haspopup="menu"
            aria-label={menuToggleLabel}
            title={menuToggleLabel}
            className={`flex h-[38px] items-center justify-center gap-1 rounded-full px-2.5 transition-all duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
              open
                ? 'bg-[#1a2f56]/95 text-[#fff3ca] ring-1 ring-[#f2d27d]/65'
                : isPlaying
                  ? 'text-[#f6e6be] hover:bg-white/8 hover:text-[#fff6dc]'
                  : 'text-[#cfd9eb]/80 hover:bg-white/8 hover:text-[#f8f0df]'
            }`}
          >
            <Music2 className="h-[15px] w-[15px] shrink-0 text-[#eccd7c]" aria-hidden="true" />
            <span className="text-[12.5px] font-semibold leading-none tabular-nums">
              {displayTrackNumber}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 opacity-80 transition-transform duration-200 ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Floating Song Menu Popover */}
        {open && (
          <div
            role="menu"
            aria-label={t.controls.musicMenuTitle}
            className="pointer-events-auto animate-gentle-fade-up absolute right-0 mt-2.5 w-[292px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#0b1933]/97 border border-[#e7ca80]/34 p-2 text-[#f7f1e3] shadow-[0_20px_50px_rgba(3,8,20,0.78)]"
          >
            {/* Compact Now Playing & Transport Header */}
            <div className="mb-1.5 rounded-xl bg-[#f1cf79]/[0.08] border border-[#e7ca80]/22 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#e8cb82]/85">
                  {t.controls.musicMenuTitle}
                </p>
                <span className="text-[11px] font-semibold tabular-nums text-[#e8cb82]/85">
                  {activeTrackIndex + 1} / {tracks.length}
                </span>
              </div>

              {activeTrack && (
                <p className="mt-1 text-[13.5px] font-semibold leading-snug text-[#fff5dc]">
                  {activeTrack.label}
                </p>
              )}

              <div className="mt-2.5 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onPreviousTrack}
                  aria-label={t.controls.previousTrack}
                  title={t.controls.previousTrack}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/6 border border-white/10 text-[#e7eefb] transition-colors hover:bg-white/14 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
                >
                  <SkipBack className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onTogglePlayPause}
                  aria-label={playPauseLabel}
                  title={playPauseLabel}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-b from-[#f4d786] to-[#d9ab43] text-[#131c2e] shadow-[0_4px_14px_rgba(231,188,88,0.32)] transition-all hover:brightness-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#fff2c2] cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Play className="h-[18px] w-[18px] translate-x-[1px]" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onNextTrack}
                  aria-label={t.controls.nextTrack}
                  title={t.controls.nextTrack}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/6 border border-white/10 text-[#e7eefb] transition-colors hover:bg-white/14 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Song List with Full Titles */}
            <div className="max-h-[min(45dvh,284px)] space-y-1 overflow-y-auto">
              {tracks.map((track, index) => {
                const isSelected = activeTrackIndex === index;
                const isTrackPlaying = isSelected && isPlaying;
                const actionLabel = isTrackPlaying
                  ? t.controls.pauseTrack(track.label)
                  : t.controls.playTrack(track.label);

                return (
                  <button
                    key={track.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    aria-label={actionLabel}
                    onClick={() => onSelectTrack(index)}
                    className={`flex w-full min-h-[42px] items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#f2d27d] cursor-pointer ${
                      isSelected
                        ? 'border-[#f1cf79]/45 bg-[#f1cf79]/18 text-[#fff5dc]'
                        : 'border-transparent text-[#dce5f5]/90 hover:bg-white/8 hover:text-[#fff7e6]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold tabular-nums ${
                        isSelected
                          ? 'bg-[#f2d27d]/24 text-[#ffe8a3]'
                          : 'bg-white/7 text-[#c7d4ea]/80'
                      }`}
                    >
                      {track.id}
                    </span>

                    <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug">
                      {track.label}
                    </span>

                    <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                      {isTrackPlaying ? (
                        <Volume2
                          className="h-4 w-4 text-[#f5d57e]"
                          aria-hidden="true"
                        />
                      ) : isSelected ? (
                        <Play
                          className="h-3.5 w-3.5 text-[#e8cb82]/80 translate-x-[0.5px]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
