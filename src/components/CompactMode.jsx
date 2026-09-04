import React, { useState, useEffect } from 'react';
import { Mic, Settings, HelpCircle, X } from 'lucide-react';

export function CompactMode({
  isListening,
  onToggleListening,
  finalHinglish,
  interimHinglish,
  onClear,
  onOpenSettings,
  onExpand
}) {
  const [showHelp, setShowHelp] = useState(false);
  const currentText = finalHinglish + (interimHinglish ? (finalHinglish ? ' ' : '') + interimHinglish : '');

  // Automatically send text to active window via direct-typing bridge
  useEffect(() => {
    if (finalHinglish && finalHinglish.trim()) {
      try {
        navigator.clipboard.writeText(finalHinglish.trim()).then(() => {
          fetch('/api/type', { method: 'POST' }).catch(() => {});
        }).catch(() => {});
      } catch (e) {}
    }
  }, [finalHinglish]);

  const handleClose = () => {
    try {
      window.close();
    } catch (e) {}
    if (onExpand) onExpand();
  };

  return (
    <div className="win11-voice-card-wrapper">
      <div className="win11-voice-card">
        
        {/* Top Header with Drag Handle and Close Button */}
        <div className="win11-card-header">
          <div className="win11-drag-handle" title="Drag to move" />
          <button
            onClick={handleClose}
            className="win11-close-btn"
            title="Close voice typing"
            id="win11-close-button"
          >
            <X size={15} strokeWidth={2} />
          </button>
        </div>

        {/* Hairline Divider */}
        <div className="win11-divider" />

        {/* Status Prompt / Live Stream Text */}
        <div className="win11-status-container">
          {showHelp ? (
            <span className="win11-help-text">
              Click in any app (Notepad, Word, WhatsApp) & speak in Hindi!
            </span>
          ) : isListening ? (
            <div className="win11-listening-stream">
              {currentText ? (
                <span className="win11-live-text">{currentText}</span>
              ) : (
                <span className="win11-listening-label">Listening...</span>
              )}
            </div>
          ) : (
            <span className="win11-prompt-text">
              Select a text box to use voice typing
            </span>
          )}
        </div>

        {/* Bottom Control Row: Exactly 3 Infographic Icons */}
        <div className="win11-controls-row">
          
          {/* 1. Left: Settings Icon */}
          <button
            onClick={onOpenSettings || onExpand}
            className="win11-icon-btn"
            title="Settings & Custom Vocabulary"
            id="win11-settings-button"
          >
            <Settings size={21} strokeWidth={1.8} />
          </button>

          {/* 2. Center: Large Windows Blue Microphone */}
          <div className="win11-mic-wrapper">
            <button
              onClick={onToggleListening}
              className={`win11-mic-btn ${isListening ? 'active' : ''}`}
              title={isListening ? 'Stop listening (Spacebar)' : 'Start listening (Spacebar)'}
              id="win11-mic-button"
            >
              <Mic size={25} color="#ffffff" strokeWidth={2.2} />
            </button>
            {isListening && <div className="win11-mic-pulse-ring" />}
          </div>

          {/* 3. Right: Help Icon */}
          <button
            onClick={() => setShowHelp(prev => !prev)}
            className={`win11-icon-btn ${showHelp ? 'active' : ''}`}
            title="Voice typing tips"
            id="win11-help-button"
          >
            <HelpCircle size={21} strokeWidth={1.8} />
          </button>

        </div>

      </div>
    </div>
  );
}
