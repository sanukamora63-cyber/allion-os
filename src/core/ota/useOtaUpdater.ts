import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

// ⚠️ මෙතනට ඔයාගේ GitHub Username එක දාන්න
const GITHUB_USER = 'sanukamora63-cyber';
const GITHUB_REPO = 'allion-os';
const OTA_RELEASE_API = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/releases/tags/ota-latest`;

export type OtaState = 'IDLE' | 'CHECKING' | 'DOWNLOADING' | 'READY_NEXT_BOOT' | 'UP_TO_DATE' | 'ERROR';

export function useOtaUpdater() {
  const [otaState, setOtaState] = useState<OtaState>('IDLE');
  const [currentVersion, setCurrentVersion] = useState<string>('1.0.0');
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [pendingBundleId, setPendingBundleId] = useState<string | null>(null);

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

      // New update found -> Download silently in background
      setLatestVersion(remoteVer);
      setOtaState('DOWNLOADING');

      const downloaded = await CapacitorUpdater.download({
        url: asset.browser_download_url,
        version: remoteVer,
      });

      // Stage update for next car ignition (safe — never reboots screen while driving!)
      await CapacitorUpdater.next({ id: downloaded.id });
      setPendingBundleId(downloaded.id);
      setOtaState('READY_NEXT_BOOT');
    } catch {
      setOtaState(silent ? 'IDLE' : 'ERROR');
    }
  }, []);

  const applyNow = useCallback(async () => {
    if (!pendingBundleId || !Capacitor.isNativePlatform()) return;
    try {
      await CapacitorUpdater.set({ id: pendingBundleId });
    } catch {}
  }, [pendingBundleId]);

  // Notify CapacitorUpdater that current bundle booted cleanly + run silent background check
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    CapacitorUpdater.notifyAppReady().catch(() => {});
    const timer = window.setTimeout(() => {
      checkForUpdate(true);
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [checkForUpdate]);

  return {
    otaState,
    currentVersion,
    latestVersion,
    checkForUpdate,
    applyNow,
  };
}