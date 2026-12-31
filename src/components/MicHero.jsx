import React from 'react';
import { Mic, Zap } from 'lucide-react';

export function MicHero({
  isListening,
  onToggleListening,
  autoCopy,
  setAutoCopy,
  interimHinglish,
  supported = true
}) {
  return (
    <div className="mic-hero-section">
      <div className="mic-button-container">
        {isListening && <div className="pulse-ring ring-1" aria-hidden="true" />}
        {isListening && <div className="pulse-ring ring-2" aria-hidden="true" />}

        <button
          type="button"
          onClick={onToggleListening}
          disabled={!supported}
          className={`hero-mic-btn ${isListening ? 'listening' : 'idle'}`}
          aria-pressed={isListening}
          aria-label={isListening ? 'Stop listening' : 'Start listening in Hindi or Hinglish'}
          title={isListening ? 'Stop Listening (Spacebar)' : 'Start Listening in Hindi/Hinglish (Spacebar)'}
        >
          <Mic size={38} className={isListening ? 'animate-mic-pulse' : ''} />
          <span className="mic-btn-subtext">
            {isListening ? 'STOP' : 'BOLO'}
          </span>
        </button>
      </div>

      {isListening && (
        <div className="audio-wave-bar" aria-hidden="true">
          <span className="wave-bar bar-1" />
          <span className="wave-bar bar-2" />
          <span className="wave-bar bar-3" />
          <span className="wave-bar bar-4" />
          <span className="wave-bar bar-5" />
          <span className="wave-bar bar-6" />
          <span className="wave-bar bar-7" />
        </div>
      )}

      <div className="mic-hero-footer">
        <div className="shortcut-hint desktop-only-hint">
          <kbd className="kbd-pill">SPACEBAR</kbd>
          <span>to toggle mic anytime</span>
        </div>

        <label className="auto-copy-toggle">
          <input
            type="checkbox"
            checked={autoCopy}
            onChange={(e) => setAutoCopy(e.target.checked)}
          />
          <Zap size={14} className={autoCopy ? 'text-accent-primary' : 'text-muted'} />
          <span>Auto-copy on silence (1.2s)</span>
        </label>
      </div>

      {interimHinglish && (
        <div className="interim-floating-preview" aria-live="polite">
          <span className="interim-label">Live Dictation:</span>
          <span className="interim-stream">{interimHinglish} ...</span>
        </div>
      )}
    </div>
  );
}
