import React, { useState, useEffect, useCallback } from 'react';
import { useHinglishSpeech } from './hooks/useHinglishSpeech';
import { Header } from './components/Header';
import { MicHero } from './components/MicHero';
import { OutputGrid } from './components/OutputGrid';
import { CompactMode } from './components/CompactMode';
import { HistoryDrawer } from './components/HistoryDrawer';
import { CustomVocabModal } from './components/CustomVocabModal';
import { playCopySound, playClearSound } from './utils/audio';
import { devanagariToHinglish } from './utils/transliterate';

export function App() {
  // Persistence states
  const [customVocab, setCustomVocab] = useState(() => {
    try {
      const saved = localStorage.getItem('bolo_custom_vocab');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('bolo_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [autoCopy, setAutoCopy] = useState(() => {
    try {
      const saved = localStorage.getItem('bolo_autocopy');
      return saved !== null ? JSON.parse(saved) : true;
    } catch (e) {
      return true;
    }
  });

  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('bolo_sound');
      return saved !== null ? JSON.parse(saved) : true;
    } catch (e) {
      return true;
    }
  });

  const [isCompact, setIsCompact] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.location.search.includes('compact=true');
    }
    return false;
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [vocabOpen, setVocabOpen] = useState(false);
  const [teachHindi, setTeachHindi] = useState('');
  const [teachHinglish, setTeachHinglish] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [copied, setCopied] = useState(false);

  // Sync settings
  useEffect(() => {
    localStorage.setItem('bolo_custom_vocab', JSON.stringify(customVocab));
  }, [customVocab]);

  useEffect(() => {
    localStorage.setItem('bolo_history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem('bolo_autocopy', JSON.stringify(autoCopy));
  }, [autoCopy]);

  useEffect(() => {
    localStorage.setItem('bolo_sound', JSON.stringify(soundEnabled));
  }, [soundEnabled]);

  // Mini Window Auto-resize & Styling (Win+H Voice Typing Pill)
  useEffect(() => {
    if (isCompact) {
      document.title = 'BoloHinglish Voice Typing (Win+H)';
      document.body.classList.add('compact-viewport');
      try {
        window.resizeTo(520, 78);
      } catch (e) {}
    } else {
      document.title = 'BoloHinglish - Voice Typer Studio';
      document.body.classList.remove('compact-viewport');
    }
  }, [isCompact]);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage('');
    }, 2800);
  }, []);

  const addHistoryItem = useCallback((text) => {
    if (!text || !text.trim()) return;
    setHistory(prev => {
      if (prev.length > 0 && prev[0].text === text.trim()) return prev;
      const newItem = {
        id: Date.now().toString(),
        text: text.trim(),
        timestamp: new Date().toISOString()
      };
      return [newItem, ...prev.slice(0, 49)];
    });
  }, []);

  const {
    isListening,
    finalHinglish,
    finalDevanagari,
    interimHinglish,
    interimDevanagari,
    alignedTokens,
    supported,
    errorStatus,
    toggleListening,
    clearAll,
    setFinalHinglish,
    setFinalDevanagari
  } = useHinglishSpeech({
    customVocab,
    autoCopy,
    soundEnabled,
    onAutoCopy: (text) => {
      showToast('⚡ Auto-Copied Hinglish to Clipboard!');
    },
    onAddHistory: (text) => {
      addHistoryItem(text);
    }
  });

  // Zero-Friction Automatic Learning Engine
  const autoLearnTimerRef = React.useRef(null);

  const handleHinglishChange = useCallback((newText) => {
    setFinalHinglish(newText);

    if (autoLearnTimerRef.current) clearTimeout(autoLearnTimerRef.current);

    // Debounce to allow user to finish typing their correction
    autoLearnTimerRef.current = setTimeout(() => {
      if (!alignedTokens || alignedTokens.length === 0) return;

      const newWords = newText.trim().split(/\s+/).filter(Boolean);
      const expectedWords = alignedTokens.map(t => t.hing);

      // 1. Equal word count: 1-to-1 position check
      if (newWords.length === expectedWords.length) {
        for (let i = 0; i < newWords.length; i++) {
          const expected = expectedWords[i].toLowerCase();
          const actual = newWords[i].toLowerCase();
          const token = alignedTokens[i];

          if (expected !== actual && actual.length > 0 && /^[a-zA-Z]+$/.test(actual)) {
            if (customVocab[token.dev] !== actual) {
              setCustomVocab(prev => ({
                ...prev,
                [token.dev]: actual
              }));
              showToast(`⚡ Auto-Learned: "${token.dev}" ➔ "${actual}"!`);
              break;
            }
          }
        }
      } else if (newWords.length > 0 && expectedWords.length > 0) {
        // 2. Different length (user added/removed space): scan aligned tokens
        for (let i = 0; i < Math.min(newWords.length, alignedTokens.length); i++) {
          const actual = newWords[i].toLowerCase();
          const expected = alignedTokens[i].hing.toLowerCase();
          const token = alignedTokens[i];

          if (expected !== actual && actual.length > 1 && /^[a-zA-Z]+$/.test(actual)) {
            if (customVocab[token.dev] !== actual) {
              setCustomVocab(prev => ({
                ...prev,
                [token.dev]: actual
              }));
              showToast(`⚡ Auto-Learned: "${token.dev}" ➔ "${actual}"!`);
              break;
            }
          }
        }
      }
    }, 850);
  }, [alignedTokens, customVocab, setFinalHinglish, showToast]);

  const handleCopy = useCallback((text) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      if (soundEnabled) playCopySound();
      setCopied(true);
      showToast('📋 Copied Hinglish to Clipboard!');
      addHistoryItem(text);
      setTimeout(() => setCopied(false), 1600);
    }).catch(err => {
      console.error('Clipboard copy failed:', err);
    });
  }, [soundEnabled, showToast, addHistoryItem]);

  const handleClear = useCallback(() => {
    clearAll();
    if (soundEnabled) playClearSound();
    showToast('Cleared transcript!');
  }, [clearAll, soundEnabled, showToast]);

  const handleAppendFromHistory = useCallback((text) => {
    setFinalHinglish(prev => (prev ? `${prev} ${text}` : text));
    showToast('Inserted from history!');
  }, [setFinalHinglish, showToast]);

  // Two-way synchronization when editing Devanagari directly
  const handleDevanagariChange = useCallback((newDevText) => {
    setFinalDevanagari(newDevText);
    const transliterated = devanagariToHinglish(newDevText, customVocab);
    setFinalHinglish(transliterated);
  }, [customVocab, setFinalDevanagari, setFinalHinglish]);

  // Global spacebar shortcut to toggle mic
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isInput = tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable;
      if (e.code === 'Space' && !isInput && !historyOpen && !vocabOpen) {
        e.preventDefault();
        toggleListening();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleListening, historyOpen, vocabOpen]);

  return (
    <div className={`app-container theme-expressive ${isCompact ? 'compact-window' : ''}`}>
      {/* Compact Mode Float Bar */}
      {isCompact ? (
        <CompactMode
          isListening={isListening}
          onToggleListening={toggleListening}
          finalHinglish={finalHinglish}
          interimHinglish={interimHinglish}
          onHinglishChange={handleHinglishChange}
          onCopy={handleCopy}
          onClear={handleClear}
          onExpand={() => setIsCompact(false)}
          copied={copied}
          autoCopy={autoCopy}
        />
      ) : (
        <div className="main-wrapper">

          {/* Header */}
          <Header
            isListening={isListening}
            autoCopy={autoCopy}
            setAutoCopy={setAutoCopy}
            soundEnabled={soundEnabled}
            setSoundEnabled={setSoundEnabled}
            isCompact={isCompact}
            setIsCompact={setIsCompact}
            onOpenHistory={() => setHistoryOpen(true)}
            onOpenVocab={() => setVocabOpen(true)}
            historyCount={history.length}
          />

          {/* Error / Browser Notice Banner */}
          {!supported && (
            <div className="error-banner">
              ⚠️ Web Speech API is not supported in this browser. Please open in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.
            </div>
          )}
          {errorStatus && (
            <div className="error-banner">
              ⚠️ {errorStatus}
            </div>
          )}

          {/* Hero Mic Section */}
          <MicHero
            isListening={isListening}
            onToggleListening={toggleListening}
            autoCopy={autoCopy}
            setAutoCopy={setAutoCopy}
            interimHinglish={interimHinglish}
          />

          {/* Dual Stream Output Grid */}
          <OutputGrid
            finalHinglish={finalHinglish}
            interimHinglish={interimHinglish}
            finalDevanagari={finalDevanagari}
            interimDevanagari={interimDevanagari}
            onHinglishChange={handleHinglishChange}
            onDevanagariChange={handleDevanagariChange}
            onTeachWord={(dev, hing) => {
              setTeachHindi(dev);
              setTeachHinglish(hing);
              setVocabOpen(true);
            }}
            onCopy={handleCopy}
            onClear={handleClear}
            copied={copied}
          />

          {/* Explanatory Cards & Shortcuts */}
          <div className="tips-container">
            <div className="tip-box highlight-box">
              <div className="tip-title">⚡ 250+ English Loanwords Supported</div>
              <div>
                Common English words spoken in Hindi (*call, meeting, office, check, link, screen, code, problem, ok, bro, please, thanks*) are automatically preserved in clean Latin spelling!
              </div>
            </div>

            <div className="tip-box">
              <div className="tip-title">⌫ Smart Voice & Button Backspace</div>
              <div>
                Say <code>"Backspace"</code> or <code>"Hatao"</code> into the mic or click <strong>⌫ Backspace Word</strong> to erase the last word from both Hinglish and Devanagari in real-time.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* History Slide-over Drawer */}
      <HistoryDrawer
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        history={history}
        onCopyText={handleCopy}
        onAppendText={handleAppendFromHistory}
        onClearHistory={() => setHistory([])}
        onDeleteItem={(id) => setHistory(prev => prev.filter(item => item.id !== id))}
      />

      {/* Custom Vocabulary Modal */}
      <CustomVocabModal
        isOpen={vocabOpen}
        onClose={() => {
          setVocabOpen(false);
          setTeachHindi('');
          setTeachHinglish('');
        }}
        customVocab={customVocab}
        onUpdateVocab={setCustomVocab}
        initialHindi={teachHindi}
        initialHinglish={teachHinglish}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="toast-notification">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
