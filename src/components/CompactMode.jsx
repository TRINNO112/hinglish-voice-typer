import React, { useState } from 'react';
import { Mic, Copy, Check, Maximize2, Trash2, Zap, Delete, ArrowUp, ArrowDown } from 'lucide-react';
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
  const [positionTop, setPositionTop] = useState(true);
  const currentText = finalHinglish + (interimHinglish ? (finalHinglish ? ' ' : '') + interimHinglish : '');

  const handleCopy = () => {
    if (!currentText.trim()) return;
    onCopy(currentText.trim());
    try {
      confetti({
        particleCount: 25,
        spread: 45,
        origin: { y: positionTop ? 0.2 : 0.85 },
        colors: ['#db2777', '#2563eb', '#16a34a']
      });
    } catch (e) {}
  };

  return (
    <div className={`compact-bar-wrapper ${positionTop ? 'pos-top' : 'pos-bottom'}`}>
      <div className="compact-bar-inner win-h-pill">
        
        {/* Win+H Style Compact Mic Button */}
        <button
          onClick={onToggleListening}
          className={`compact-mic-btn ${isListening ? 'active' : ''}`}
          title={isListening ? 'Stop Listening (Spacebar)' : 'Start Listening (Spacebar)'}
        >
          <Mic size={18} className={isListening ? 'pulse-icon' : ''} />
        </button>

        {/* Mini Audio Equalizer when Listening */}
        {isListening && (
          <div className="compact-audio-wave">
            <span className="mini-wave w1" />
            <span className="mini-wave w2" />
            <span className="mini-wave w3" />
          </div>
        )}

        {/* Live Stream Text Display */}
        <div className="compact-text-stream">
          {currentText ? (
            <span className="stream-content">
              {finalHinglish}
              {interimHinglish && <span className="stream-interim"> {interimHinglish}</span>}
            </span>
          ) : (
            <span className="stream-placeholder">
              {isListening ? 'Bolo... (Say "backspace" to undo)' : 'BoloHinglish Voice Bar • Press Mic or Space to speak'}
            </span>
          )}
        </div>

        {/* Action buttons */}
        <div className="compact-actions">
          {autoCopy && (
            <span className="auto-copy-indicator" title="Auto-copy on 1.2s silence active">
              <Zap size={13} />
            </span>
          )}

          {/* Quick Backspace button */}
          <button
            onClick={onBackspaceWord}
            disabled={!currentText.trim()}
            className="compact-action-btn backspace"
            title="Backspace last spoken word (⌫)"
          >
            <Delete size={14} />
          </button>

          {/* Copy button */}
          <button
            onClick={handleCopy}
            disabled={!currentText.trim()}
            className={`compact-action-btn ${copied ? 'copied' : ''}`}
            title="Copy Hinglish to Clipboard"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>

          {/* Clear button */}
          <button
            onClick={onClear}
            disabled={!currentText.trim()}
            className="compact-action-btn danger"
            title="Clear text"
          >
            <Trash2 size={14} />
          </button>

          {/* Dock Position toggle (Top / Bottom) */}
          <button
            onClick={() => setPositionTop(!positionTop)}
            className="compact-action-btn"
            title={positionTop ? 'Move to Bottom' : 'Move to Top (Win+H style)'}
          >
            {positionTop ? <ArrowDown size={13} /> : <ArrowUp size={13} />}
          </button>

          {/* Expand back to Full Studio */}
          <button
            onClick={onExpand}
            className="compact-action-btn expand"
            title="Expand to Full Studio View"
          >
            <Maximize2 size={14} />
          </button>
        </div>

      </div>
    </div>
  );
}
