import { useState, useEffect, useRef, useCallback } from 'react';
import {
  devanagariToHinglish,
  getWordAlignments,
  isVoiceBackspaceCommand,
  popLastWord
} from '../utils/transliterate';
import { playStartSound, playStopSound } from '../utils/audio';
import { copyToClipboard } from '../utils/clipboard';

export function useHinglishSpeech({
  customVocab = {},
  autoCopy = true,
  soundEnabled = true,
  lang = 'hi-IN',
  onAutoCopy = () => {},
  onAddHistory = () => {},
  onUtteranceFinalized = null,
  onVoiceBackspace = null
}) {
  const [isListening, setIsListening] = useState(false);
  const [finalHinglish, setFinalHinglish] = useState('');
  const [finalDevanagari, setFinalDevanagari] = useState('');
  const [interimHinglish, setInterimHinglish] = useState('');
  const [interimDevanagari, setInterimDevanagari] = useState('');
  const [alignedTokens, setAlignedTokens] = useState([]);
  const [supported, setSupported] = useState(true);
  const [errorStatus, setErrorStatus] = useState('');
  const [insecureContext, setInsecureContext] = useState(false);

  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);
  const restartTimerRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const wakeLockRef = useRef(null);
  const processedResultIndicesRef = useRef(new Set());
  const lastFinalChunkRef = useRef({ text: '', at: 0 });

  const customVocabRef = useRef(customVocab);
  const autoCopyRef = useRef(autoCopy);
  const soundEnabledRef = useRef(soundEnabled);
  const onAutoCopyRef = useRef(onAutoCopy);
  const onAddHistoryRef = useRef(onAddHistory);
  const onUtteranceFinalizedRef = useRef(onUtteranceFinalized);
  const onVoiceBackspaceRef = useRef(onVoiceBackspace);
  const finalHinglishRef = useRef(finalHinglish);
  const finalDevanagariRef = useRef(finalDevanagari);

  useEffect(() => { customVocabRef.current = customVocab; }, [customVocab]);
  useEffect(() => { autoCopyRef.current = autoCopy; }, [autoCopy]);
  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
  useEffect(() => { onAutoCopyRef.current = onAutoCopy; }, [onAutoCopy]);
  useEffect(() => { onAddHistoryRef.current = onAddHistory; }, [onAddHistory]);
  useEffect(() => { onUtteranceFinalizedRef.current = onUtteranceFinalized; }, [onUtteranceFinalized]);
  useEffect(() => { onVoiceBackspaceRef.current = onVoiceBackspace; }, [onVoiceBackspace]);
  useEffect(() => { finalHinglishRef.current = finalHinglish; }, [finalHinglish]);
  useEffect(() => { finalDevanagariRef.current = finalDevanagari; }, [finalDevanagari]);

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
      // Optional enhancement; ignore when unsupported or low-power mode rejects
    }
  }, []);

  const backspaceLastWord = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

    setFinalDevanagari((prev) => {
      const next = popLastWord(prev);
      finalDevanagariRef.current = next;
      return next;
    });
    setFinalHinglish((prev) => {
      const next = popLastWord(prev);
      finalHinglishRef.current = next;
      return next;
    });
    setAlignedTokens((prev) => prev.slice(0, Math.max(0, prev.length - 1)));
    onVoiceBackspaceRef.current?.();
  }, []);

  // Initialize Speech Recognition
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isSecure = window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isSecure) {
      setInsecureContext(true);
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      setErrorStatus(
        'Built-in voice recognition is unavailable in this browser. Open in Chrome/Edge (Android/Desktop) or Safari (iOS) — or paste Devanagari below to convert offline on any device.'
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = lang;

    recognition.onstart = () => {
      processedResultIndicesRef.current = new Set();
      setIsListening(true);
      setErrorStatus('');
      // Intentionally do NOT play chime here: internal engine reconnects trigger onstart repeatedly.
    };

    recognition.onend = () => {
      if (isListeningRef.current) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(() => {
          if (isListeningRef.current) {
            try {
              recognition.start();
            } catch {
              // Browser may throw InvalidStateError if already restarting
            }
          }
        }, 250);
        return;
      }
      setIsListening(false);
      setInterimDevanagari('');
      setInterimHinglish('');
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorStatus(
          isSecure
            ? 'Microphone access denied. Allow mic permission in browser settings and tap Bolo again.'
            : 'Microphone requires HTTPS. Open this app via your Netlify HTTPS link (or localhost) to dictate.'
        );
        isListeningRef.current = false;
        setIsListening(false);
        releaseWakeLock();
      } else if (event.error === 'audio-capture') {
        setErrorStatus('No microphone found. Check your headset or device mic and try again.');
        isListeningRef.current = false;
        setIsListening(false);
        releaseWakeLock();
      } else if (event.error === 'network') {
        setErrorStatus(
          'Speech network blocked or offline (some browsers like Brave block Google speech). You can still paste Devanagari manually.'
        );
      } else {
        setErrorStatus(`Speech notice: ${event.error}`);
      }
    };

    recognition.onresult = (event) => {
      let interimDev = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || '';

        if (result.isFinal) {
          // Guard against Android Chrome re-emitting the same final result index in a single run
          if (processedResultIndicesRef.current.has(i)) {
            continue;
          }
          processedResultIndicesRef.current.add(i);

          const cleanText = transcript.trim();
          if (!cleanText) continue;

          // Guard against identical immediate echo across auto-reconnect boundaries
          const now = Date.now();
          if (
            lastFinalChunkRef.current.text === cleanText &&
            now - lastFinalChunkRef.current.at < 900
          ) {
            continue;
          }
          lastFinalChunkRef.current = { text: cleanText, at: now };

          // Reject single isolated keyboard click artifacts when buffer is empty
          if ((cleanText === 'क' || cleanText === 'के') && !finalDevanagariRef.current && !onUtteranceFinalizedRef.current) {
            continue;
          }

          // Advertised voice backspace command ("Backspace", "Hatao", "बैकस्पेस", "हटाओ")
          if (isVoiceBackspaceCommand(cleanText)) {
            backspaceLastWord();
            continue;
          }

          const romanized = devanagariToHinglish(cleanText, customVocabRef.current);
          const tokenPairs = getWordAlignments(cleanText, customVocabRef.current);

          if (onUtteranceFinalizedRef.current) {
            onUtteranceFinalizedRef.current({
              devanagari: cleanText,
              hinglish: romanized,
              tokens: tokenPairs
            });
          }

          setFinalDevanagari((prev) => {
            const updated = prev ? `${prev} ${cleanText}` : cleanText;
            finalDevanagariRef.current = updated;
            return updated;
          });

          setAlignedTokens((prev) => [...prev, ...tokenPairs]);

          setFinalHinglish((prev) => {
            const updated = prev ? `${prev} ${romanized}` : romanized;
            finalHinglishRef.current = updated;

            if (autoCopyRef.current) {
              if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = setTimeout(() => {
                if (updated.trim()) {
                  copyToClipboard(updated.trim()).then((ok) => {
                    if (ok) {
                      onAutoCopyRef.current(updated.trim());
                      onAddHistoryRef.current(updated.trim());
                    }
                  });
                }
              }, 1200);
            }

            return updated;
          });
        } else {
          interimDev += transcript;
        }
      }

      setInterimDevanagari(interimDev);
      setInterimHinglish(
        interimDev ? devanagariToHinglish(interimDev, customVocabRef.current) : ''
      );
    };

    recognitionRef.current = recognition;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isListeningRef.current) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isListeningRef.current = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      releaseWakeLock();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [lang, backspaceLastWord, releaseWakeLock, requestWakeLock]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setErrorStatus('');
    isListeningRef.current = true;
    setIsListening(true);
    requestWakeLock();
    if (soundEnabledRef.current) playStartSound();
    try {
      recognitionRef.current.start();
    } catch {
      // ignore if browser is already starting
    }
  }, [requestWakeLock]);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);
    setInterimDevanagari('');
    setInterimHinglish('');
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    releaseWakeLock();
    if (soundEnabledRef.current) playStopSound();
    try {
      recognitionRef.current.abort();
    } catch {
      // ignore
    }
  }, [releaseWakeLock]);

  const toggleListening = useCallback(() => {
    if (isListeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  const clearAll = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    setFinalHinglish('');
    setFinalDevanagari('');
    setInterimHinglish('');
    setInterimDevanagari('');
    setAlignedTokens([]);
    finalHinglishRef.current = '';
    finalDevanagariRef.current = '';
  }, []);

  return {
    isListening,
    finalHinglish,
    finalDevanagari,
    interimHinglish,
    interimDevanagari,
    alignedTokens,
    supported,
    insecureContext,
    errorStatus,
    startListening,
    stopListening,
    toggleListening,
    backspaceLastWord,
    clearAll,
    setFinalHinglish,
    setFinalDevanagari,
    setAlignedTokens
  };
}
