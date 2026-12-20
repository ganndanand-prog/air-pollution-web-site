import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallAppButtonProps {
  variant?: 'mobile' | 'sidebar';
}

export const InstallAppButton: React.FC<InstallAppButtonProps> = ({ variant = 'mobile' }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');

    const checkStandalone = () => {
      const standalone =
        mediaQuery.matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      setIsInstalled(standalone);
    };

    checkStandalone();

    const ua = window.navigator.userAgent;
    const isIOSDevice =
      /iPhone|iPad|iPod/i.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIOSGuide(false);
    };

    const handleDisplayModeChange = () => {
      checkStandalone();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery.addEventListener('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  useEffect(() => {
    if (!showIOSGuide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowIOSGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  const canInstallPrompt = deferredPrompt !== null;
  if (!canInstallPrompt && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      return;
    }

    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const buttonClass =
    variant === 'sidebar'
      ? 'w-full min-h-[40px] px-3 rounded-xl bg-light-primary text-white text-[13px] font-medium flex items-center justify-center gap-1.5 hover:bg-light-primary/90 transition-colors whitespace-nowrap'
      : 'min-w-[44px] min-h-[44px] px-3 rounded-full bg-light-primary text-white flex items-center justify-center gap-1.5 text-[12px] font-medium hover:bg-light-primary/90 transition-colors whitespace-nowrap shrink-0';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Апп суулгах"
        title="Апп суулгах"
        className={buttonClass}
      >
        <Icon name="download" className="text-[16px] shrink-0" />
        <span className={variant === 'mobile' ? 'hidden sm:inline' : ''}>Апп суулгах</span>
      </button>

      {showIOSGuide &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white border border-light-outline-variant rounded-2xl p-5 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/icon-512.png"
                    alt="Агаар"
                    className="w-10 h-10 rounded-xl border border-light-outline-variant shrink-0 object-cover"
                  />
                  <div className="flex flex-col min-w-0">
                    <h2
                      id="ios-install-title"
                      className="text-[16px] font-semibold text-light-on-surface truncate"
                    >
                      Апп суулгах
                    </h2>
                    <span className="text-[12px] text-light-on-surface-variant truncate">
                      iPhone · Safari
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Хаах"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors shrink-0"
                >
                  <Icon name="close" className="text-[18px]" />
                </button>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant/70">
                  <div className="w-11 h-11 rounded-xl bg-white border border-light-outline-variant flex items-center justify-center shrink-0">
                    <svg
                      viewBox="0 0 24 24"
                      width="22"
                      height="22"
                      fill="none"
                      stroke="#2F6B8C"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 3v12" />
                      <path d="M8 7l4-4 4 4" />
                      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
                    </svg>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[13px] font-semibold text-light-on-surface">
                      1. Share товчийг дар
                    </span>
                    <span className="text-[12px] text-light-on-surface-variant leading-snug">
                      Safari дэлгэцийн доорх хуваалцах товчийг дарна уу.
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant/70">
                  <div className="w-11 h-11 rounded-xl bg-white border border-light-outline-variant flex items-center justify-center shrink-0">
                    <svg
                      viewBox="0 0 24 24"
                      width="22"
                      height="22"
                      fill="none"
                      stroke="#2F6B8C"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="3" width="18" height="18" rx="4" />
                      <path d="M12 8v8" />
                      <path d="M8 12h8" />
                    </svg>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[13px] font-semibold text-light-on-surface">
                      2. Add to Home Screen
                    </span>
                    <span className="text-[12px] text-light-on-surface-variant leading-snug">
                      Доош гүйлгээд нүүр дэлгэцэнд нэмэх сонголтыг дарна уу.
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-light-primary text-white text-[13px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                Ойлголоо
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
