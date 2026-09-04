import React from 'react';
import { Mic, MicOff, Zap } from 'lucide-react';

export function MicHero({
  isListening,
  onToggleListening,
  autoCopy,
  setAutoCopy,
  interimHinglish
}) {
  return (
    <div className="mic-hero-section">
      <div className="mic-button-container">
        {/* Dynamic pulse rings when recording */}
        {isListening && <div className="pulse-ring ring-1" />}
        {isListening && <div className="pulse-ring ring-2" />}

        <button
          onClick={onToggleListening}
          className={`hero-mic-btn ${isListening ? 'listening' : 'idle'}`}
          title={isListening ? 'Stop Listening (Spacebar)' : 'Start Listening in Hindi/Hinglish (Spacebar)'}
        >
          {isListening ? (
            <Mic className="mic-icon animate-bounce-subtle" size={38} />
          ) : (
            <Mic size={38} />
          )}
          <span className="mic-btn-subtext">
            {isListening ? 'STOP' : 'BOLO'}
          </span>
        </button>
      </div>

      <div className="mic-hero-footer">
        <div className="shortcut-hint">
          <kbd className="kbd-pill">SPACEBAR</kbd>
          <span>to toggle mic anytime</span>
        </div>

        <label className="auto-copy-toggle">
          <input
            type="checkbox"
            checked={autoCopy}
            onChange={(e) => setAutoCopy(e.target.checked)}
          />
          <Zap size={14} className={autoCopy ? 'text-accent-yellow' : 'text-muted'} />
          <span>Auto-copy on silence (1.2s)</span>
        </label>
      </div>

      {/* Live Interim Preview Bubble */}
      {interimHinglish && (
        <div className="interim-floating-preview">
          <span className="interim-label">Speaking:</span>
          <span className="interim-stream">{interimHinglish} ...</span>
        </div>
      )}
    </div>
  );
}
