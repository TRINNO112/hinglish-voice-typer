import React, { useState, useRef, useEffect } from 'react';
import {
  Copy,
  Check,
  Trash2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Delete,
  Share2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { canWebShare, prefersReducedMotion, shareText } from '../utils/clipboard';

export function OutputGrid({
  finalHinglish,
  interimHinglish,
  finalDevanagari,
  interimDevanagari,
  onHinglishChange,
  onDevanagariChange,
  onBackspaceWord,
  onTeachWord = () => {},
  onCopy,
  onClear,
  copied
}) {
  const [showDevanagari, setShowDevanagari] = useState(true);
  const hinglishTextareaRef = useRef(null);
  const devanagariTextareaRef = useRef(null);

  useEffect(() => {
    if (hinglishTextareaRef.current) {
      hinglishTextareaRef.current.scrollTop = hinglishTextareaRef.current.scrollHeight;
    }
    if (devanagariTextareaRef.current) {
      devanagariTextareaRef.current.scrollTop = devanagariTextareaRef.current.scrollHeight;
    }
  }, [finalHinglish, finalDevanagari]);

  const wordCount = finalHinglish.trim() ? finalHinglish.trim().split(/\s+/).length : 0;
  const charCount = finalHinglish.length;

  const handleCopy = () => {
    if (!finalHinglish.trim()) return;
    onCopy(finalHinglish.trim());
    if (!prefersReducedMotion()) {
      try {
        confetti({
          particleCount: 30,
          spread: 55,
          origin: { y: 0.8 },
          colors: ['#db2777', '#2563eb', '#16a34a', '#d97706']
        });
      } catch {
        // optional celebration
      }
    }
  };

  const handleShare = async () => {
    if (!finalHinglish.trim()) return;
    const res = await shareText({
      title: 'BoloHinglish Transcript',
      text: finalHinglish.trim()
    });
    if (!res.shared && res.reason !== 'cancelled') {
      onCopy(finalHinglish.trim());
    }
  };

  return (
    <div className="output-section">
      <div className={`output-grid-layout ${showDevanagari ? 'dual' : 'single'}`}>
        {/* Romanized Hinglish Main Panel */}
        <div className="output-card hinglish-card">
          <div className="card-header">
            <div className="card-title-group">
              <span className="card-tag primary">Romanized Hindi</span>
              <span className="card-subtag">Ready to Paste</span>
            </div>
            <div className="stats-group">
              <span className="stat-pill">{wordCount} words</span>
              <span className="stat-pill">{charCount} chars</span>
            </div>
          </div>

          <div className="textarea-wrapper">
            <label htmlFor="hinglish-output-textarea" className="sr-only">
              Romanized Hindi output
            </label>
            <textarea
              id="hinglish-output-textarea"
              ref={hinglishTextareaRef}
              className="output-textarea hinglish-text"
              value={finalHinglish}
              onChange={(e) => onHinglishChange(e.target.value)}
              placeholder="Bolo... your Romanized Hindi appears here! You can type, edit, and use Backspace freely."
              rows={6}
            />
            {interimHinglish && (
              <div className="interim-live-badge" aria-live="polite">
                <span className="live-dot" />
                <span className="live-text">{interimHinglish} ...</span>
              </div>
            )}
          </div>

          <div className="card-actions">
            <div className="action-left">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!finalHinglish.trim()}
                className={`action-btn btn-primary ${copied ? 'copied' : ''}`}
                title="Copy to Clipboard"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>

              {canWebShare() && (
                <button
                  type="button"
                  onClick={handleShare}
                  disabled={!finalHinglish.trim()}
                  className="action-btn btn-secondary"
                  aria-label="Share transcript"
                >
                  <Share2 size={15} />
                  <span>Share</span>
                </button>
              )}

              <button
                type="button"
                onClick={onBackspaceWord}
                disabled={!finalHinglish.trim() && !finalDevanagari.trim()}
                className="action-btn backspace-btn"
                title="Remove last word from both panels"
                aria-label="Backspace last word"
              >
                <Delete size={15} />
                <span>Backspace Word</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const lastHing = finalHinglish.trim().split(/\s+/).pop() || '';
                  const lastDev = finalDevanagari.trim().split(/\s+/).pop() || '';
                  onTeachWord(lastDev, lastHing);
                }}
                disabled={!finalHinglish.trim() && !finalDevanagari.trim()}
                className="action-btn btn-secondary teach-btn"
                title="Teach Bolo your custom spelling for a word"
              >
                <Sparkles size={14} />
                <span>Teach Word</span>
              </button>

              <button
                type="button"
                onClick={onClear}
                disabled={!finalHinglish && !finalDevanagari}
                className="action-btn btn-danger"
                title="Clear All"
              >
                <Trash2 size={16} />
                <span>Clear</span>
              </button>
            </div>

            <div className="action-right">
              <button
                type="button"
                onClick={() => setShowDevanagari(!showDevanagari)}
                className="toggle-text-btn"
                aria-expanded={showDevanagari}
              >
                {showDevanagari ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                <span>{showDevanagari ? 'Hide Devanagari' : 'Show Devanagari'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Editable Devanagari ASR Stream Panel */}
        {showDevanagari && (
          <div className="output-card devanagari-card">
            <div className="card-header">
              <div className="card-title-group">
                <span className="card-tag secondary">Devanagari Input</span>
                <span className="card-subtag">Works offline too</span>
              </div>
              <div className="stats-group">
                <span className="stat-pill">{finalDevanagari.length} chars</span>
              </div>
            </div>

            <div className="textarea-wrapper">
              <label htmlFor="devanagari-output-textarea" className="sr-only">
                Devanagari source text
              </label>
              <textarea
                id="devanagari-output-textarea"
                ref={devanagariTextareaRef}
                lang="hi"
                className="output-textarea devanagari-text"
                value={finalDevanagari}
                onChange={(e) => onDevanagariChange(e.target.value)}
                placeholder="यहाँ हिंदी शब्द दिखेंगे या आप सीधे टाइप/पेस्ट करके रोमन हिंग्लिश में बदल सकते हैं!"
                rows={6}
              />
              {interimDevanagari && (
                <div className="interim-live-badge dev" aria-live="polite">
                  <span className="live-dot dev" />
                  <span className="live-text dev">{interimDevanagari} ...</span>
                </div>
              )}
            </div>

            <div className="card-actions">
              <div className="card-footer-info">
                <span>hi-IN Speech Stream · Type or paste offline on any browser</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
