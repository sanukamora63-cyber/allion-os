import { useCallback, useEffect, useRef, useState } from 'react';
import { useCarStore } from '../store/useCarStore';

export type VoiceState = 'IDLE' | 'STANDBY' | 'LISTENING' | 'SPEAKING';

function playWakeChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.15, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.25);
    });
  } catch {}
}

const WAKE_REGEX =
  /\b(hey|hi|ok|okay|hello)?\s*(allion|alien|ali|allie|allen|ellen|alan|elian|elion|alian|lion|aly|ellion)\b/i;

export function useVoiceAssistant() {
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [heardLive, setHeardLive] = useState<string>('');
  const [reply, setReply] = useState<string>('Tap "HEY ALLION" to activate voice');

  const recognitionRef = useRef<any>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const wakeEnabledRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const awakeUntilRef = useRef<number>(0);
  const restartTimerRef = useRef<number | null>(null);
  const speakFallbackTimerRef = useRef<number | null>(null);

  // Sync voiceDucking so engine sound ONLY ducks during LISTENING/SPEAKING, never stays muted
  useEffect(() => {
    const shouldDuck = voiceState === 'LISTENING' || voiceState === 'SPEAKING';
    useCarStore.getState().setVoiceDucking(shouldDuck);
  }, [voiceState]);

  const spawnFreshListener = useCallback(() => {
    if (!wakeEnabledRef.current || isSpeakingRef.current) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setReply('Use Google Chrome or the Android APK for Voice.');
      setWakeWordEnabled(false);
      wakeEnabledRef.current = false;
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (isSpeakingRef.current) return;
      const awake = Date.now() < awakeUntilRef.current;
      setVoiceState(awake ? 'LISTENING' : 'STANDBY');
      if (!awake) setReply('Mic Active — Say "Hey Allion" or "Hey Ali"');
    };

    recognition.onresult = (event: any) => {
      if (isSpeakingRef.current) return;

      let latestChunk = '';
      let isFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        latestChunk += event.results[i][0].transcript;
        if (event.results[i].isFinal) isFinal = true;
      }

      const text = latestChunk.trim();
      if (!text) return;
      setHeardLive(text);

      const hasWakeWord = WAKE_REGEX.test(text);
      const isCurrentlyAwake = Date.now() < awakeUntilRef.current;

      if (hasWakeWord) {
        const afterWake = text.replace(WAKE_REGEX, '').trim();

        if (!isCurrentlyAwake) {
          playWakeChime();
          awakeUntilRef.current = Date.now() + 9000;
          setVoiceState('LISTENING');
          setReply('Listening... Say your command');
        }

        if (afterWake.length > 2 && isFinal) {
          awakeUntilRef.current = 0;
          executeCommandRef.current(afterWake);
        }
        return;
      }

      if (isCurrentlyAwake && isFinal && text.length > 1) {
        awakeUntilRef.current = 0;
        executeCommandRef.current(text);
      }
    };

    recognition.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        wakeEnabledRef.current = false;
        setWakeWordEnabled(false);
        setVoiceState('IDLE');
        setReply('Mic blocked! Allow microphone in Chrome settings.');
      }
    };

    recognition.onend = () => {
      if (!wakeEnabledRef.current || isSpeakingRef.current) {
        if (!isSpeakingRef.current) setVoiceState('IDLE');
        return;
      }
      if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = window.setTimeout(() => spawnFreshListener(), 350);
    };

    try {
      recognition.start();
    } catch {
      if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = window.setTimeout(() => spawnFreshListener(), 700);
    }
  }, []);

  const speak = useCallback(
    (text: string) => {
      setReply(text);
      setHeardLive('');
      isSpeakingRef.current = true;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }

      const finishSpeaking = () => {
        if (speakFallbackTimerRef.current) window.clearTimeout(speakFallbackTimerRef.current);
        if (!isSpeakingRef.current) return;
        isSpeakingRef.current = false;
        if (wakeEnabledRef.current) {
          setVoiceState('STANDBY');
          if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
          restartTimerRef.current = window.setTimeout(() => spawnFreshListener(), 300);
        } else {
          setVoiceState('IDLE');
        }
      };

      if (!('speechSynthesis' in window)) {
        finishSpeaking();
        return;
      }

      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 1.05;
      utteranceRef.current = utter;

      utter.onstart = () => setVoiceState('SPEAKING');
      utter.onend = finishSpeaking;
      utter.onerror = finishSpeaking;

      window.speechSynthesis.speak(utter);

      if (speakFallbackTimerRef.current) window.clearTimeout(speakFallbackTimerRef.current);
      speakFallbackTimerRef.current = window.setTimeout(finishSpeaking, 4200);
    },
    [spawnFreshListener]
  );

  const executeCommand = useCallback(
    (rawText: string) => {
      const cmd = rawText.toLowerCase().trim();
      const store = useCarStore.getState();

      // All 8 Active Sound Profiles via Voice
      if (
        cmd.includes('sound') ||
        cmd.includes('exhaust') ||
        cmd.includes('i8') ||
        cmd.includes('taycan') ||
        cmd.includes('amg') ||
        cmd.includes('v8') ||
        cmd.includes('lambo') ||
        cmd.includes('v10') ||
        cmd.includes('gtr') ||
        cmd.includes('gt-r') ||
        cmd.includes('supra') ||
        cmd.includes('2jz') ||
        cmd.includes('lfa') ||
        cmd.includes('v12') ||
        cmd.includes('lexus')
      ) {
        if (cmd.includes('off') || cmd.includes('mute') || cmd.includes('stop')) {
          store.setEngineSoundEnabled(false);
          speak('Engine sound off.');
          return;
        }
        if (cmd.includes('taycan') || cmd.includes('porsche')) {
          store.setEngineSoundProfile('TAYCAN');
          store.setEngineSoundEnabled(true);
          speak('Porsche Taycan electric sport sound active.');
          return;
        }
        if (cmd.includes('amg') || cmd.includes('v8')) {
          store.setEngineSoundProfile('AMG_V8');
          store.setEngineSoundEnabled(true);
          speak('AMG V8 Biturbo exhaust engaged.');
          return;
        }
        if (cmd.includes('lambo') || cmd.includes('v10')) {
          store.setEngineSoundProfile('LAMBO_V10');
          store.setEngineSoundEnabled(true);
          speak('Lamborghini V10 sound engaged.');
          return;
        }
        if (cmd.includes('gtr') || cmd.includes('gt-r')) {
          store.setEngineSoundProfile('GTR_V6');
          store.setEngineSoundEnabled(true);
          speak('GT-R twin turbo sound active.');
          return;
        }
        if (cmd.includes('supra') || cmd.includes('2jz')) {
          store.setEngineSoundProfile('SUPRA_2JZ');
          store.setEngineSoundEnabled(true);
          speak('Supra 2JZ sound engaged.');
          return;
        }
        if (cmd.includes('lfa') || cmd.includes('v12')) {
          store.setEngineSoundProfile('LFA_V12');
          store.setEngineSoundEnabled(true);
          speak('Lexus LFA high-rev sound active.');
          return;
        }
        if (cmd.includes('lexus') || cmd.includes('luxury')) {
          store.setEngineSoundProfile('LEXUS_V6');
          store.setEngineSoundEnabled(true);
          speak('Luxury V6 cabin sound active.');
          return;
        }
        store.setEngineSoundProfile('I8');
        store.setEngineSoundEnabled(true);
        speak('BMW i8 active sound engaged.');
        return;
      }

      if (cmd.includes('sport')) {
        store.setDriveMode('SPORT');
        speak('Sport mode engaged.');
        return;
      }
      if (cmd.includes('eco')) {
        store.setDriveMode('ECO');
        speak('Eco mode active.');
        return;
      }
      if (cmd.includes('normal')) {
        store.setDriveMode('NORMAL');
        speak('Normal mode active.');
        return;
      }
      if (cmd.includes('night') || cmd.includes('dark')) {
        if (!store.isNight) store.toggleNight();
        speak('Night mode on.');
        return;
      }
      if (cmd.includes('day') || cmd.includes('morning')) {
        if (store.isNight) store.toggleNight();
        speak('Daylight mode on.');
        return;
      }
      if (cmd.includes('headlight') || cmd.includes('light')) {
        if (cmd.includes('off') && store.headlightsOn) {
          store.toggleHeadlights();
          speak('Headlights off.');
          return;
        }
        if (cmd.includes('on') && !store.headlightsOn) {
          store.toggleHeadlights();
          speak('Headlights on.');
          return;
        }
        store.toggleHeadlights();
        speak(store.headlightsOn ? 'Headlights off.' : 'Headlights on.');
        return;
      }
      const limitMatch = cmd.match(/limit.*?(\d+)/);
      if (limitMatch) {
        const val = Math.max(40, Math.min(140, Number(limitMatch[1])));
        store.setSpeedLimit(val);
        speak(`Speed limit set to ${val}.`);
        return;
      }
      if (cmd.includes('navigate to') || cmd.includes('go to')) {
        const place = cmd.replace(/.*(navigate to|go to)/, '').trim();
        if (place) {
          speak(`Navigating to ${place}.`);
          window.open(
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`,
            '_blank'
          );
          return;
        }
      }
      if (cmd.includes('telemetry') || cmd.includes('timer')) {
        store.setActiveModule('TELEMETRY');
        speak('Opening telemetry.');
        return;
      }
      if (cmd.includes('map')) {
        store.setActiveModule('MAPS');
        speak('Opening maps.');
        return;
      }
      if (cmd.includes('media') || cmd.includes('music')) {
        store.setActiveModule('MEDIA');
        speak('Opening media.');
        return;
      }
      if (cmd.includes('setting') || cmd.includes('control')) {
        store.setActiveModule('SETTINGS');
        speak('Opening sound studio and controls.');
        return;
      }
      if (cmd.includes('home') || cmd.includes('close')) {
        store.setActiveModule('HOME');
        speak('Home screen.');
        return;
      }
      if (cmd.includes('reset trip')) {
        store.resetTrip();
        speak('Trip reset.');
        return;
      }
      if (cmd.includes('speed')) {
        speak(`Speed is ${Math.round(store.speed)} kilometers per hour.`);
        return;
      }
      if (cmd.includes('brake') || cmd.includes('stop')) {
        store.setSpeed(0);
        speak('Stopping.');
        return;
      }

      speak(`Heard "${rawText}". Try AMG V8, Lambo V10, Sport mode, or Night mode.`);
    },
    [speak]
  );

  const executeCommandRef = useRef(executeCommand);
  useEffect(() => {
    executeCommandRef.current = executeCommand;
  }, [executeCommand]);

  const toggleWakeWord = useCallback(() => {
    if (wakeEnabledRef.current) {
      wakeEnabledRef.current = false;
      awakeUntilRef.current = 0;
      isSpeakingRef.current = false;
      setWakeWordEnabled(false);
      setVoiceState('IDLE');
      setHeardLive('');
      setReply('Hands-free voice paused');
      if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
      try {
        recognitionRef.current?.abort();
      } catch {}
    } else {
      wakeEnabledRef.current = true;
      setWakeWordEnabled(true);
      playWakeChime();
      spawnFreshListener();
    }
  }, [spawnFreshListener]);

  const triggerManualListen = useCallback(() => {
    playWakeChime();
    awakeUntilRef.current = Date.now() + 9000;
    setVoiceState('LISTENING');
    setReply('Listening... Say your command');
    wakeEnabledRef.current = true;
    setWakeWordEnabled(true);
    isSpeakingRef.current = false;
    spawnFreshListener();
  }, [spawnFreshListener]);

  useEffect(() => {
    return () => {
      wakeEnabledRef.current = false;
      useCarStore.getState().setVoiceDucking(false);
      if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
      if (speakFallbackTimerRef.current) window.clearTimeout(speakFallbackTimerRef.current);
      try {
        recognitionRef.current?.abort();
      } catch {}
    };
  }, []);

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