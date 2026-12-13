import React from 'react';

export const OfficialAppLogo: React.FC<{ id: string; size?: number }> = ({ id, size = 40 }) => {
  const key = id.toLowerCase();

    // Official Apple CarPlay Emblem
  if (key.includes('carplay') || key.includes('zlink') || key.includes('tlink') || key.includes('autokit')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect x="2" y="2" width="44" height="44" rx="11" fill="#0A84FF" />
        <path d="M24 10C16.27 10 10 16.27 10 24C10 31.73 16.27 38 24 38C31.73 38 38 31.73 38 24" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" opacity="0.35" />
        <polygon points="20,16.5 20,31.5 33,24" fill="#FFFFFF" />
      </svg>
    );
  }
  // Official YouTube Logo
  if (key.includes('youtube.music') || key.includes('ytmusic') || key.includes('youtube music')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="22" fill="#FF0000" />
        <circle cx="24" cy="24" r="13" stroke="#FFFFFF" strokeWidth="2.4" fill="none" />
        <polygon points="20.5,18 20.5,30 31,24" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('youtube')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect x="3" y="9" width="42" height="30" rx="9" fill="#FF0000" />
        <polygon points="20,17 20,31 32,24" fill="#FFFFFF" />
      </svg>
    );
  }

  // Official Spotify Logo
  if (key.includes('spotify')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="22" fill="#1DB954" />
        <path d="M13 18.5C20 16.5 29.5 17 35.5 20.5" stroke="#000000" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M14.8 25C20.5 23.3 28.2 23.8 33.2 26.8" stroke="#000000" strokeWidth="2.7" strokeLinecap="round" />
        <path d="M16.5 31.2C21.2 30 27.2 30.4 31 32.8" stroke="#000000" strokeWidth="2.3" strokeLinecap="round" />
      </svg>
    );
  }

  // Official Google Maps Logo
  if (key.includes('maps')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect x="2" y="2" width="44" height="44" rx="12" fill="#1A1D24" />
        <path d="M24 7C16.8 7 11 12.8 11 20C11 29.8 24 41 24 41C24 41 37 29.8 37 20C37 12.8 31.2 7 24 7Z" fill="#34A853" />
        <path d="M24 7C19.5 7 15.5 9.3 13.2 12.8L24 21.8V7Z" fill="#EA4335" />
        <path d="M24 7V21.8L34.8 12.8C32.5 9.3 28.5 7 24 7Z" fill="#4285F4" />
        <path d="M13.2 12.8C11.8 14.9 11 17.4 11 20C11 23.8 13.4 28.1 16.5 32L24 21.8L13.2 12.8Z" fill="#FBBC05" />
        <circle cx="24" cy="20" r="5.5" fill="#FFFFFF" />
      </svg>
    );
  }

  // Official Waze Logo
  if (key.includes('waze')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect x="2" y="2" width="44" height="44" rx="12" fill="#33CCFF" />
        <path d="M14 29C12 29 10 27 11 25C12.5 22 13 13 24 13C34 13 37 19.5 36.5 25C36 30 31.5 34 25 34H17C15 34 14 31 14 29Z" fill="#FFFFFF" stroke="#111827" strokeWidth="2.2" />
        <circle cx="21" cy="22" r="2" fill="#111827" />
        <circle cx="29" cy="22" r="2" fill="#111827" />
        <path d="M21 27C22.5 29 27.5 29 29 27" stroke="#111827" strokeWidth="2" strokeLinecap="round" />
        <circle cx="19" cy="35.5" r="3" fill="#111827" />
        <circle cx="30" cy="35.5" r="3" fill="#111827" />
      </svg>
    );
  }

  // Official Google Chrome Logo
  if (key.includes('chrome') || key.includes('browser')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="21" fill="#FBBC05" />
        <path d="M24 3C32.4 3 39.6 7.9 43 15H24C19 15 15 19 15 24C15 26 15.6 27.8 16.7 29.3L7.1 12.6C10.8 6.8 17 3 24 3Z" fill="#EA4335" />
        <path d="M7.1 12.6L16.7 29.3C18.3 31.5 21 33 24 33C25.5 33 27 32.6 28.2 31.9L20.8 44.7C10.7 43.2 3 34.5 3 24C3 19.8 4.5 15.8 7.1 12.6Z" fill="#34A853" />
        <circle cx="24" cy="24" r="8.5" fill="#FFFFFF" />
        <circle cx="24" cy="24" r="6.5" fill="#4285F4" />
      </svg>
    );
  }

  // Official WhatsApp Logo
  if (key.includes('whatsapp')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="22" fill="#25D366" />
        <path d="M16.5 16.5C15.5 17.5 15 19.5 15.8 22C17.2 26.2 21.8 30.8 26 32.2C28.5 33 30.5 32.5 31.5 31.5L32.8 29.8C33.3 29.1 33.1 28.1 32.4 27.6L29.6 25.8C28.9 25.4 28 25.6 27.5 26.2L26.6 27.3C24.4 26.3 21.7 23.6 20.7 21.4L21.8 20.5C22.4 20 22.6 19.1 22.2 18.4L20.4 15.6C19.9 14.9 18.9 14.7 18.2 15.2L16.5 16.5Z" fill="#FFFFFF" />
      </svg>
    );
  }

  // Official Bluetooth Logo
  if (key.includes('bluetooth') || key.includes('.bt') || key.includes('bt ')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect x="4" y="4" width="40" height="40" rx="12" fill="#0082FC" />
        <path d="M18 16L31 29L24 36V12L31 19L18 32" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // FM Radio Official Automotive Emblem
  if (key.includes('radio') || key.includes('tuner')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect x="4" y="4" width="40" height="40" rx="12" fill="#0EA5E9" />
        <circle cx="24" cy="25" r="3.5" fill="#FFFFFF" />
        <path d="M17.5 19C14.5 22 14.5 28 17.5 31" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M30.5 19C33.5 22 33.5 28 30.5 31" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M13 14.5C8 19.5 8 30.5 13 35.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
        <path d="M35 14.5C40 19.5 40 30.5 35 35.5" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
      </svg>
    );
  }

  // DSP Equalizer Official Audio Emblem
  if (key.includes('equalizer') || key.includes('dsp') || key.includes('.eq')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect x="4" y="4" width="40" height="40" rx="12" fill="#E6A94C" />
        <line x1="15" y1="14" x2="15" y2="34" stroke="#0B0C10" strokeWidth="3" strokeLinecap="round" />
        <circle cx="15" cy="20" r="3.2" fill="#FFFFFF" stroke="#0B0C10" strokeWidth="2" />
        <line x1="24" y1="14" x2="24" y2="34" stroke="#0B0C10" strokeWidth="3" strokeLinecap="round" />
        <circle cx="24" cy="28" r="3.2" fill="#FFFFFF" stroke="#0B0C10" strokeWidth="2" />
        <line x1="33" y1="14" x2="33" y2="34" stroke="#0B0C10" strokeWidth="3" strokeLinecap="round" />
        <circle cx="33" cy="18" r="3.2" fill="#FFFFFF" stroke="#0B0C10" strokeWidth="2" />
      </svg>
    );
  }

  // Android Settings Official Emblem
  if (key.includes('setting')) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <rect x="4" y="4" width="40" height="40" rx="12" fill="#475569" />
        <circle cx="24" cy="24" r="7" stroke="#FFFFFF" strokeWidth="3.2" />
        <path d="M24 11V14M24 34V37M11 24H14M34 24H37M14.8 14.8L17 17M31 31L33.2 33.2M33.2 14.8L31 17M17 31L14.8 33.2" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }

  return null;
};