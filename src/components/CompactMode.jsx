import React, { useState, useEffect, useRef } from 'react';
import { Mic, Settings, HelpCircle, X } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';

export function CompactMode({
  isListening,
  onToggleListening,
  lastFinalChunk,
  finalHinglish,
  interimHinglish,
  onOpenSettings,
  onExpand
}) {
  const [showHelp, setShowHelp] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState('');
  const lastDispatchedSeqRef = useRef(0);
  const currentText = finalHinglish + (interimHinglish ? (finalHinglish ? ' ' : '') + interimHinglish : '');

  // Send ONLY the newly finalized utterance delta (never re-paste entire transcript on edits)
  useEffect(() => {
    if (!lastFinalChunk || !lastFinalChunk.text || lastFinalChunk.seq === lastDispatchedSeqRef.current) {
      return;
    }
    lastDispatchedSeqRef.current = lastFinalChunk.seq;

    copyToClipboard(lastFinalChunk.text).then((copied) => {
      if (!copied) return;
      fetch('/api/type', { method: 'POST' })
        .then((res) => {
          if (res.ok) {
            setBridgeStatus('Typed');
          } else {
            setBridgeStatus('Copied');
          }
          setTimeout(() => setBridgeStatus(''), 1400);
        })
        .catch(() => {
          setBridgeStatus('Copied');
          setTimeout(() => setBridgeStatus(''), 1400);
        });
    });
  }, [lastFinalChunk]);

  const handleClose = () => {
    try {
      window.close();
    } catch {
      // ignore if inline
    }
    if (onExpand) onExpand();
  };

  return (
    <div className="win11-voice-card-wrapper">
      <div className="win11-voice-card">
        <div className="win11-card-header">
          <div className="win11-drag-handle" aria-hidden="true" />
          <button
            type="button"
            onClick={handleClose}
            className="win11-close-btn"
            title="Close mini voice typing"
            aria-label="Close mini voice typing"
            id="win11-close-button"
          >
            <X size={15} strokeWidth={2} />
          </button>
        </div>

        <div className="win11-divider" />

        <div className="win11-status-container" aria-live="polite">
          {showHelp ? (
            <span className="win11-help-text">
              Speak in Hindi! Text copies automatically. On local desktop bridge, it pastes directly too.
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
              {bridgeStatus ? `${bridgeStatus} to clipboard` : 'Tap mic to dictate Hinglish'}
            </span>
          )}
        </div>

        <div className="win11-controls-row">
          <button
            type="button"
            onClick={onOpenSettings || onExpand}
            className="win11-icon-btn"
            title="Custom Names & Vocabulary"
            aria-label="Open custom names and vocabulary"
            id="win11-settings-button"
          >
            <Settings size={21} strokeWidth={1.8} />
          </button>

          <div className="win11-mic-wrapper">
            <button
              type="button"
              onClick={onToggleListening}
              className={`win11-mic-btn ${isListening ? 'active' : ''}`}
              aria-pressed={isListening}
              aria-label={isListening ? 'Stop listening' : 'Start listening'}
              title={isListening ? 'Stop listening (Spacebar)' : 'Start listening (Spacebar)'}
              id="win11-mic-button"
            >
              <Mic size={25} color="#ffffff" strokeWidth={2.2} />
            </button>
            {isListening && <div className="win11-mic-pulse-ring" aria-hidden="true" />}
          </div>

          <button
            type="button"
            onClick={() => setShowHelp((prev) => !prev)}
            className={`win11-icon-btn ${showHelp ? 'active' : ''}`}
            aria-pressed={showHelp}
            aria-label="Toggle voice typing help"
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
