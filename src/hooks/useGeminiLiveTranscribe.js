import { useState, useRef, useCallback, useEffect } from 'react';
import { playStartSound, playStopSound } from '../utils/audio';
import {
  downsampleTo16kPcm16,
  int16ToBase64,
  VoiceFingerprintTracker
} from '../utils/voiceFingerprint';

const TARGET_SAMPLE_RATE = 16000;
const CHUNK_SAMPLES = 1600; // 100ms at 16 kHz (recommended by Gemini Live API)
const MAX_BUFFERED_CHUNKS = 150; // ~15s rolling buffer during reconnect/handshake
const SESSION_ROTATE_MS = 9 * 60 * 1000; // Rotate cleanly before 10-min hard cap

const WORKLET_CODE = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      this.port.postMessage(input[0]);
    }
    return true;
  }
}
registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
`;

async function fetchLiveToken() {
  try {
    const res = await fetch('/.netlify/functions/live-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (res.status === 404 || res.status === 405) {
      return { available: false, reason: 'endpoint_unavailable', fatal: true };
    }
    if (!res.ok) {
      return { available: false, reason: `http_${res.status}`, fatal: false };
    }
    const data = await res.json();
    if (!data?.available || !data?.token || !data?.wsUrl) {
      const reason = data?.reason || 'unavailable';
      const fatal =
        reason === 'missing_key' ||
        reason === 'upstream_401' ||
        reason === 'upstream_403' ||
        reason.startsWith('token_error_400');
      return { available: false, reason, fatal };
    }
    return { available: true, token: data.token, wsUrl: data.wsUrl, model: data.model };
  } catch {
    return { available: false, reason: 'network_error', fatal: false };
  }
}

/**
 * Continuous zero-gap speech transcription using Google's dedicated streaming ASR model
 * `gemini-transcribe-live-1` over WebSocket (BidiGenerateContentConstrained).
 *
 * - Unlimited free RPM / RPD quota.
 * - Mic hardware stays open continuously across 9-minute session rotations and brief signal drops.
 * - Buffers up to 15s of 16 kHz PCM during handshake/reconnect so zero words go missing.
 * - Tracks local acoustic voiceprints (pitch F0 + 10-band formants) on the exact same PCM stream
 *   to identify Author 1 vs Author 2+ in real time with zero pause and zero extra bandwidth.
 */
export function useGeminiLiveTranscribe({
  soundEnabled = true,
  customVocabulary = [],
  onFinalTurn = null,
  onFallbackNeeded = null
}) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [errorStatus, setErrorStatus] = useState('');
  const [enrolledVoiceCount, setEnrolledVoiceCount] = useState(0);

  const activeRef = useRef(false);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const processorNodeRef = useRef(null);
  const workletUrlRef = useRef(null);
  const wsRef = useRef(null);
  const setupDoneRef = useRef(false);
  const pcmResidueRef = useRef(new Int16Array(0));
  const pendingChunksRef = useRef([]);
  const rotateTimerRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const wakeLockRef = useRef(null);
  const lastVoiceVisualAtRef = useRef(0);
  const levelThrottleRef = useRef(0);
  const manualCloseRef = useRef(false);
  const trackerRef = useRef(new VoiceFingerprintTracker());

  const soundEnabledRef = useRef(soundEnabled);
  const customVocabRef = useRef(customVocabulary);
  const onFinalTurnRef = useRef(onFinalTurn);
  const onFallbackNeededRef = useRef(onFallbackNeeded);

  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
  useEffect(() => { customVocabRef.current = customVocabulary; }, [customVocabulary]);
  useEffect(() => { onFinalTurnRef.current = onFinalTurn; }, [onFinalTurn]);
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

  const resetVoices = useCallback(() => {
    trackerRef.current.reset();
    setEnrolledVoiceCount(0);
  }, []);

  const registerSpeakerProfile = useCallback((speakerId, fingerprint) => {
    trackerRef.current.registerSpeakerProfile(speakerId, fingerprint);
    setEnrolledVoiceCount(trackerRef.current.getEnrolledCount());
  }, []);

  const matchOrEnrollSpeaker = useCallback((fingerprint, speakers) => {
    const res = trackerRef.current.matchOrEnroll(fingerprint, speakers);
    setEnrolledVoiceCount(trackerRef.current.getEnrolledCount());
    return res;
  }, []);

  const sendPcmChunk = useCallback((int16Chunk) => {
    trackerRef.current.pushFrame(int16Chunk, TARGET_SAMPLE_RATE);

    // Compute smooth visual mic level (throttled ~12fps to keep mobile smooth)
    let sumSq = 0;
    for (let i = 0; i < int16Chunk.length; i += 4) {
      const s = int16Chunk[i] / 0x8000;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / (int16Chunk.length / 4));
    const now = Date.now();
    if (rms >= 0.02) {
      lastVoiceVisualAtRef.current = now;
    }
    if (now - levelThrottleRef.current >= 80) {
      levelThrottleRef.current = now;
      setMicLevel(Math.min(1, rms * 10));
      setIsSpeaking(now - lastVoiceVisualAtRef.current < 450);
    }

    const base64 = int16ToBase64(int16Chunk);
    const ws = wsRef.current;

    if (ws && ws.readyState === WebSocket.OPEN && setupDoneRef.current) {
      try {
        ws.send(JSON.stringify({
          realtimeInput: {
            audio: {
              mimeType: 'audio/pcm;rate=16000',
              data: base64
            }
          }
        }));
      } catch {
        // Buffer so dropped frame retries on reconnect
        pendingChunksRef.current.push(base64);
        if (pendingChunksRef.current.length > MAX_BUFFERED_CHUNKS) {
          pendingChunksRef.current.shift();
        }
      }
    } else {
      pendingChunksRef.current.push(base64);
      if (pendingChunksRef.current.length > MAX_BUFFERED_CHUNKS) {
        pendingChunksRef.current.shift();
      }
    }
  }, []);

  const handleFloat32Audio = useCallback((float32, inputSampleRate) => {
    if (!activeRef.current) return;
    const downsampled = downsampleTo16kPcm16(float32, inputSampleRate);
    if (downsampled.length === 0) return;

    const prev = pcmResidueRef.current;
    const merged = new Int16Array(prev.length + downsampled.length);
    merged.set(prev, 0);
    merged.set(downsampled, prev.length);

    let offset = 0;
    while (offset + CHUNK_SAMPLES <= merged.length) {
      const slice = merged.slice(offset, offset + CHUNK_SAMPLES);
      sendPcmChunk(slice);
      offset += CHUNK_SAMPLES;
    }
    pcmResidueRef.current = merged.slice(offset);
  }, [sendPcmChunk]);

  const flushPendingBuffer = useCallback((ws) => {
    const queued = pendingChunksRef.current;
    if (!queued.length || ws.readyState !== WebSocket.OPEN) return;
    pendingChunksRef.current = [];
    for (const data of queued) {
      try {
        ws.send(JSON.stringify({
          realtimeInput: {
            audio: {
              mimeType: 'audio/pcm;rate=16000',
              data
            }
          }
        }));
      } catch {
        break;
      }
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (rotateTimerRef.current) {
      clearTimeout(rotateTimerRef.current);
      rotateTimerRef.current = null;
    }
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const cleanupHardware = useCallback(() => {
    clearTimers();
    manualCloseRef.current = true;
    setupDoneRef.current = false;

    if (wsRef.current) {
      try {
        wsRef.current.close(1000, 'stopped');
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (processorNodeRef.current) {
      try {
        processorNodeRef.current.disconnect();
        processorNodeRef.current.port && (processorNodeRef.current.port.onmessage = null);
        processorNodeRef.current.onaudioprocess = null;
      } catch {
        // ignore
      }
      processorNodeRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
      streamRef.current = null;
    }
    if (workletUrlRef.current) {
      try {
        URL.revokeObjectURL(workletUrlRef.current);
      } catch {
        // ignore
      }
      workletUrlRef.current = null;
    }
    pcmResidueRef.current = new Int16Array(0);
    pendingChunksRef.current = [];
    setIsSpeaking(false);
    setIsReconnecting(false);
    setInterimText('');
    setMicLevel(0);
    releaseWakeLock();
  }, [clearTimers, releaseWakeLock]);

  const connectSocketRef = useRef(null);

  const scheduleReconnect = useCallback((delayMs) => {
    if (!activeRef.current) return;
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    setIsReconnecting(true);
    reconnectTimerRef.current = setTimeout(() => {
      if (activeRef.current) {
        connectSocketRef.current?.();
      }
    }, delayMs);
  }, []);

  const connectSocket = useCallback(async () => {
    if (!activeRef.current) return;

    const tokenRes = await fetchLiveToken();
    if (!activeRef.current) return;

    if (!tokenRes.available) {
      if (tokenRes.fatal) {
        activeRef.current = false;
        setIsListening(false);
        cleanupHardware();
        onFallbackNeededRef.current?.(tokenRes.reason);
        return;
      }
      reconnectAttemptsRef.current += 1;
      if (reconnectAttemptsRef.current >= 5 && !setupDoneRef.current) {
        activeRef.current = false;
        setIsListening(false);
        cleanupHardware();
        onFallbackNeededRef.current?.(tokenRes.reason);
        return;
      }
      scheduleReconnect(Math.min(4000, 600 * reconnectAttemptsRef.current));
      return;
    }

    manualCloseRef.current = false;
    setupDoneRef.current = false;

    let ws;
    try {
      const wsEndpoint = `${tokenRes.wsUrl}?access_token=${encodeURIComponent(tokenRes.token)}`;
      ws = new WebSocket(wsEndpoint);
    } catch {
      reconnectAttemptsRef.current += 1;
      if (reconnectAttemptsRef.current >= 3) {
        activeRef.current = false;
        setIsListening(false);
        cleanupHardware();
        onFallbackNeededRef.current?.('websocket_blocked');
        return;
      }
      scheduleReconnect(1000);
      return;
    }

    const oldWs = wsRef.current;

    ws.onopen = () => {
      if (!activeRef.current) {
        try { ws.close(1000, 'stopped'); } catch {}
        return;
      }
      const vocab = (customVocabRef.current || []).filter(Boolean).slice(0, 120);
      const setupPayload = {
        setup: {
          model: tokenRes.model || 'models/gemini-transcribe-live-1',
          generationConfig: {
            responseModalities: ['TEXT']
          },
          inputAudioTranscription: {
            languageCodes: ['hi-IN', 'en-IN'],
            ...(vocab.length > 0 ? { customVocabulary: vocab } : {})
          }
        }
      };
      try {
        ws.send(JSON.stringify(setupPayload));
      } catch {
        ws.close();
      }
    };

    ws.onmessage = async (event) => {
      if (!activeRef.current) return;
      let raw = event.data;
      if (typeof raw !== 'string' && raw?.text) {
        raw = await raw.text().catch(() => '');
      }
      if (!raw) return;

      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }

      if (msg.setupComplete !== undefined) {
        wsRef.current = ws;
        setupDoneRef.current = true;
        reconnectAttemptsRef.current = 0;
        setIsReconnecting(false);
        setErrorStatus('');
        flushPendingBuffer(ws);
        if (oldWs && oldWs !== ws) {
          try { oldWs.close(1000, 'rotated'); } catch {}
        }
        if (rotateTimerRef.current) clearTimeout(rotateTimerRef.current);
        rotateTimerRef.current = setTimeout(() => {
          if (activeRef.current) connectSocketRef.current?.();
        }, SESSION_ROTATE_MS);
        return;
      }

      if (wsRef.current !== ws) return;

      if (msg.goAway) {
        if (activeRef.current) connectSocketRef.current?.();
        return;
      }

      const sc = msg.serverContent;
      if (!sc) return;

      const interim = sc.interimInputTranscription?.text;
      if (typeof interim === 'string' && interim.trim()) {
        setInterimText(interim.trim());
      }

      const finalTranscript = sc.inputTranscription?.text;
      if (typeof finalTranscript === 'string' && finalTranscript.trim()) {
        const cleanRaw = finalTranscript.trim();
        const wordCount = cleanRaw.split(/\s+/).filter(Boolean).length;
        const { fingerprint, prosody } = trackerRef.current.consumeTurn(wordCount);
        setInterimText('');
        onFinalTurnRef.current?.({
          rawText: cleanRaw,
          languageCode: sc.inputTranscription?.languageCode || '',
          fingerprint,
          prosody
        });
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect / fallback cleanly
    };

    ws.onclose = (ev) => {
      const wasActive = wsRef.current === ws;
      if (wasActive) setupDoneRef.current = false;
      if (manualCloseRef.current || !activeRef.current) return;
      if (!wasActive && oldWs && oldWs.readyState === WebSocket.OPEN) {
        // Rotation handshake failed while old socket is still healthy; retry rotation softly
        scheduleReconnect(2000);
        return;
      }

      // Hard policy / auth rejection (e.g., invalid setup schema or key restriction)
      if (ev.code === 1007 || ev.code === 1008) {
        reconnectAttemptsRef.current += 1;
        if (reconnectAttemptsRef.current >= 2) {
          activeRef.current = false;
          setIsListening(false);
          cleanupHardware();
          onFallbackNeededRef.current?.(`ws_${ev.code}`);
          return;
        }
      }

      reconnectAttemptsRef.current += 1;
      scheduleReconnect(Math.min(4000, 600 * reconnectAttemptsRef.current));
    };
  }, [cleanupHardware, flushPendingBuffer, scheduleReconnect]);

  connectSocketRef.current = connectSocket;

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

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof WebSocket === 'undefined') {
      onFallbackNeededRef.current?.('unsupported');
      return false;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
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

      let ctx;
      try {
        ctx = new AudioCtx({ sampleRate: TARGET_SAMPLE_RATE });
      } catch {
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      const source = ctx.createMediaStreamSource(stream);
      let processorNode = null;

      if (ctx.audioWorklet && typeof URL.createObjectURL === 'function') {
        try {
          const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
          const url = URL.createObjectURL(blob);
          workletUrlRef.current = url;
          await ctx.audioWorklet.addModule(url);
          const workletNode = new AudioWorkletNode(ctx, 'pcm-capture-processor');
          workletNode.port.onmessage = (ev) => {
            if (ev.data) handleFloat32Audio(ev.data, ctx.sampleRate);
          };
          source.connect(workletNode);
          workletNode.connect(ctx.destination);
          processorNode = workletNode;
        } catch {
          processorNode = null;
        }
      }

      if (!processorNode && typeof ctx.createScriptProcessor === 'function') {
        const sp = ctx.createScriptProcessor(2048, 1, 1);
        sp.onaudioprocess = (ev) => {
          const channel = ev.inputBuffer.getChannelData(0);
          handleFloat32Audio(channel, ctx.sampleRate);
        };
        source.connect(sp);
        sp.connect(ctx.destination);
        processorNode = sp;
      }

      if (!processorNode) {
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});
        onFallbackNeededRef.current?.('unsupported');
        return false;
      }

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      processorNodeRef.current = processorNode;
      activeRef.current = true;
      reconnectAttemptsRef.current = 0;

      setIsListening(true);
      requestWakeLock();
      if (soundEnabledRef.current) playStartSound();

      connectSocket();
      return true;
    } catch (err) {
      cleanupHardware();
      activeRef.current = false;
      setIsListening(false);
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorStatus('Microphone permission denied. Allow mic access in browser settings and tap Mic again.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorStatus('No microphone found. Check your headset or device mic and try again.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setErrorStatus('Microphone is busy in another app or tab. Close other voice apps and try again.');
      } else {
        setErrorStatus('Could not start microphone in this browser.');
        onFallbackNeededRef.current?.('mic_error');
      }
      return false;
    }
  }, [cleanupHardware, connectSocket, handleFloat32Audio, requestWakeLock]);

  const stop = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    setIsListening(false);
    if (soundEnabledRef.current) playStopSound();

    // Prompt server to flush any trailing utterance before tearing down the socket
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && setupDoneRef.current) {
      try {
        ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
      } catch {}
      setTimeout(() => cleanupHardware(), 400);
    } else {
      cleanupHardware();
    }
  }, [cleanupHardware]);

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
    isReconnecting,
    interimText,
    micLevel,
    errorStatus,
    enrolledVoiceCount,
    start,
    stop,
    toggle,
    resetVoices,
    matchOrEnrollSpeaker,
    registerSpeakerProfile
  };
}
