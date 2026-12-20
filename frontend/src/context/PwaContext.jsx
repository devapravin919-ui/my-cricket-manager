import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download, RefreshCw, Share, PlusSquare, WifiOff, X, Smartphone, Monitor } from 'lucide-react';
import Modal from '../components/Modal';

const PwaContext = createContext();

function detectPlatform() {
  const ua = window.navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  return { isIOS, isAndroid, isSafari, isStandalone };
}

export function PwaProvider({ children }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => detectPlatform().isStandalone);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [platform] = useState(() => detectPlatform());

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      if (registration) {
        // Poll for updates every 30 minutes and whenever app regains focus
        setInterval(() => {
          registration.update().catch(() => {});
        }, 30 * 60 * 1000);
        window.addEventListener('focus', () => {
          registration.update().catch(() => {});
        });
      }
    }
  });

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setInstructionsOpen(false);
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = (e) => setIsInstalled(e.matches || window.navigator.standalone === true);

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    mediaQuery.addEventListener?.('change', handleDisplayChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      mediaQuery.removeEventListener?.('change', handleDisplayChange);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (isInstalled) return;
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    // Show manual instructions for iOS Safari or browsers without native prompt
    setInstructionsOpen(true);
  }, [deferredPrompt, isInstalled]);

  const applyUpdate = useCallback(() => {
    updateServiceWorker(true);
  }, [updateServiceWorker]);

  return (
    <PwaContext.Provider
      value={{
        canNativeInstall: Boolean(deferredPrompt),
        showInstallOption: !isInstalled,
        isInstalled,
        isOnline,
        needRefresh,
        offlineReady,
        promptInstall,
        applyUpdate,
        platform
      }}
    >
      {/* Offline Top Notice */}
      {!isOnline && (
        <div className="sticky top-0 z-50 bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold flex items-center justify-center gap-2 shadow">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            You are offline. Viewing cached app pages only — login, saving records, and live scoring require internet access.
          </span>
        </div>
      )}

      {children}

      {/* Service Worker Update Banner */}
      {needRefresh && (
        <div className="fixed bottom-4 left-4 z-50 max-w-sm bg-slate-900 text-white border border-emerald-500/60 rounded-2xl p-4 shadow-2xl flex items-center gap-3 animate-slide-up">
          <RefreshCw className="w-5 h-5 text-emerald-400 shrink-0 animate-spin" />
          <div className="flex-1 text-xs">
            <p className="font-bold">Update Available</p>
            <p className="text-slate-300">A new version of Cricket Management System is ready.</p>
          </div>
          <button
            onClick={applyUpdate}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold shrink-0"
          >
            Update
          </button>
          <button
            onClick={() => setNeedRefresh(false)}
            className="text-slate-400 hover:text-white"
            aria-label="Dismiss update"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Offline Ready Toast */}
      {offlineReady && !needRefresh && (
        <div className="fixed bottom-4 left-4 z-40 max-w-xs bg-emerald-950 text-emerald-100 border border-emerald-700 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 shadow-lg">
          <span>App assets cached for quick launch.</span>
          <button onClick={() => setOfflineReady(false)} className="text-emerald-300 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Manual Install Instructions Modal (iOS Safari / Unsupported Prompt Browsers) */}
      <Modal
        isOpen={instructionsOpen}
        onClose={() => setInstructionsOpen(false)}
        title="Install Cricket Management System"
        subtitle="Add the app to your home screen or desktop for a standalone window experience."
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
          {platform.isIOS ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-400">
                <Smartphone className="w-4 h-4" /> iPhone / iPad (Safari)
              </div>
              <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed">
                <li>
                  Open this site in <strong>Safari</strong> (iOS requires Safari to install web apps).
                </li>
                <li className="flex items-center gap-1.5 flex-wrap">
                  Tap the <strong>Share</strong> icon <Share className="w-3.5 h-3.5 inline text-sky-500" /> in the toolbar.
                </li>
                <li className="flex items-center gap-1.5 flex-wrap">
                  Scroll down and tap <strong>Add to Home Screen</strong> <PlusSquare className="w-3.5 h-3.5 inline text-emerald-500" />.
                </li>
                <li>Tap <strong>Add</strong> in the top-right corner.</li>
              </ol>
            </div>
          ) : platform.isAndroid ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-400">
                <Smartphone className="w-4 h-4" /> Android (Chrome / Edge)
              </div>
              <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed">
                <li>Tap the <strong>⋮ Menu</strong> in the top-right corner of Chrome.</li>
                <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Confirm <strong>Install</strong> to add the Cricket Manager icon.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-400">
                <Monitor className="w-4 h-4" /> Windows / macOS Desktop (Chrome or Edge)
              </div>
              <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed">
                <li>Make sure you are visiting over <strong>HTTPS</strong> or <strong>localhost</strong>.</li>
                <li>
                  Click the <strong>Install</strong> icon <Download className="w-3.5 h-3.5 inline text-emerald-500" /> on the right side of your browser address bar (or open Browser Menu → <strong>Apps → Install Cricket Management System</strong>).
                </li>
              </ol>
            </div>
          )}

          <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            Note: In browsers that do not support standalone PWA installation (such as Firefox Desktop), you can bookmark this page or switch to Chrome / Edge / Safari.
          </p>
        </div>
      </Modal>
    </PwaContext.Provider>
  );
}

export const usePwa = () => useContext(PwaContext);
