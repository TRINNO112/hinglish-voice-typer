import React, { useState, useRef, useEffect } from 'react';
import { Copy, Check, Trash2, ChevronDown, ChevronUp, Delete } from 'lucide-react';
import confetti from 'canvas-confetti';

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

  const fullDisplayHinglish = finalHinglish + (interimHinglish ? (finalHinglish ? ' ' : '') + interimHinglish : '');
  const fullDisplayDevanagari = finalDevanagari + (interimDevanagari ? (finalDevanagari ? ' ' : '') + interimDevanagari : '');

  // Auto-scroll to bottom on incoming speech
  useEffect(() => {
    if (hinglishTextareaRef.current) {
      hinglishTextareaRef.current.scrollTop = hinglishTextareaRef.current.scrollHeight;
    }
    if (devanagariTextareaRef.current) {
      devanagariTextareaRef.current.scrollTop = devanagariTextareaRef.current.scrollHeight;
    }
  }, [fullDisplayHinglish, fullDisplayDevanagari]);

  const wordCount = fullDisplayHinglish.trim() ? fullDisplayHinglish.trim().split(/\s+/).length : 0;
  const charCount = fullDisplayHinglish.length;

  const handleCopy = () => {
    if (!fullDisplayHinglish.trim()) return;
    onCopy(fullDisplayHinglish.trim());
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
              value={fullDisplayHinglish}
              onChange={(e) => onHinglishChange(e.target.value)}
              placeholder="Bolo bhai... Romanized Hinglish yahan aayega! You can speak, type, or press Backspace freely."
              rows={6}
            />
          </div>

          <div className="card-actions">
            <div className="action-left">
              <button
                onClick={handleCopy}
                disabled={!fullDisplayHinglish.trim()}
                className={`action-btn btn-primary ${copied ? 'copied' : ''}`}
                title="Copy to Clipboard"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? 'Copied!' : 'Copy Hinglish'}</span>
              </button>

              <button
                onClick={onBackspaceWord}
                disabled={!fullDisplayHinglish.trim() && !fullDisplayDevanagari.trim()}
                className="action-btn btn-secondary backspace-btn"
                title="Erase the last spoken/written word (⌫)"
              >
                <Delete size={15} />
                <span>⌫ Backspace Word</span>
              </button>

              <button
                onClick={() => {
                  const lastHing = fullDisplayHinglish.trim().split(/\s+/).pop() || '';
                  const lastDev = fullDisplayDevanagari.trim().split(/\s+/).pop() || '';
                  onTeachWord(lastDev, lastHing);
                }}
                disabled={!fullDisplayHinglish.trim() && !fullDisplayDevanagari.trim()}
                className="action-btn btn-secondary teach-btn"
                title="Teach Bolo your preferred spelling for a misrecognized word"
              >
                <span>💡 Teach Word</span>
              </button>

              <button
                onClick={onClear}
                disabled={!fullDisplayHinglish && !fullDisplayDevanagari}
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
                <span className="stat-pill">{fullDisplayDevanagari.length} chars</span>
              </div>
            </div>

            <div className="textarea-wrapper">
              <textarea
                ref={devanagariTextareaRef}
                className="output-textarea devanagari-text"
                value={fullDisplayDevanagari}
                onChange={(e) => onDevanagariChange(e.target.value)}
                placeholder="स्पीच इंजन द्वारा सुने गए मूल देवनागरी शब्द यहाँ दिखेंगे... आप यहाँ भी बैकस्पेस या एडिट कर सकते हैं!"
                rows={6}
              />
            </div>

            <div className="card-actions">
              <div className="action-left">
                <button
                  onClick={onBackspaceWord}
                  disabled={!fullDisplayDevanagari.trim()}
                  className="action-btn btn-secondary backspace-btn"
                  title="Erase last word from Devanagari stream"
                >
                  <Delete size={15} />
                  <span>⌫ Backspace</span>
                </button>
              </div>
              <div className="card-footer-info">
                <span>Google hi-IN Acoustic Engine</span>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
