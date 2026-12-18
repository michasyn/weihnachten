import React, { useEffect } from 'react';
import { Check, Lock, Sparkles, Trophy, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { CHRISTMAS_SECRETS, SecretId } from '../secrets';

interface SecretsModalProps {
  open: boolean;
  discovered: SecretId[];
  onClose: () => void;
}

export const SecretsModal: React.FC<SecretsModalProps> = ({ open, discovered, onClose }) => {
  const { t } = useI18n();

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

  if (!open) return null;

  const discoveredSet = new Set<SecretId>(discovered);
  const total = CHRISTMAS_SECRETS.length;
  const count = discoveredSet.size;
  const progressPct = Math.round((count / total) * 100);
  const allFound = count === total;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040a18]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="secrets-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-gentle-fade-up relative flex max-h-[86dvh] w-full max-w-[430px] flex-col rounded-2xl bg-[#0b1933]/98 border border-[#e7ca80]/36 text-[#f7f1e3] shadow-[0_24px_64px_rgba(2,6,18,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#e7ca80]/20 px-5 pt-5 pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#f2d27d]">
              {allFound ? (
                <Trophy className="h-[19px] w-[19px] shrink-0" />
              ) : (
                <Sparkles className="h-[19px] w-[19px] shrink-0" />
              )}
              <h2
                id="secrets-modal-title"
                className="font-serif text-[20px] font-semibold tracking-wide text-[#fff4d4]"
              >
                {t.secrets.modalTitle}
              </h2>
            </div>
            <p className="mt-1 text-[13px] text-[#cfd9eb]/85">
              {allFound ? t.secrets.allDiscovered : t.secrets.progress(count, total)}
            </p>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#d8a53d] via-[#f5d57a] to-[#fff0b5] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.secrets.closeAriaLabel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e7ca80]/25 bg-white/6 text-[#f7ecd5] transition-colors hover:bg-white/14 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable secret list */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
          {CHRISTMAS_SECRETS.map((secret, idx) => {
            const isFound = discoveredSet.has(secret.id);
            const localized = t.secrets.items[secret.id];
            return (
              <div
                key={secret.id}
                className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                  isFound
                    ? 'border-[#f1cf79]/45 bg-[#f1cf79]/10'
                    : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                    isFound
                      ? 'border-[#f5d882]/70 bg-[#e7be58]/25 text-[#fff0ba]'
                      : 'border-white/15 bg-white/5 text-[#b9c7e0]/60'
                  }`}
                >
                  {isFound ? <Check className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-[14px] font-semibold leading-snug ${
                      isFound ? 'text-[#fff3cc]' : 'text-[#dbe4f4]/80'
                    }`}
                  >
                    {isFound ? localized.title : t.secrets.lockedTitle(idx + 1)}
                  </p>
                  <p
                    className={`mt-0.5 text-[12.5px] leading-relaxed ${
                      isFound ? 'text-[#e8dfc8]/88' : 'italic text-[#b9c9e3]/72'
                    }`}
                  >
                    {isFound ? localized.discoveredText : t.secrets.hintPrefix(localized.hint)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="border-t border-[#e7ca80]/18 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-[#e7be58]/22 border border-[#f1cf79]/45 py-2.5 text-[14px] font-semibold text-[#fff3cc] transition-colors hover:bg-[#e7be58]/30 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#f2d27d] cursor-pointer"
          >
            {t.secrets.continueButton}
          </button>
        </div>
      </div>
    </div>
  );
};
