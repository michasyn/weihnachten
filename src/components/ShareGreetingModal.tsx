import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2, X } from 'lucide-react';
import {
  buildPersonalGreetingUrl,
  MAX_SENDER_NAME_LENGTH,
  sanitizeSenderName,
} from '../greetingConfig';
import { useI18n } from '../i18n';

interface ShareGreetingModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (message: string) => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy fallback (e.g. inside restricted iframes)
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const ShareGreetingModal: React.FC<ShareGreetingModalProps> = ({
  open,
  onClose,
  onNotify,
}) => {
  const { t } = useI18n();
  const [nameInput, setNameInput] = useState('');
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setCopied(false);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const cleanedName = sanitizeSenderName(nameInput);
  const hasName = cleanedName.length > 0;
  const previewName = hasName ? cleanedName : t.share.defaultPreviewName;
  const shareUrl = hasName ? buildPersonalGreetingUrl(cleanedName) : '';
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyLink = async () => {
    if (!hasName) {
      inputRef.current?.focus();
      return;
    }
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2200);
      onNotify(t.share.toastCopied);
    } else {
      onNotify(t.share.toastCopyFailed);
    }
  };

  const handleNativeShare = async () => {
    if (!hasName) {
      inputRef.current?.focus();
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t.share.nativeShareTitle(cleanedName),
          text: t.share.nativeShareText(cleanedName),
          url: shareUrl,
        });
        onClose();
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }
    await handleCopyLink();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-5 bg-[#050c1b]/76"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-dialog-title"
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
          aria-label={t.share.closeAriaLabel}
          className="absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full text-[#d9e2f2]/75 transition-colors hover:bg-white/10 hover:text-[#fdf6e7] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <h2
          id="share-dialog-title"
          className="font-storybook text-center text-[1.75rem] leading-tight font-semibold text-[#fdf6e7] mb-2 pr-4 pl-4 [text-wrap:balance]"
        >
          {t.share.title}
        </h2>

        <p className="text-center text-[13.5px] leading-relaxed text-[#cfd9eb]/85 mb-5">
          {t.share.subtitle}
        </p>

        <label
          htmlFor="sender-name-input"
          className="block text-[12px] font-medium tracking-[0.08em] text-[#e8cb82]/90 mb-1.5"
        >
          {t.share.nameLabel}
        </label>
        <input
          ref={inputRef}
          id="sender-name-input"
          type="text"
          value={nameInput}
          onChange={(e) => {
            setNameInput(e.target.value);
            if (copied) setCopied(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && hasName) {
              e.preventDefault();
              if (canNativeShare) {
                void handleNativeShare();
              } else {
                void handleCopyLink();
              }
            }
          }}
          maxLength={MAX_SENDER_NAME_LENGTH}
          placeholder={t.share.namePlaceholder}
          autoComplete="name"
          className="w-full min-h-[46px] rounded-xl border border-[#e7ca80]/35 bg-[#071326] px-3.5 py-2.5 text-[15px] text-[#fdf6e7] placeholder:text-[#9eb0cc]/55 focus:border-[#f2d27d] focus:outline-none focus:ring-2 focus:ring-[#f2d27d]/30"
        />

        {/* Compact live preview of how the recipient will see the greeting */}
        <div className="mt-4 rounded-xl border border-[#e7ca80]/20 bg-[#08152b]/90 px-3.5 py-3 text-center">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#9eb0cc]/75 mb-1">
            {t.share.previewLabel}
          </p>
          <p className="text-[12.5px] font-medium text-[#e8cb82]">
            {t.share.previewFromPrefix}{' '}
            <span className={hasName ? 'text-[#fff4cc]' : 'italic opacity-70'}>{previewName}</span>
          </p>
          <p className="font-storybook italic text-[17px] text-[#f7ecd5]/90 mt-0.5">
            {t.share.previewClosingPrefix}{' '}
            <span className={hasName ? 'text-[#fff4cc]' : 'opacity-65'}>{previewName}</span>
          </p>
        </div>

        {/* Share & Copy Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          {canNativeShare ? (
            <>
              <button
                type="button"
                onClick={handleNativeShare}
                disabled={!hasName}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#eed082] to-[#cfa042] px-4 py-2.5 text-[14.5px] font-semibold text-[#1b1407] shadow-[0_6px_18px_rgba(222,175,72,0.28)] transition-all duration-150 hover:brightness-105 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5da91] cursor-pointer"
              >
                <Share2 className="h-[18px] w-[18px] shrink-0" />
                <span>{t.share.shareLinkButton}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                disabled={!hasName}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#e7ca80]/28 bg-white/6 px-4 py-2 text-[14px] font-medium text-[#f1e6cf] transition-colors hover:bg-white/12 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-[17px] w-[17px] shrink-0 text-[#f2d27d]" />
                    <span>{t.share.linkCopiedButton}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-[17px] w-[17px] shrink-0" />
                    <span>{t.share.copyLinkButton}</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleCopyLink}
              disabled={!hasName}
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#eed082] to-[#cfa042] px-4 py-2.5 text-[14.5px] font-semibold text-[#1b1407] shadow-[0_6px_18px_rgba(222,175,72,0.28)] transition-all duration-150 hover:brightness-105 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5da91] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-[18px] w-[18px] shrink-0" />
                  <span>{t.share.linkCopiedButton}</span>
                </>
              ) : (
                <>
                  <Copy className="h-[18px] w-[18px] shrink-0" />
                  <span>{t.share.copyPersonalLinkButton}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
