import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

const GITHUB_USER = 'sanukamora63-cyber';
const GITHUB_REPO = 'allion-os';
const OTA_MANIFEST_URL = `https://raw.githubusercontent.com/${GITHUB_USER}/${GITHUB_REPO}/ota/version.json`;
const OTA_BUNDLE_URL = `https://raw.githubusercontent.com/${GITHUB_USER}/${GITHUB_REPO}/ota/bundle.zip`;

export type OtaState =
  | 'IDLE'
  | 'CHECKING'
  | 'AVAILABLE'
  | 'DOWNLOADING'
  | 'READY_NEXT_BOOT'
  | 'UP_TO_DATE'
  | 'ERROR';

export function useOtaUpdater() {
  const [otaState, setOtaState] = useState<OtaState>('IDLE');
  const [currentVersion, setCurrentVersion] = useState<string>('1.0.0');
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(false);

  const checkForUpdate = useCallback(async (silent = false) => {
    if (!Capacitor.isNativePlatform()) {
      if (!silent) {
        setOtaState('CHECKING');
        setTimeout(() => setOtaState('UP_TO_DATE'), 800);
      }
      return;
    }

    try {
      setOtaState('CHECKING');
      const current = await CapacitorUpdater.current();
      const installedVer = current.bundle.version || '1.0.0';
      setCurrentVersion(installedVer);

      const res = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) {
        setOtaState('UP_TO_DATE');
        return;
      }

      const data = await res.json();
      const remoteVer: string = String(data.version || '').replace(/^v/i, '').trim();

      if (!remoteVer || remoteVer === installedVer) {
        setOtaState('UP_TO_DATE');
        return;
      }

      setLatestVersion(remoteVer);
      setDismissed(false);
      setOtaState('AVAILABLE');
    } catch {
      setOtaState(silent ? 'IDLE' : 'ERROR');
    }
  }, []);

  const installUpdateNow = useCallback(async () => {
    if (!latestVersion || !Capacitor.isNativePlatform()) return;
    try {
      setOtaState('DOWNLOADING');
      const downloaded = await CapacitorUpdater.download({
        url: `${OTA_BUNDLE_URL}?v=${encodeURIComponent(latestVersion)}`,
        version: latestVersion,
      });
      await CapacitorUpdater.set({ id: downloaded.id });
    } catch {
      setOtaState('ERROR');
    }
  }, [latestVersion]);

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    CapacitorUpdater.notifyAppReady().catch(() => {});
    const timer = window.setTimeout(() => {
      checkForUpdate(true);
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [checkForUpdate]);

  return {
    otaState,
    currentVersion,
    latestVersion,
    dismissed,
    checkForUpdate,
    installUpdateNow,
    applyNow: installUpdateNow,
    dismissUpdate,
  };
}
