import { useCallback, useEffect, useRef, useState } from 'react';

const DISMISSED_VERSION_KEY = 'weihnachten_dismissed_update_version';
const MIN_CHECK_INTERVAL_MS = 3 * 60 * 1000;

/**
 * Parses a dotted version string (e.g. "1.10", "v1.9.2") into numeric segments.
 */
function parseVersionParts(raw: string): number[] | null {
  const cleaned = raw.trim().replace(/^v/i, '').split(/[-+]/)[0];
  if (!/^\d+(\.\d+)*$/.test(cleaned)) {
    return null;
  }
  return cleaned.split('.').map((part) => Number.parseInt(part, 10));
}

/**
 * Returns true strictly when `remoteVersion` is numerically greater than `currentVersion`.
 * Handles multi-digit minor versions properly (e.g. "1.10" > "1.9").
 */
export function isNewerVersion(remoteVersion: string, currentVersion: string): boolean {
  const remote = parseVersionParts(remoteVersion);
  const current = parseVersionParts(currentVersion);
  if (!remote || !current) return false;

  const maxLen = Math.max(remote.length, current.length);
  for (let i = 0; i < maxLen; i++) {
    const r = remote[i] ?? 0;
    const c = current[i] ?? 0;
    if (r > c) return true;
    if (r < c) return false;
  }
  return false;
}

function readDismissedVersion(): string | null {
  try {
    return window.sessionStorage.getItem(DISMISSED_VERSION_KEY);
  } catch {
    return null;
  }
}

function writeDismissedVersion(version: string): void {
  try {
    window.sessionStorage.setItem(DISMISSED_VERSION_KEY, version);
  } catch {
    // Ignore restricted sessionStorage contexts
  }
}

/**
 * Periodically checks `./version.json` relative to the app's own deployment URL
 * (bypassing browser & Service Worker caches) to detect newly published versions.
 */
export function useVersionCheck(currentVersion: string) {
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const lastCheckAtRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);

  const checkNow = useCallback(
    async (force = false) => {
      if (typeof window === 'undefined' || typeof fetch !== 'function') return;
      if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (inFlightRef.current) return;

      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < MIN_CHECK_INTERVAL_MS) {
        return;
      }

      inFlightRef.current = true;
      lastCheckAtRef.current = now;

      try {
        const versionUrl = new URL('./version.json', window.location.href);
        versionUrl.searchParams.set('t', String(now));

        const response = await fetch(versionUrl.toString(), {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
          },
        });

        if (!response.ok) return;

        const data = (await response.json()) as { version?: unknown };
        if (typeof data?.version !== 'string') return;

        const remoteVersion = data.version.trim();
        if (!isNewerVersion(remoteVersion, currentVersion)) return;

        if (readDismissedVersion() === remoteVersion) return;

        setAvailableVersion(remoteVersion);
      } catch {
        // Silently ignore transient network or offline errors
      } finally {
        inFlightRef.current = false;
      }
    },
    [currentVersion]
  );

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void checkNow(true);
    }, 1200);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkNow(false);
      }
    };

    const handleOnline = () => {
      void checkNow(false);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearTimeout(initialTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
    };
  }, [checkNow]);

  const dismissUpdate = useCallback(() => {
    setAvailableVersion((prev) => {
      if (prev) {
        writeDismissedVersion(prev);
      }
      return null;
    });
  }, []);

  return {
    availableVersion,
    dismissUpdate,
    checkNow,
  };
}
