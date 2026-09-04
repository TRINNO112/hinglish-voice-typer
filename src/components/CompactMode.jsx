import React from 'react';
import { Mic, Copy, Check, Maximize2, Trash2, Zap, Delete } from 'lucide-react';
import confetti from 'canvas-confetti';

export function CompactMode({
  isListening,
  onToggleListening,
  finalHinglish,
  interimHinglish,
  onBackspaceWord,
  onCopy,
  onClear,
  onExpand,
  copied,
  autoCopy
}) {
  const currentText = finalHinglish + (interimHinglish ? (finalHinglish ? ' ' : '') + interimHinglish : '');

  const handleCopy = () => {
    if (!currentText.trim()) return;
    onCopy(currentText.trim());
    try {
      confetti({
        particleCount: 20,
        spread: 35,
        origin: { y: 0.9 },
        colors: ['#db2777', '#2563eb', '#16a34a']
      });
    } catch (e) {}
  };

  return (
    <div className="compact-bar-wrapper">
      <div className="compact-bar-inner">
        
        {/* Compact Mic Button */}
        <button
          onClick={onToggleListening}
          className={`compact-mic-btn ${isListening ? 'active' : ''}`}
          title={isListening ? 'Stop Listening (Spacebar)' : 'Start Listening (Spacebar)'}
        >
          <Mic size={20} className={isListening ? 'pulse-icon' : ''} />
          <span className="compact-mic-label">{isListening ? 'REC' : 'MIC'}</span>
        </button>

        {/* Live Stream Text Display */}
        <div className="compact-text-stream">
          {currentText ? (
            <span className="stream-content">
              {finalHinglish}
              {interimHinglish && <span className="stream-interim"> {interimHinglish}</span>}
            </span>
          ) : (
            <span className="stream-placeholder">
              {isListening ? 'Bolo bhai... (Say "backspace" to undo)' : 'Press Mic or Spacebar to dictate...'}
            </span>
          )}
        </div>

        {/* Action buttons */}
        <div className="compact-actions">
          {autoCopy && (
            <span className="auto-copy-indicator" title="Auto-copy on silence enabled">
              <Zap size={13} />
            </span>
          )}

          <button
            onClick={onBackspaceWord}
            disabled={!currentText.trim()}
            className="compact-action-btn backspace"
            title="Backspace last word"
          >
            <Delete size={15} />
          </button>

          <button
            onClick={handleCopy}
            disabled={!currentText.trim()}
            className={`compact-action-btn ${copied ? 'copied' : ''}`}
            title="Copy Hinglish"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>

          <button
            onClick={onClear}
            disabled={!currentText.trim()}
            className="compact-action-btn danger"
            title="Clear text"
          >
            <Trash2 size={16} />
          </button>

          <button
            onClick={onExpand}
            className="compact-action-btn expand"
            title="Expand to Full View"
          >
            <Maximize2 size={16} />
          </button>
        </div>

      </div>
    </div>
  );
}
