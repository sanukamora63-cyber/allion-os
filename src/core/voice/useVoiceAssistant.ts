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
  if (onDone) setTimeout(onDone, 1100);
}

export function useVoiceAssistant() {
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [wakeWordEnabled, setWakeWordEnabled] = useState<boolean>(false);
  const [heardLive, setHeardLive] = useState<string>('');
  const [reply, setReply] = useState<string>('Say "Hey Allion" or tap Mic');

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
        say('Sport mode active.');
      } else if (cmd.includes('eco')) {
        useCarStore.setState({ driveMode: 'ECO' });
        say('Eco mode active.');
      } else if (cmd.includes('normal') || cmd.includes('comfort')) {
        useCarStore.setState({ driveMode: 'NORMAL' });
        say('Normal mode active.');
      } else if (cmd.includes('radio') || cmd.includes('fm')) {
        say('Opening FM Radio.');
        CarHardware.launchCarFunction('RADIO');
      } else if (cmd.includes('bluetooth') || cmd.includes('phone') || cmd.includes('call')) {
        say('Opening Bluetooth.');
        CarHardware.launchCarFunction('BLUETOOTH');
      } else if (cmd.includes('equalizer') || cmd.includes('eq') || cmd.includes('bass')) {
        say('Opening Equalizer.');
        CarHardware.launchCarFunction('EQUALIZER');
      } else if (cmd.includes('youtube')) {
        say('Opening YouTube.');
        CarHardware.launchCarFunction('YOUTUBE');
      } else if (cmd.includes('spotify') || cmd.includes('open music')) {
        say('Opening Music.');
        CarHardware.launchCarFunction('SPOTIFY');
      } else if (cmd.includes('next song') || cmd.includes('next track') || cmd.includes('skip')) {
        CarHardware.mediaControl('next');
        say('Next track.');
      } else if (cmd.includes('previous') || cmd.includes('back track')) {
        CarHardware.mediaControl('prev');
        say('Previous track.');
      } else if (cmd.includes('pause') || cmd.includes('play music') || cmd.includes('resume')) {
        CarHardware.mediaControl('play_pause');
        say('Media toggled.');
      } else if (cmd.includes('kandy')) {
        say('Navigating to Kandy.');
        CarHardware.openGeoIntent('geo:0,0?q=Kandy,Sri+Lanka');
      } else if (cmd.includes('colombo')) {
        say('Navigating to Colombo.');
        CarHardware.openGeoIntent('geo:0,0?q=Colombo,Sri+Lanka');
      } else if (cmd.includes('fuel') || cmd.includes('petrol') || cmd.includes('shed')) {
        say('Finding fuel stations.');
        CarHardware.openGeoIntent('geo:0,0?q=Fuel+Station+near+me');
      } else if (cmd.includes('map') || cmd.includes('navigate')) {
        say('Opening Maps.');
        CarHardware.launchCarFunction('MAPS');
      } else if (cmd.includes('night')) {
        useCarStore.setState({ isNight: true });
        say('Night mode active.');
      } else if (cmd.includes('day') || cmd.includes('morning')) {
        useCarStore.setState({ isNight: false });
        say('Day mode active.');
      } else if (cmd.includes('rain')) {
        store.toggleRain();
        say(store.isRaining ? 'Rain mode off.' : 'Rain mode on.');
      } else if (cmd.includes('headlight') || cmd.includes('light')) {
        store.toggleHeadlights();
        say(store.headlightsOn ? 'Lights off.' : 'Lights on.');
      } else if (cmd.includes('speed') || cmd.includes('how fast')) {
        say(`Speed is ${store.speed.toFixed(1)} kilometers per hour.`);
      } else if (cmd.includes('share location') || cmd.includes('sos')) {
        const g = (window as any).__allionGps;
        if (g && g.lat !== null) {
          CarHardware.shareText(`Allion 240 GPS: https://maps.google.com/?q=${g.lat},${g.lng}`);
          say('Sharing live GPS location.');
        } else {
          say('GPS position not locked yet.');
        }
      } else if (cmd.includes('home') || cmd.includes('close')) {
        store.setActiveModule('HOME');
        say('Vehicle screen active.');
      } else if (cmd.includes('apps')) {
        store.setActiveModule('APPS');
        say('Opening Apps.');
      } else if (cmd.includes('settings') || cmd.includes('setup')) {
        store.setActiveModule('SETTINGS');
        say('Opening Setup.');
      } else if (cmd.includes('hello') || cmd.includes('hi') || cmd.includes('allion') || cmd.includes('alien')) {
        say('Yes Sankalpa, ready.');
      } else {
        say(`Heard "${rawInput}".`);
      }
    },
    [say]
  );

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
        lower.includes('alayan');

      if (manualActiveRef.current) {
        manualActiveRef.current = false;
        executeCommand(text);
      } else if (wakeEnabledRef.current && hasWake) {
        const cleaned = lower.replace(/hey\s+allion|hey\s+alien|hey\s+ali|allion|alien/gi, '').trim();
        executeCommand(cleaned || 'hello allion');
      }
      setTimeout(() => setHeardLive(''), 2200);
    }).then((h) => { resHandle = h; });

    CarHardware.onVoiceState(({ state, error }) => {
      if (state === 'UNAVAILABLE' || state === 'NO_PERMISSION') {
        setWakeWordEnabled(false);
        wakeEnabledRef.current = false;
        setVoiceState('IDLE');
        setReply(state === 'NO_PERMISSION' ? 'Allow Mic permission' : 'Google speech engine needed');
      } else if (state === 'LISTENING') {
        setVoiceState('LISTENING');
      } else if (state === 'STANDBY') {
        setVoiceState('STANDBY');
      } else if (state === 'IDLE') {
        if (!wakeEnabledRef.current) setVoiceState('IDLE');
        if (error && manualActiveRef.current) {
          manualActiveRef.current = false;
          setReply('Try speaking again.');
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
        setReply('Use Android Mic for Voice');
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
            setTimeout(() => setHeardLive(''), 1800);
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
        setReply('Say "Hey Allion"...');
        await CarHardware.startVoiceListening(true);
      } else {
        await CarHardware.stopVoiceListening();
        setReply('Standby off');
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
    setReply('Listening...');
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