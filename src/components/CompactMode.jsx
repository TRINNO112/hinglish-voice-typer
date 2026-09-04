import React, { useState, useRef, useEffect } from 'react';
import { Mic, Copy, Check, Maximize2, Trash2, Zap, Edit3, X } from 'lucide-react';
import confetti from 'canvas-confetti';

export function CompactMode({
  isListening,
  onToggleListening,
  finalHinglish,
  interimHinglish,
  onHinglishChange,
  onCopy,
  onClear,
  onExpand,
  copied,
  autoCopy
}) {
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef(null);
  const currentText = finalHinglish + (interimHinglish ? (finalHinglish ? ' ' : '') + interimHinglish : '');

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const handleCopy = () => {
    if (!currentText.trim()) return;
    onCopy(currentText.trim());
    try {
      confetti({
        particleCount: 25,
        spread: 45,
        origin: { y: 0.5 },
        colors: ['#0078d4', '#2563eb', '#16a34a']
      });
    } catch (e) {}
  };

  const handleClose = () => {
    try {
      window.close();
    } catch (e) {}
    if (onExpand) onExpand();
  };

  return (
    <div className="compact-bar-wrapper">
      <div className="compact-bar-inner win-h-pill">
        
        {/* Win 11 Style Acrylic Accent Blue Mic Button */}
        <button
          onClick={onToggleListening}
          className={`compact-mic-btn ${isListening ? 'active' : ''}`}
          title={isListening ? 'Stop Listening (Spacebar)' : 'Start Listening (Spacebar)'}
          id="winh-mic-button"
        >
          <Mic size={17} className={isListening ? 'pulse-icon' : ''} />
        </button>

        {/* Mini Audio Equalizer Wave when Listening */}
        {isListening && (
          <div className="compact-audio-wave">
            <span className="mini-wave w1" />
            <span className="mini-wave w2" />
            <span className="mini-wave w3" />
          </div>
        )}

        {/* Live Stream Text Display or Inline Editor */}
        <div className="compact-text-stream" onDoubleClick={() => setIsEditing(true)}>
          {isEditing ? (
            <input
              ref={inputRef}
              type="text"
              className="compact-inline-input"
              value={finalHinglish}
              onChange={(e) => onHinglishChange && onHinglishChange(e.target.value)}
              onBlur={() => setIsEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setIsEditing(false);
              }}
              placeholder="Type or correct words..."
            />
          ) : currentText ? (
            <span className="stream-content" title="Double click to edit or fix words">
              {finalHinglish}
              {interimHinglish && <span className="stream-interim"> {interimHinglish}</span>}
            </span>
          ) : (
            <span className="stream-placeholder">
              {isListening ? 'Listening...' : 'Press Mic or Space to speak'}
            </span>
          )}
        </div>

        {/* Action buttons */}
        <div className="compact-actions">
          {autoCopy && (
            <span className="auto-copy-indicator" title="Auto-copy on silence active">
              <Zap size={13} />
            </span>
          )}

          {/* Quick Edit button */}
          <button
            onClick={() => setIsEditing(!isEditing)}
            disabled={!finalHinglish.trim()}
            className={`compact-action-btn ${isEditing ? 'active' : ''}`}
            title="Edit text to auto-learn word corrections"
          >
            <Edit3 size={13} />
          </button>

          {/* Copy button */}
          <button
            onClick={handleCopy}
            disabled={!currentText.trim()}
            className={`compact-action-btn ${copied ? 'copied' : ''}`}
            title="Copy Hinglish to Clipboard"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
          </button>

          {/* Clear button */}
          <button
            onClick={onClear}
            disabled={!currentText.trim()}
            className="compact-action-btn danger"
            title="Clear text"
          >
            <Trash2 size={13} />
          </button>

          {/* Expand back to Full Studio */}
          <button
            onClick={onExpand}
            className="compact-action-btn expand"
            title="Expand to Full Studio View"
          >
            <Maximize2 size={13} />
          </button>

          {/* Close Window Button (Win+H style) */}
          <button
            onClick={handleClose}
            className="compact-action-btn close-pill"
            title="Close Voice Typing"
          >
            <X size={14} />
          </button>
        </div>

      </div>
    </div>
  );
}
