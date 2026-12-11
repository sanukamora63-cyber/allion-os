import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useCarStore } from '../store/useCarStore';
import { CarHardware } from '../native/carHardware';

export type VoiceState = 'IDLE' | 'STANDBY' | 'LISTENING' | 'SPEAKING';

function speakVoiceReply(text: string, onDone?: () => void) {
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 1.0;
      u.onend = () => onDone && onDone();
      u.onerror = () => onDone && onDone();
      window.speechSynthesis.speak(u);
      return;
    }
  } catch {}
  if (onDone) setTimeout(onDone, 1200);
}

export function useVoiceAssistant() {
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [wakeWordEnabled, setWakeWordEnabled] = useState<boolean>(false);
  const [heardLive, setHeardLive] = useState<string>('');
  const [reply, setReply] = useState<string>('Tap Mic or enable "Hey Allion"');

  const webRecRef = useRef<any>(null);
  const wakeEnabledRef = useRef<boolean>(false);
  const manualActiveRef = useRef<boolean>(false);

  const say = useCallback((msg: string) => {
    setReply(msg);
    setVoiceState('SPEAKING');
    speakVoiceReply(msg, () => {
      setVoiceState(wakeEnabledRef.current ? 'STANDBY' : 'IDLE');
    });
  }, []);

  const executeCommand = useCallback(
    (rawInput: string) => {
      const cmd = rawInput.toLowerCase().trim();
      if (!cmd) return;
      const store = useCarStore.getState();

      if (cmd.includes('sport')) {
        useCarStore.setState({ driveMode: 'SPORT' });
        say('Sport mode activated.');
      } else if (cmd.includes('eco')) {
        useCarStore.setState({ driveMode: 'ECO' });
        say('Eco efficiency mode activated.');
      } else if (cmd.includes('normal') || cmd.includes('comfort')) {
        useCarStore.setState({ driveMode: 'NORMAL' });
        say('Normal drive mode active.');
      } else if (cmd.includes('radio') || cmd.includes('fm')) {
        say('Opening FM Radio.');
        CarHardware.launchCarFunction('RADIO');
      } else if (cmd.includes('bluetooth') || cmd.includes('phone') || cmd.includes('call')) {
        say('Opening Bluetooth phone.');
        CarHardware.launchCarFunction('BLUETOOTH');
      } else if (cmd.includes('equalizer') || cmd.includes('eq') || cmd.includes('bass')) {
        say('Opening sound equalizer.');
        CarHardware.launchCarFunction('EQUALIZER');
      } else if (cmd.includes('youtube')) {
        say('Opening YouTube.');
        CarHardware.launchCarFunction('YOUTUBE');
      } else if (cmd.includes('spotify') || cmd.includes('open music')) {
        say('Opening music player.');
        CarHardware.launchCarFunction('SPOTIFY');
      } else if (cmd.includes('next song') || cmd.includes('next track') || cmd.includes('skip')) {
        CarHardware.mediaControl('next');
        say('Skipping to next track.');
      } else if (cmd.includes('previous') || cmd.includes('back track')) {
        CarHardware.mediaControl('prev');
        say('Playing previous track.');
      } else if (cmd.includes('pause') || cmd.includes('play music') || cmd.includes('resume')) {
        CarHardware.mediaControl('play_pause');
        say('Toggling media playback.');
      } else if (cmd.includes('kandy')) {
        say('Navigating to Kandy.');
        CarHardware.openGeoIntent('geo:0,0?q=Kandy,Sri+Lanka');
      } else if (cmd.includes('colombo')) {
        say('Navigating to Colombo.');
        CarHardware.openGeoIntent('geo:0,0?q=Colombo,Sri+Lanka');
      } else if (cmd.includes('fuel') || cmd.includes('petrol') || cmd.includes('shed')) {
        say('Finding nearest fuel station.');
        CarHardware.openGeoIntent('geo:0,0?q=Fuel+Station+near+me');
      } else if (cmd.includes('map') || cmd.includes('navigate')) {
        say('Opening GPS navigation.');
        CarHardware.launchCarFunction('MAPS');
      } else if (cmd.includes('night')) {
        useCarStore.setState({ isNight: true });
        say('Night theme activated.');
      } else if (cmd.includes('day') || cmd.includes('morning')) {
        useCarStore.setState({ isNight: false });
        say('Daytime theme activated.');
      } else if (cmd.includes('rain')) {
        store.toggleRain();
        say(store.isRaining ? 'Rain mode off.' : 'Rain mode activated.');
      } else if (cmd.includes('headlight') || cmd.includes('light')) {
        store.toggleHeadlights();
        say(store.headlightsOn ? 'Headlights off.' : 'Headlights on.');
      } else if (cmd.includes('sound off') || cmd.includes('mute engine')) {
        useCarStore.setState({ engineSoundEnabled: false });
        say('Engine sound muted.');
      } else if (cmd.includes('sound on') || cmd.includes('engine sound') || cmd.includes('bmw') || cmd.includes('i8')) {
        useCarStore.setState({ engineSoundEnabled: true });
        say('Engine acoustics active.');
      } else if (cmd.includes('speed') || cmd.includes('how fast')) {
        say(`Current speed is ${store.speed.toFixed(1)} kilometers per hour.`);
      } else if (cmd.includes('park') || cmd.includes('save location')) {
        const gps = (window as any).__allionGps;
        if (gps && gps.lat !== null) {
          localStorage.setItem(
            'allion_parked_pin',
            JSON.stringify({
              lat: Number(gps.lat.toFixed(5)),
              lng: Number(gps.lng.toFixed(5)),
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            })
          );
          say('Parking GPS coordinates saved.');
        } else {
          say('Waiting for GPS lock to save parking spot.');
        }
      } else if (cmd.includes('home') || cmd.includes('close')) {
        store.setActiveModule('HOME');
        say('Returning to main cockpit.');
      } else if (cmd.includes('apps')) {
        store.setActiveModule('APPS');
        say('Opening car apps.');
      } else if (cmd.includes('settings') || cmd.includes('studio')) {
        store.setActiveModule('SETTINGS');
        say('Opening system studio.');
      } else if (cmd.includes('hello') || cmd.includes('hi') || cmd.includes('allion') || cmd.includes('alien')) {
        say('Yes Sankalpa, Allion OS is ready. How can I help?');
      } else {
        say(`Heard "${rawInput}". Try Sport mode, Radio, Maps, or Bluetooth.`);
      }
    },
    [say]
  );

  // Bind Native Android SpeechRecognizer events
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let resHandle: { remove: () => Promise<void> } | null = null;
    let stateHandle: { remove: () => Promise<void> } | null = null;

    CarHardware.onVoiceResult(({ text, isFinal }) => {
      if (!text) return;
      setHeardLive(text);
      if (!isFinal) return;

      const lower = text.toLowerCase();
      const hasWake =
        lower.includes('allion') ||
        lower.includes('alien') ||
        lower.includes('hey ali') ||
        lower.includes('alayan') ||
        lower.includes('aaliyah');

      if (manualActiveRef.current) {
        manualActiveRef.current = false;
        executeCommand(text);
      } else if (wakeEnabledRef.current && hasWake) {
        const cleaned = lower
          .replace(/hey\s+allion|hey\s+alien|hey\s+ali|allion|alien/gi, '')
          .trim();
        executeCommand(cleaned || 'hello allion');
      }
      setTimeout(() => setHeardLive(''), 2500);
    }).then((h) => { resHandle = h; });

    CarHardware.onVoiceState(({ state, error }) => {
      if (state === 'UNAVAILABLE') {
        setWakeWordEnabled(false);
        wakeEnabledRef.current = false;
        setVoiceState('IDLE');
        setReply('Install Google App on Head Unit to enable Voice');
      } else if (state === 'NO_PERMISSION') {
        setWakeWordEnabled(false);
        wakeEnabledRef.current = false;
        setVoiceState('IDLE');
        setReply('Allow Microphone permission for Voice');
      } else if (state === 'LISTENING') {
        setVoiceState('LISTENING');
      } else if (state === 'STANDBY') {
        setVoiceState('STANDBY');
      } else if (state === 'IDLE') {
        if (!wakeEnabledRef.current) setVoiceState('IDLE');
        if (error && manualActiveRef.current) {
          manualActiveRef.current = false;
          setReply('Did not catch that. Tap Mic and speak clearly.');
        }
      }
    }).then((h) => { stateHandle = h; });

    return () => {
      resHandle?.remove().catch(() => {});
      stateHandle?.remove().catch(() => {});
      CarHardware.stopVoiceListening();
    };
  }, [executeCommand]);

  const startWebSpeech = useCallback(
    (continuous: boolean) => {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) {
        setReply('Use Android Head Unit Mic for Voice');
        return;
      }
      try {
        if (webRecRef.current) webRecRef.current.stop();
        const rec = new SR();
        rec.lang = 'en-US';
        rec.interimResults = true;
        rec.continuous = continuous;
        rec.onstart = () => setVoiceState(continuous ? 'STANDBY' : 'LISTENING');
        rec.onresult = (e: any) => {
          const last = e.results[e.results.length - 1];
          const txt = last[0]?.transcript || '';
          setHeardLive(txt);
          if (last.isFinal) {
            const lower = txt.toLowerCase();
            if (!continuous || lower.includes('allion') || lower.includes('alien') || lower.includes('ali')) {
              const cleaned = lower.replace(/hey\s+allion|hey\s+alien|hey\s+ali|allion|alien/gi, '').trim();
              executeCommand(cleaned || txt);
            }
            setTimeout(() => setHeardLive(''), 2000);
          }
        };
        rec.onend = () => {
          if (wakeEnabledRef.current) {
            setTimeout(() => { if (wakeEnabledRef.current) startWebSpeech(true); }, 400);
          } else {
            setVoiceState('IDLE');
          }
        };
        webRecRef.current = rec;
        rec.start();
      } catch {
        setVoiceState('IDLE');
      }
    },
    [executeCommand]
  );

  const toggleWakeWord = useCallback(async () => {
    const next = !wakeEnabledRef.current;
    wakeEnabledRef.current = next;
    setWakeWordEnabled(next);

    if (Capacitor.isNativePlatform()) {
      if (next) {
        setReply('Listening for "Hey Allion"...');
        await CarHardware.startVoiceListening(true);
      } else {
        await CarHardware.stopVoiceListening();
        setReply('Wake word paused. Tap Mic anytime.');
      }
    } else {
      if (next) startWebSpeech(true);
      else {
        webRecRef.current?.stop();
        setVoiceState('IDLE');
      }
    }
  }, [startWebSpeech]);

  const triggerManualListen = useCallback(async () => {
    manualActiveRef.current = true;
    setHeardLive('');
    setReply('Listening — speak a command...');
    if (Capacitor.isNativePlatform()) {
      setVoiceState('LISTENING');
      await CarHardware.startVoiceListening(wakeEnabledRef.current);
    } else {
      startWebSpeech(false);
    }
  }, [startWebSpeech]);

  return {
    voiceState,
    wakeWordEnabled,
    heardLive,
    reply,
    toggleWakeWord,
    triggerManualListen,
    executeCommand,
  };
}