import { useState, useEffect, useRef, useCallback } from 'react';
import { devanagariToHinglish, isBackspaceVoiceCommand, popLastWord } from '../utils/transliterate';
import { playStartSound, playStopSound, playCopySound, playClearSound, playTone } from '../utils/audio';

export function useHinglishSpeech({
  customVocab = {},
  autoCopy = true,
  soundEnabled = true,
  onAutoCopy = () => {},
  onAddHistory = () => {},
  onVoiceCommand = () => {}
}) {
  const [isListening, setIsListening] = useState(false);
  const [finalHinglish, setFinalHinglish] = useState('');
  const [finalDevanagari, setFinalDevanagari] = useState('');
  const [interimHinglish, setInterimHinglish] = useState('');
  const [interimDevanagari, setInterimDevanagari] = useState('');
  const [supported, setSupported] = useState(true);
  const [errorStatus, setErrorStatus] = useState('');

  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);
  const silenceTimerRef = useRef(null);
  const customVocabRef = useRef(customVocab);
  const autoCopyRef = useRef(autoCopy);
  const soundEnabledRef = useRef(soundEnabled);
  const onAutoCopyRef = useRef(onAutoCopy);
  const onAddHistoryRef = useRef(onAddHistory);
  const onVoiceCommandRef = useRef(onVoiceCommand);
  const finalHinglishRef = useRef(finalHinglish);
  const finalDevanagariRef = useRef(finalDevanagari);

  useEffect(() => { customVocabRef.current = customVocab; }, [customVocab]);
  useEffect(() => { autoCopyRef.current = autoCopy; }, [autoCopy]);
  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
  useEffect(() => { onAutoCopyRef.current = onAutoCopy; }, [onAutoCopy]);
  useEffect(() => { onAddHistoryRef.current = onAddHistory; }, [onAddHistory]);
  useEffect(() => { onVoiceCommandRef.current = onVoiceCommand; }, [onVoiceCommand]);
  useEffect(() => { finalHinglishRef.current = finalHinglish; }, [finalHinglish]);
  useEffect(() => { finalDevanagariRef.current = finalDevanagari; }, [finalDevanagari]);

  // Backspace last word action
  const backspaceLastWord = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

    setFinalHinglish(prev => {
      const updated = popLastWord(prev);
      finalHinglishRef.current = updated;
      return updated;
    });

    setFinalDevanagari(prev => {
      const updated = popLastWord(prev);
      finalDevanagariRef.current = updated;
      return updated;
    });

    if (soundEnabledRef.current) {
      playTone(320, 'sine', 0.08, 0.1);
    }
  }, []);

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
      isListeningRef.current = true;
      setErrorStatus('');
      if (soundEnabledRef.current) playStartSound();
    };

    recognition.onend = () => {
      // If still set to listening by user, auto-reconnect (speech recognition can timeout on silence)
      if (isListeningRef.current) {
        try {
          recognition.start();
          return;
        } catch (e) {
          // Restart error
        }
      }
      setIsListening(false);
      isListeningRef.current = false;
    };

    recognition.onerror = (event) => {
      console.warn('SpeechRecognition error:', event.error);
      if (event.error === 'no-speech') {
        // Normal silence
      } else if (event.error === 'not-allowed') {
        setErrorStatus('Microphone access denied. Please allow microphone permissions.');
        setIsListening(false);
        isListeningRef.current = false;
      } else if (event.error === 'network') {
        setErrorStatus('Speech recognition network error. Please check your internet connection.');
      } else {
        setErrorStatus(`Speech error: ${event.error}`);
      }
    };

    recognition.onresult = (event) => {
      let interimDev = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          const cleanText = transcript.trim();
          if (cleanText) {
            // Check if user spoke a backspace voice command (e.g. "बैकस्पेस", "delete", "hatao")
            if (isBackspaceVoiceCommand(cleanText)) {
              backspaceLastWord();
              onVoiceCommandRef.current('⌫ Voice Backspaced Last Word');
              continue;
            }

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
            setFinalHinglish(prev => {
              const updated = prev ? `${prev} ${romanized}` : romanized;
              finalHinglishRef.current = updated;

              // Auto-copy on silence trigger
              if (autoCopyRef.current) {
                if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
                silenceTimerRef.current = setTimeout(() => {
                  if (updated.trim()) {
                    navigator.clipboard.writeText(updated.trim()).then(() => {
                      if (soundEnabledRef.current) playCopySound();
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
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {}
      }
    };
  }, [backspaceLastWord]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setErrorStatus('');
    try {
      isListeningRef.current = true;
      recognitionRef.current.start();
    } catch (e) {
      // Already running
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    isListeningRef.current = false;
    try {
      recognitionRef.current.stop();
    } catch (e) {}
    setIsListening(false);
    if (soundEnabledRef.current) playStopSound();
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
    finalHinglishRef.current = '';
    finalDevanagariRef.current = '';
  }, []);

  return {
    isListening,
    finalHinglish,
    finalDevanagari,
    interimHinglish,
    interimDevanagari,
    supported,
    errorStatus,
    startListening,
    stopListening,
    toggleListening,
    clearAll,
    backspaceLastWord,
    setFinalHinglish,
    setFinalDevanagari
  };
}
