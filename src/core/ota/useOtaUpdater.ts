export type OtaState = 'IDLE' | 'CHECKING' | 'AVAILABLE' | 'DOWNLOADING' | 'READY_NEXT_BOOT' | 'UP_TO_DATE' | 'ERROR';

export function useOtaUpdater() {
  return {
    otaState: 'UP_TO_DATE' as OtaState,
    currentVersion: 'FINAL',
    latestVersion: null as string | null,
    errorDetail: null as string | null,
    dismissed: true,
    checkForUpdate: async (_silent?: boolean) => {},
    installUpdateNow: async () => {},
    applyNow: async () => {},
    openDirectApk: () => {},
    dismissUpdate: () => {},
  };
}
