import { useState, useEffect, useRef, useCallback } from 'react';
import { devanagariToHinglish, getWordAlignments } from '../utils/transliterate';
import { playStartSound, playStopSound, playCopySound } from '../utils/audio';

export function useHinglishSpeech({
  customVocab = {},
  autoCopy = true,
  soundEnabled = true,
  onAutoCopy = () => {},
  onAddHistory = () => {}
}) {
  const [isListening, setIsListening] = useState(false);
  const [finalHinglish, setFinalHinglish] = useState('');
  const [finalDevanagari, setFinalDevanagari] = useState('');
  const [interimHinglish, setInterimHinglish] = useState('');
  const [interimDevanagari, setInterimDevanagari] = useState('');
  const [alignedTokens, setAlignedTokens] = useState([]);
  const [supported, setSupported] = useState(true);
  const [errorStatus, setErrorStatus] = useState('');

  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);
  const restartTimerRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const customVocabRef = useRef(customVocab);
  const autoCopyRef = useRef(autoCopy);
  const soundEnabledRef = useRef(soundEnabled);
  const onAutoCopyRef = useRef(onAutoCopy);
  const onAddHistoryRef = useRef(onAddHistory);
  const finalHinglishRef = useRef(finalHinglish);
  const finalDevanagariRef = useRef(finalDevanagari);

  useEffect(() => { customVocabRef.current = customVocab; }, [customVocab]);
  useEffect(() => { autoCopyRef.current = autoCopy; }, [autoCopy]);
  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
  useEffect(() => { onAutoCopyRef.current = onAutoCopy; }, [onAutoCopy]);
  useEffect(() => { onAddHistoryRef.current = onAddHistory; }, [onAddHistory]);
  useEffect(() => { finalHinglishRef.current = finalHinglish; }, [finalHinglish]);
  useEffect(() => { finalDevanagariRef.current = finalDevanagari; }, [finalDevanagari]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      setErrorStatus('Web Speech API is not supported in this browser. Please use Google Chrome or Microsoft Edge.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'hi-IN'; // Indian Hindi acoustic models

    recognition.onstart = () => {
      setIsListening(true);
      setErrorStatus('');
      // NOTE: Do NOT play start sound here, because internal engine auto-reconnects trigger onstart repeatedly!
    };

    recognition.onend = () => {
      // If user intentionally wants continuous listening, reconnect gently with a debounce buffer
      if (isListeningRef.current) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(() => {
          if (isListeningRef.current) {
            try {
              recognition.start();
            } catch (e) {}
          }
        }, 200);
        return;
      }
      setIsListening(false);
    };

    recognition.onerror = (event) => {
      // Ignorable events during speech / typing
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      console.warn('SpeechRecognition error:', event.error);
      if (event.error === 'not-allowed') {
        setErrorStatus('Microphone access denied. Please allow microphone permissions in your browser.');
        isListeningRef.current = false;
        setIsListening(false);
      } else if (event.error === 'network') {
        setErrorStatus('Speech recognition network error. Reconnecting...');
      } else {
        setErrorStatus(`Speech notice: ${event.error}`);
      }
    };

    recognition.onresult = (event) => {
      let interimDev = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          const cleanText = transcript.trim();
          if (cleanText) {
            // Reject single isolated keyboard click artifacts ("क" / "के" / "k" when no real phrase)
            if ((cleanText === 'क' || cleanText === 'के') && !finalDevanagariRef.current) {
              continue;
            }

            setFinalDevanagari(prev => {
              const updated = prev ? `${prev} ${cleanText}` : cleanText;
              finalDevanagariRef.current = updated;
              return updated;
            });

            const romanized = devanagariToHinglish(cleanText, customVocabRef.current);
            const tokenPairs = getWordAlignments(cleanText, customVocabRef.current);
            setAlignedTokens(prev => [...prev, ...tokenPairs]);

            setFinalHinglish(prev => {
              const updated = prev ? `${prev} ${romanized}` : romanized;
              finalHinglishRef.current = updated;

              // Auto-copy on silence trigger (silent, no annoying chime loops)
              if (autoCopyRef.current) {
                if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
                silenceTimerRef.current = setTimeout(() => {
                  if (updated.trim()) {
                    navigator.clipboard.writeText(updated.trim()).then(() => {
                      onAutoCopyRef.current(updated.trim());
                      onAddHistoryRef.current(updated.trim());
                    }).catch(console.error);
                  }
                }, 1200);
              }

              return updated;
            });
          }
        } else {
          interimDev += transcript;
        }
      }

      setInterimDevanagari(interimDev);
      if (interimDev) {
        const romanizedInterim = devanagariToHinglish(interimDev, customVocabRef.current);
        setInterimHinglish(romanizedInterim);
      } else {
        setInterimHinglish('');
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {}
      }
    };
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setErrorStatus('');
    isListeningRef.current = true;
    setIsListening(true);
    if (soundEnabledRef.current) playStartSound();
    try {
      recognitionRef.current.start();
    } catch (e) {}
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    if (soundEnabledRef.current) playStopSound();
    try {
      // Abort immediately terminates mic audio capture, dismissing the browser's red tab recording dot
      recognitionRef.current.abort();
    } catch (e) {}
  }, []);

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
    errorStatus,
    startListening,
    stopListening,
    toggleListening,
    clearAll,
    setFinalHinglish,
    setFinalDevanagari,
    setAlignedTokens
  };
}

