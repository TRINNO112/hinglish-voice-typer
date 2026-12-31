import { useState, useRef, useCallback, useEffect } from 'react';
import { playStartSound, playStopSound } from '../utils/audio';

const SILENCE_HANGOVER_MS = 1100;
const MAX_SEGMENT_MS = 12000;
const MIN_SPEECH_MS = 220;
const IDLE_ROLLOVER_MS = 4500;

function getAdaptiveBitrate() {
  if (typeof navigator === 'undefined') return 16000;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return 16000;
  if (conn.saveData || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g') {
    return 12000;
  }
  return 16000;
}

function pickAudioMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4'
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported?.(type)) return type;
    } catch {
      // ignore unsupported checks
    }
  }
  return '';
}

function normalizeMimeType(raw) {
  const base = String(raw || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-m4a' || base === 'audio/aac') return 'audio/mp4';
  if (
    base === 'audio/webm' ||
    base === 'audio/mp4' ||
    base === 'audio/ogg' ||
    base === 'audio/wav' ||
    base === 'audio/mpeg' ||
    base === 'audio/mp3'
  ) {
    return base;
  }
  return 'audio/webm';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : '');
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode audio'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Single-stream microphone recorder with adaptive Voice Activity Detection (VAD).
 * Eliminates the Android/Safari mic-lock collision caused by running SpeechRecognition
 * and getUserMedia simultaneously, and captures real audio clips so Gemini can detect
 * speaker identity (Author 1 vs Author 2+), vocal tone/emotion, and Hinglish transcript.
 */
export function useSmartVoiceCapture({
  soundEnabled = true,
  onTurnAudio = null,
  onFallbackNeeded = null
}) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [errorStatus, setErrorStatus] = useState('');
  const [supported, setSupported] = useState(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
    return Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
  });

  const activeRef = useRef(false);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const pollTimerRef = useRef(null);
  const wakeLockRef = useRef(null);
  const mimeTypeRef = useRef('');

  const noiseFloorRef = useRef(0.015);
  const segStartAtRef = useRef(0);
  const hasSpeechRef = useRef(false);
  const speechStartAtRef = useRef(0);
  const lastVoiceAtRef = useRef(0);
  const pendingCountRef = useRef(0);
  const discardSegmentRef = useRef(false);
  const stopAfterFlushRef = useRef(false);

  const soundEnabledRef = useRef(soundEnabled);
  const onTurnAudioRef = useRef(onTurnAudio);
  const onFallbackNeededRef = useRef(onFallbackNeeded);

  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
  useEffect(() => { onTurnAudioRef.current = onTurnAudio; }, [onTurnAudio]);
  useEffect(() => { onFallbackNeededRef.current = onFallbackNeeded; }, [onFallbackNeeded]);

  const releaseWakeLock = useCallback(async () => {
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch {
      wakeLockRef.current = null;
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.wakeLock?.request) return;
    try {
      wakeLockRef.current = await navigator.wakeLock.request('screen');
      wakeLockRef.current.addEventListener?.('release', () => {
        wakeLockRef.current = null;
      });
    } catch {
      // Optional enhancement
    }
  }, []);

  const cleanupHardware = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    recorderRef.current = null;
    chunksRef.current = [];
    hasSpeechRef.current = false;
    setIsSpeaking(false);
    setMicLevel(0);
    releaseWakeLock();
  }, [releaseWakeLock]);

  const startNextSegment = useCallback(() => {
    if (!activeRef.current || !streamRef.current) return;

    const chosenMime = mimeTypeRef.current;
    const bitrate = getAdaptiveBitrate();
    let recorder;
    try {
      const options = chosenMime
        ? { mimeType: chosenMime, audioBitsPerSecond: bitrate }
        : { audioBitsPerSecond: bitrate };
      recorder = new MediaRecorder(streamRef.current, options);
    } catch {
      try {
        recorder = new MediaRecorder(streamRef.current);
      } catch {
        activeRef.current = false;
        setIsListening(false);
        setSupported(false);
        cleanupHardware();
        onFallbackNeededRef.current?.('unsupported');
        return;
      }
    }

    chunksRef.current = [];
    segStartAtRef.current = Date.now();
    hasSpeechRef.current = false;
    speechStartAtRef.current = 0;
    lastVoiceAtRef.current = 0;
    discardSegmentRef.current = false;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      const capturedChunks = chunksRef.current;
      const shouldDiscard = discardSegmentRef.current;
      const hadSpeech = hasSpeechRef.current;
      const speechMs = hadSpeech && speechStartAtRef.current
        ? Math.max(0, (lastVoiceAtRef.current || Date.now()) - speechStartAtRef.current)
        : 0;
      const rawMime = recorder.mimeType || chosenMime || 'audio/webm';

      chunksRef.current = [];
      hasSpeechRef.current = false;
      setIsSpeaking(false);

      // Immediately spin up next segment on the SAME stream so zero syllables are missed
      if (activeRef.current && !stopAfterFlushRef.current) {
        startNextSegment();
      } else if (stopAfterFlushRef.current) {
        stopAfterFlushRef.current = false;
        cleanupHardware();
      }

      if (shouldDiscard || !hadSpeech || speechMs < MIN_SPEECH_MS || capturedChunks.length === 0) {
        return;
      }

      const blob = new Blob(capturedChunks, { type: rawMime });
      if (blob.size < 450) return;

      pendingCountRef.current += 1;
      setIsProcessing(true);
      try {
        const base64 = await blobToBase64(blob);
        if (base64 && onTurnAudioRef.current) {
          await onTurnAudioRef.current({
            audioBase64: base64,
            mimeType: normalizeMimeType(rawMime),
            durationMs: speechMs,
            sizeBytes: blob.size
          });
        }
      } catch {
        // Handled cleanly by caller
      } finally {
        pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
        setIsProcessing(pendingCountRef.current > 0);
      }
    };

    recorderRef.current = recorder;
    try {
      recorder.start(250);
    } catch {
      cleanupHardware();
      activeRef.current = false;
      setIsListening(false);
    }
  }, [cleanupHardware]);

  const flushCurrentSegment = useCallback((discard = false) => {
    discardSegmentRef.current = discard;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        if (!discard && rec.state === 'recording' && typeof rec.requestData === 'function') {
          rec.requestData();
        }
        rec.stop();
      } catch {
        if (activeRef.current && !stopAfterFlushRef.current) {
          startNextSegment();
        }
      }
    } else if (stopAfterFlushRef.current) {
      stopAfterFlushRef.current = false;
      cleanupHardware();
    }
  }, [cleanupHardware, startNextSegment]);

  const start = useCallback(async () => {
    if (activeRef.current) return true;
    setErrorStatus('');

    const isSecure = typeof window !== 'undefined' && (
      window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    );
    if (!isSecure) {
      setErrorStatus('Microphone requires HTTPS. Open your Netlify HTTPS link (or localhost) to record.');
      return false;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setSupported(false);
      onFallbackNeededRef.current?.('unsupported');
      return false;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      setSupported(false);
      onFallbackNeededRef.current?.('unsupported');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      mimeTypeRef.current = pickAudioMimeType();
      noiseFloorRef.current = 0.015;
      stopAfterFlushRef.current = false;
      activeRef.current = true;

      setIsListening(true);
      requestWakeLock();
      if (soundEnabledRef.current) playStartSound();

      startNextSegment();

      const buffer = new Float32Array(analyser.fftSize);
      pollTimerRef.current = setInterval(() => {
        if (!activeRef.current || !analyserRef.current) return;
        if (audioCtxRef.current?.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }
        analyserRef.current.getFloatTimeDomainData(buffer);

        let sumSq = 0;
        for (let i = 0; i < buffer.length; i++) {
          sumSq += buffer[i] * buffer[i];
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        const visualLevel = Math.min(1, rms * 10);
        setMicLevel(visualLevel);

        const now = Date.now();
        const threshold = Math.max(noiseFloorRef.current * 2.6, 0.022);

        if (rms >= threshold) {
          if (!hasSpeechRef.current) {
            hasSpeechRef.current = true;
            speechStartAtRef.current = now;
            setIsSpeaking(true);
          }
          lastVoiceAtRef.current = now;
        } else if (!hasSpeechRef.current) {
          // Gently track room background noise when nobody is speaking
          noiseFloorRef.current = Math.min(
            0.055,
            Math.max(0.008, noiseFloorRef.current * 0.92 + rms * 0.08)
          );
        }

        const segAge = now - segStartAtRef.current;
        if (hasSpeechRef.current) {
          const silenceMs = now - lastVoiceAtRef.current;
          if (silenceMs >= SILENCE_HANGOVER_MS || segAge >= MAX_SEGMENT_MS) {
            flushCurrentSegment(false);
          }
        } else if (segAge >= IDLE_ROLLOVER_MS) {
          // Periodically recycle empty segments so the first syllable of the next turn keeps a clean header
          flushCurrentSegment(true);
        }
      }, 80);

      return true;
    } catch (err) {
      cleanupHardware();
      activeRef.current = false;
      setIsListening(false);
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorStatus('Microphone permission denied. Allow microphone access in your browser site settings and tap Mic again.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorStatus('No microphone found. Check your headset or device mic and try again.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setErrorStatus('Microphone is busy in another app or tab. Close other voice apps and try again.');
      } else {
        setErrorStatus('Could not start microphone in this browser. Switching to browser speech or manual paste.');
        onFallbackNeededRef.current?.('mic_error');
      }
      return false;
    }
  }, [cleanupHardware, flushCurrentSegment, requestWakeLock, startNextSegment]);

  const stop = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    setIsListening(false);
    if (soundEnabledRef.current) playStopSound();

    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    if (hasSpeechRef.current && recorderRef.current && recorderRef.current.state !== 'inactive') {
      stopAfterFlushRef.current = true;
      flushCurrentSegment(false);
    } else {
      stopAfterFlushRef.current = true;
      flushCurrentSegment(true);
    }
  }, [flushCurrentSegment]);

  const toggle = useCallback(() => {
    if (activeRef.current) stop();
    else start();
  }, [start, stop]);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      cleanupHardware();
    };
  }, [cleanupHardware]);

  return {
    isListening,
    isSpeaking,
    isProcessing,
    micLevel,
    supported,
    errorStatus,
    start,
    stop,
    toggle
  };
}
