import React from 'react';
import { Volume2, VolumeX, Sparkles, BookOpen, History, Maximize2, Minimize2, Check } from 'lucide-react';

export function Header({
  isListening,
  autoCopy,
  setAutoCopy,
  soundEnabled,
  setSoundEnabled,
  isCompact,
  setIsCompact,
  onOpenHistory,
  onOpenVocab,
  historyCount
}) {
  return (
    <header className="header-container">
      <div className="logo-group">
        <div className="logo-icon-box">
          <span className="logo-text">BH</span>
        </div>
        <div>
          <div className="brand-row">
            <h1 className="brand-title">BoloHinglish</h1>
            <span className="version-pill">v1.0</span>
          </div>
          <p className="brand-subtitle">Real-time Speech $\to$ Romanized Hinglish</p>
        </div>
      </div>

      <div className="header-controls">
        {/* Live status badge */}
        <div className={`status-pill ${isListening ? 'active' : ''}`}>
          <span className={`status-dot ${isListening ? 'pulse' : ''}`} />
          <span className="status-text">{isListening ? 'Listening (Bolo bhai...)' : 'Ready'}</span>
        </div>

        <div className="header-actions">
          {/* History button */}
          <button
            onClick={onOpenHistory}
            className="icon-btn"
            title="Utterance History"
          >
            <History size={16} />
            {historyCount > 0 && <span className="btn-count-badge">{historyCount}</span>}
          </button>

          {/* Custom Vocabulary button */}
          <button
            onClick={onOpenVocab}
            className="icon-btn"
            title="Custom Slang & Dictionary"
          >
            <BookOpen size={16} />
          </button>

          {/* Sound toggle button */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`icon-btn ${soundEnabled ? 'active-icon' : ''}`}
            title={soundEnabled ? 'Acoustic Chimes Enabled' : 'Muted'}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          {/* Compact / Mini Bar Mode toggle (Win+H style popup dialog) */}
          <button
            onClick={() => {
              if (!isCompact) {
                const w = 260;
                const h = 160;
                const left = Math.round((window.screen.width - w) / 2);
                const top = 28;
                const popup = window.open(
                  `${window.location.origin}/?compact=true`,
                  'BoloHinglishMini',
                  `popup=yes,width=${w},height=${h},top=${top},left=${left},toolbar=no,menubar=no,status=no,resizable=yes`
                );
                if (popup) {
                  popup.focus();
                  return;
                }
              }
              setIsCompact(!isCompact);
            }}
            className="icon-btn highlight"
            title={isCompact ? 'Full App View' : 'Launch Win+H Style Floating Mini Bar'}
          >
            {isCompact ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
            <span className="btn-label-text">{isCompact ? 'Full' : 'Mini Bar'}</span>
          </button>

        </div>
      </div>
    </header>
  );
}
