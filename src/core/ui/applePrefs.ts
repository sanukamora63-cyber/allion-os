export type StudioBgTone = 'SHOWROOM_PHOTO' | 'SPACE_GRAY' | 'MIDNIGHT' | 'TITANIUM';
export type AppleAccent = 'BLUE' | 'GOLD' | 'WHITE' | 'GREEN';
export type SpeedUnit = 'KMH' | 'MPH';

export interface ApplePrefs {
  studioTone: StudioBgTone;
  accent: AppleAccent;
  speedUnit: SpeedUnit;
  overspeedVoice: boolean;
  autoNightDim: boolean;
  lang: 'EN' | 'SI';
}

const PREFS_KEY = 'allion_apple_prefs_v2';

export const DEFAULT_APPLE_PREFS: ApplePrefs = {
  studioTone: 'SHOWROOM_PHOTO',
  accent: 'BLUE',
  speedUnit: 'KMH',
  overspeedVoice: true,
  autoNightDim: false,
  lang: 'EN',
};

export function getApplePrefs(): ApplePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { ...DEFAULT_APPLE_PREFS, ...JSON.parse(raw) };
  } catch {}
  return DEFAULT_APPLE_PREFS;
}

export function saveApplePrefs(next: ApplePrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event('allion-prefs-changed'));
}

export function getAccentHex(accent: AppleAccent): string {
  switch (accent) {
    case 'GOLD': return '#E6A94C';
    case 'WHITE': return '#F5F5F7';
    case 'GREEN': return '#30D158';
    default: return '#0A84FF';
  }
}

export function getStudioBackgroundCss(tone: StudioBgTone): string {
  switch (tone) {
    case 'MIDNIGHT':
      return 'linear-gradient(180deg, #101624 0%, #182236 52%, #233049 74%, #121826 100%)';
    case 'TITANIUM':
      return 'linear-gradient(180deg, #1d1e22 0%, #2a2c32 52%, #383b44 74%, #1c1d21 100%)';
    case 'SPACE_GRAY':
      return 'linear-gradient(180deg, #15171e 0%, #1e222c 50%, #2d3240 74%, #171a22 100%)';
    default:
      // Fallback underneath showroom-bg.jpg
      return 'linear-gradient(180deg, #15171e 0%, #1e222c 50%, #2d3240 74%, #171a22 100%)';
  }
}