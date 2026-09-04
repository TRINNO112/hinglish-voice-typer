import React, { useState, useRef, useEffect } from 'react';
import { Copy, Check, Trash2, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

export function OutputGrid({
  finalHinglish,
  interimHinglish,
  finalDevanagari,
  interimDevanagari,
  onHinglishChange,
  onDevanagariChange,
  onTeachWord = () => {},
  onCopy,
  onClear,
  copied
}) {
  const [showDevanagari, setShowDevanagari] = useState(true);
  const hinglishTextareaRef = useRef(null);
  const devanagariTextareaRef = useRef(null);

  // Auto-scroll to bottom on incoming speech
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
    try {
      confetti({
        particleCount: 35,
        spread: 55,
        origin: { y: 0.8 },
        colors: ['#db2777', '#2563eb', '#16a34a', '#d97706']
      });
    } catch (e) {}
  };

  return (
    <div className="output-section">
      <div className={`output-grid-layout ${showDevanagari ? 'dual' : 'single'}`}>
        
        {/* Romanized Hinglish Main Panel */}
        <div className="output-card hinglish-card">
          <div className="card-header">
            <div className="card-title-group">
              <span className="card-tag primary">Romanized Hinglish</span>
              <span className="card-subtag">Ready to Paste</span>
            </div>
            <div className="stats-group">
              <span className="stat-pill">{wordCount} words</span>
              <span className="stat-pill">{charCount} chars</span>
            </div>
          </div>

          <div className="textarea-wrapper">
            <textarea
              ref={hinglishTextareaRef}
              className="output-textarea hinglish-text"
              value={finalHinglish}
              onChange={(e) => onHinglishChange(e.target.value)}
              placeholder="Bolo bhai... your Romanized Hinglish appears here! You can type, edit, and use your keyboard Backspace freely."
              rows={6}
            />
            {interimHinglish && (
              <div className="interim-live-badge">
                <span className="live-dot" />
                <span className="live-text">{interimHinglish} ...</span>
              </div>
            )}
          </div>

          <div className="card-actions">
            <div className="action-left">
              <button
                onClick={handleCopy}
                disabled={!finalHinglish.trim()}
                className={`action-btn btn-primary ${copied ? 'copied' : ''}`}
                title="Copy to Clipboard"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? 'Copied!' : 'Copy Hinglish'}</span>
              </button>

              <button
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
                onClick={() => setShowDevanagari(!showDevanagari)}
                className="toggle-text-btn"
                title="Toggle Devanagari View"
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
                <span className="card-tag secondary">Devanagari ASR (Editable)</span>
                <span className="card-subtag">hi-IN Acoustic Stream</span>
              </div>
              <div className="stats-group">
                <span className="stat-pill">{finalDevanagari.length} chars</span>
              </div>
            </div>

            <div className="textarea-wrapper">
              <textarea
                ref={devanagariTextareaRef}
                className="output-textarea devanagari-text"
                value={finalDevanagari}
                onChange={(e) => onDevanagariChange(e.target.value)}
                placeholder="स्पीच इंजन द्वारा सुने गए मूल देवनागरी शब्द यहाँ दिखेंगे... आप यहाँ भी टाइप व बैकस्पेस कर सकते हैं!"
                rows={6}
              />
              {interimDevanagari && (
                <div className="interim-live-badge dev">
                  <span className="live-dot dev" />
                  <span className="live-text dev">{interimDevanagari} ...</span>
                </div>
              )}
            </div>

            <div className="card-actions">
              <div className="card-footer-info">
                <span>Google hi-IN Acoustic Engine • Fully Editable</span>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
