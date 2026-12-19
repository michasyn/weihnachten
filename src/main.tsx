import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import App from './App.tsx';
import { I18nProvider } from './i18n';
import './index.css';

// Clean up any stale VitePWA dev service worker that could intercept dev preview reloads
if (import.meta.env.DEV && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then(async (registrations) => {
      const devRegs = registrations.filter((reg) => {
        const scriptUrl =
          reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
        return scriptUrl.includes('dev-sw.js');
      });
      if (devRegs.length === 0) return;

      const hadController = Boolean(navigator.serviceWorker.controller);
      await Promise.all(devRegs.map((reg) => reg.unregister().catch(() => false)));
      if ('caches' in window) {
        const names = await window.caches.keys();
        await Promise.all(
          names
            .filter((name) => name.includes('workbox'))
            .map((name) => window.caches.delete(name).catch(() => false))
        );
      }

      if (hadController) {
        try {
          const reloadKey = 'weihnachtsbaum-dev-sw-cleaned';
          if (!window.sessionStorage.getItem(reloadKey)) {
            window.sessionStorage.setItem(reloadKey, '1');
            window.location.reload();
          }
        } catch {
          // Ignore sessionStorage restrictions
        }
      }
    })
    .catch(() => {
      // Ignore service worker lookup errors in restricted contexts
    });
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('App render error:', error);
  }

  handleReload = () => {
    try {
      window.localStorage.removeItem('weihnachtsbaum-language-v1');
    } catch {
      // Ignore storage restrictions
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-full items-center justify-center bg-[#081428] p-6 text-center text-[#f8f3e8]">
          <div className="w-full max-w-sm rounded-3xl border border-[#e7c980]/30 bg-[#0d1c36] px-6 py-8 shadow-2xl">
            <h1 className="font-storybook text-2xl font-semibold text-[#fdf6e7] mb-3">
              Weihnachtsbaum-Simulator
            </h1>
            <p className="text-sm text-[#dbe4f3]/85 mb-6">
              Beim Laden ist ein unerwarteter Fehler aufgetreten. Bitte lade die Seite kurz neu.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[44px] rounded-2xl bg-gradient-to-b from-[#eed082] to-[#cfa042] px-4 py-2.5 text-sm font-semibold text-[#1b1407] cursor-pointer"
            >
              Neu laden
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <I18nProvider>
      <App />
    </I18nProvider>
  </AppErrorBoundary>
);
