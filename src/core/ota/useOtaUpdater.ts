import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { Filesystem, Directory } from '@capacitor/filesystem';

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

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + chunkSize))
    );
  }
  return btoa(binary);
}

export function useOtaUpdater() {
  const [otaState, setOtaState] = useState<OtaState>('IDLE');
  const [currentVersion, setCurrentVersion] = useState<string>('1.0.0');
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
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
      setErrorDetail(null);
      const current = await CapacitorUpdater.current();
      const installedVer = current.bundle.version || '1.0.0';
      setCurrentVersion(installedVer);

      const res = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) {
        setErrorDetail(`Manifest HTTP ${res.status}`);
        setOtaState(silent ? 'IDLE' : 'ERROR');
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
    } catch (err) {
      setErrorDetail(err instanceof Error ? err.message : String(err));
      setOtaState('ERROR');
    }
  }, []);

  const installUpdateNow = useCallback(async () => {
    if (!latestVersion || !Capacitor.isNativePlatform()) return;
    try {
      setOtaState('DOWNLOADING');
      setErrorDetail(null);

      // 1. Download zip via WebView Chromium fetch (proven working on Android 10 head unit)
      const zipRes = await fetch(
        `${OTA_BUNDLE_URL}?v=${encodeURIComponent(latestVersion)}&t=${Date.now()}`,
        { cache: 'no-store' }
      );
      if (!zipRes.ok) {
        throw new Error(`Bundle HTTP ${zipRes.status}`);
      }
      const arrayBuf = await zipRes.arrayBuffer();
      const base64Data = arrayBufferToBase64(arrayBuf);

      // 2. Save locally to Android cache directory
      const fileName = `allion_ota_${latestVersion.replace(/[^a-zA-Z0-9._-]/g, '_')}.zip`;
      await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
      });

      const { uri } = await Filesystem.getUri({
        path: fileName,
        directory: Directory.Cache,
      });

      // 3. Install from local file:// URI (bypasses Java OkHttp SSL error completely)
      const downloaded = await CapacitorUpdater.download({
        url: uri,
        version: latestVersion,
      });

      await CapacitorUpdater.set({ id: downloaded.id });
    } catch (err) {
      setErrorDetail(err instanceof Error ? err.message : String(err));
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
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [checkForUpdate]);

  return {
    otaState,
    currentVersion,
    latestVersion,
    errorDetail,
    dismissed,
    checkForUpdate,
    installUpdateNow,
    applyNow: installUpdateNow,
    dismissUpdate,
  };
}
