import React from 'react';
import { Mic, Zap } from 'lucide-react';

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
        {/* Dynamic Expressive pulse rings when recording */}
        {isListening && <div className="pulse-ring ring-1" />}
        {isListening && <div className="pulse-ring ring-2" />}

        <button
          onClick={onToggleListening}
          className={`hero-mic-btn ${isListening ? 'listening' : 'idle'}`}
          title={isListening ? 'Stop Listening (Spacebar)' : 'Start Listening in Hindi/Hinglish (Spacebar)'}
        >
          <Mic size={38} className={isListening ? 'animate-mic-pulse' : ''} />
          <span className="mic-btn-subtext">
            {isListening ? 'STOP' : 'BOLO'}
          </span>
        </button>
      </div>

      {/* Audio Wave Visualizer Simulation when Speaking */}
      {isListening && (
        <div className="audio-wave-bar">
          <span className="wave-bar bar-1" />
          <span className="wave-bar bar-2" />
          <span className="wave-bar bar-3" />
          <span className="wave-bar bar-4" />
          <span className="wave-bar bar-5" />
          <span className="wave-bar bar-6" />
          <span className="wave-bar bar-7" />
        </div>
      )}

      {/* Quick Action Helpers */}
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
          <Zap size={14} className={autoCopy ? 'text-accent-primary' : 'text-muted'} />
          <span>Auto-copy on silence (1.2s)</span>
        </label>
      </div>

      {/* Live Interim Preview Bubble */}
      {interimHinglish && (
        <div className="interim-floating-preview">
          <span className="interim-label">Live Dictation:</span>
          <span className="interim-stream">{interimHinglish} ...</span>
        </div>
      )}
    </div>
  );
}
