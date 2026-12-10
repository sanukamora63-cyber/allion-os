import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

const GITHUB_USER = 'sanukamora63-cyber';
const GITHUB_REPO = 'allion-os';
const OTA_RELEASE_API = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/releases/tags/ota-latest`;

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
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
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

      const res = await fetch(OTA_RELEASE_API, { cache: 'no-store' });
      if (!res.ok) {
        setOtaState('UP_TO_DATE');
        return;
      }

      const release = await res.json();
      const remoteVer: string = (release.name || '').replace(/^v/i, '').trim();
      const asset = (release.assets || []).find((a: any) => a.name === 'bundle.zip');

      if (!remoteVer || !asset?.browser_download_url || remoteVer === installedVer) {
        setOtaState('UP_TO_DATE');
        return;
      }

      setLatestVersion(remoteVer);
      setDownloadUrl(asset.browser_download_url);
      setDismissed(false);
      setOtaState('AVAILABLE');
    } catch {
      setOtaState(silent ? 'IDLE' : 'ERROR');
    }
  }, []);

  const installUpdateNow = useCallback(async () => {
    if (!downloadUrl || !latestVersion || !Capacitor.isNativePlatform()) return;
    try {
      setOtaState('DOWNLOADING');
      const downloaded = await CapacitorUpdater.download({
        url: downloadUrl,
        version: latestVersion,
      });
      await CapacitorUpdater.set({ id: downloaded.id });
    } catch {
      setOtaState('ERROR');
    }
  }, [downloadUrl, latestVersion]);

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    CapacitorUpdater.notifyAppReady().catch(() => {});
    const timer = window.setTimeout(() => {
      checkForUpdate(true);
    }, 4000);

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
