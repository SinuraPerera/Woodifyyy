import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n/I18nContext';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useI18n();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D97706] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B45309] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>{t('pwa.install')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#D0C3B4] bg-white px-3 py-2 text-xs font-semibold text-[#231F1D] transition-colors hover:bg-[#F3ECE2] whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          <span>{t('pwa.installIos')}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t('pwa.installIos')}
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#E5DDD2] bg-white p-6 shadow-xl">
              <h3 className="font-display text-lg font-bold text-[#231F1D]">
                {t('pwa.installIos')}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5C524A]">
                1. Tap the <strong>Share</strong> button in Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[44px] w-full rounded-xl bg-[#231F1D] py-2.5 text-sm font-semibold text-white hover:bg-[#3A3330]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
