import { useRef, useCallback, useEffect } from 'react';

/**
 * Lightweight browser-only microphone prosody analyzer (Web Audio API AnalyserNode).
 * Measures relative loudness (RMS), spectral brightness (zero-crossing rate),
 * and speaking pace per utterance to help auto-detect acted emotions locally.
 * Audio never leaves the device, and failures degrade silently (e.g., on iOS Safari
 * when SpeechRecognition holds exclusive mic access).
 */
export function useVoiceProsody() {
  const ctxRef = useRef(null);
  const streamRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(null);

  const baselineRmsRef = useRef(0.04);
  const utteranceSamplesRef = useRef([]);
  const utteranceStartRef = useRef(0);
  const activeRef = useRef(false);

  const stop = useCallback(() => {
    activeRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
      streamRef.current = null;
    }
    if (ctxRef.current) {
      try {
        ctxRef.current.close();
      } catch {
        // ignore
      }
      ctxRef.current = null;
    }
    analyserRef.current = null;
    utteranceSamplesRef.current = [];
    utteranceStartRef.current = 0;
  }, []);

  const start = useCallback(async () => {
    if (activeRef.current) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false
        }
      });

      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      streamRef.current = stream;
      ctxRef.current = ctx;
      analyserRef.current = analyser;
      utteranceSamplesRef.current = [];
      utteranceStartRef.current = Date.now();
      activeRef.current = true;

      const buffer = new Float32Array(analyser.fftSize);
      const sampleLoop = () => {
        if (!activeRef.current || !analyserRef.current) return;
        analyserRef.current.getFloatTimeDomainData(buffer);

        let sumSq = 0;
        let zeroCrossings = 0;
        let peak = 0;
        for (let i = 0; i < buffer.length; i++) {
          const val = buffer[i];
          sumSq += val * val;
          const abs = Math.abs(val);
          if (abs > peak) peak = abs;
          if (i > 0 && ((buffer[i - 1] >= 0 && val < 0) || (buffer[i - 1] < 0 && val >= 0))) {
            zeroCrossings++;
          }
        }

        const rms = Math.sqrt(sumSq / buffer.length);
        const zcr = zeroCrossings / buffer.length;

        // Ignore near-silence floor frames
        if (rms > 0.008) {
          if (!utteranceStartRef.current) utteranceStartRef.current = Date.now();
          utteranceSamplesRef.current.push({ rms, peak, zcr });
          if (utteranceSamplesRef.current.length > 240) {
            utteranceSamplesRef.current.shift();
          }
        }

        rafRef.current = requestAnimationFrame(sampleLoop);
      };

      rafRef.current = requestAnimationFrame(sampleLoop);
    } catch {
      // Gracefully fall back to text-only auto emotion detection
      stop();
    }
  }, [stop]);

  const consumeUtteranceMetrics = useCallback((wordCount = 0) => {
    const samples = utteranceSamplesRef.current;
    const now = Date.now();
    const durationMs = utteranceStartRef.current ? Math.max(250, now - utteranceStartRef.current) : 0;

    utteranceSamplesRef.current = [];
    utteranceStartRef.current = now;

    if (!samples || samples.length < 4) {
      return null;
    }

    const avgRms = samples.reduce((acc, s) => acc + s.rms, 0) / samples.length;
    const maxPeak = samples.reduce((acc, s) => Math.max(acc, s.peak), 0);
    const avgZcr = samples.reduce((acc, s) => acc + s.zcr, 0) / samples.length;

    const prevBaseline = baselineRmsRef.current;
    const energyRatio = avgRms / Math.max(0.015, prevBaseline);
    const peakRatio = maxPeak / Math.max(0.03, prevBaseline * 2.5);

    // Smoothly adapt speaker's normal baseline volume
    baselineRmsRef.current = prevBaseline * 0.78 + avgRms * 0.22;

    const wordsPerSec = durationMs > 0 && wordCount > 0 ? wordCount / (durationMs / 1000) : 0;

    return {
      energyRatio,
      peakRatio,
      zcr: avgZcr,
      wordsPerSec,
      durationMs,
      sampleCount: samples.length
    };
  }, []);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return {
    start,
    stop,
    consumeUtteranceMetrics
  };
}
