import React, { useState, useRef, useEffect } from 'react';
import { Copy, Check, Trash2, ChevronDown, ChevronUp, Share2, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

export function OutputGrid({
  finalHinglish,
  interimHinglish,
  finalDevanagari,
  interimDevanagari,
  onHinglishChange,
  onCopy,
  onClear,
  copied
}) {
  const [showDevanagari, setShowDevanagari] = useState(true);
  const hinglishTextareaRef = useRef(null);

  const fullDisplayHinglish = finalHinglish + (interimHinglish ? (finalHinglish ? ' ' : '') + interimHinglish : '');
  const fullDisplayDevanagari = finalDevanagari + (interimDevanagari ? (finalDevanagari ? ' ' : '') + interimDevanagari : '');

  // Auto-scroll to bottom on incoming speech
  useEffect(() => {
    if (hinglishTextareaRef.current) {
      hinglishTextareaRef.current.scrollTop = hinglishTextareaRef.current.scrollHeight;
    }
  }, [fullDisplayHinglish]);

  const wordCount = fullDisplayHinglish.trim() ? fullDisplayHinglish.trim().split(/\s+/).length : 0;
  const charCount = fullDisplayHinglish.length;

  const handleCopy = () => {
    if (!fullDisplayHinglish.trim()) return;
    onCopy(fullDisplayHinglish.trim());
    try {
      confetti({
        particleCount: 30,
        spread: 45,
        origin: { y: 0.8 },
        colors: ['#00e599', '#fdc800', '#00d8f6']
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
              placeholder="Bolo bhai... yahan Romanized Hinglish me realtime aayega! (e.g., 'Bhai kal 10 baje milte hain, kaam finish karna hai')"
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
                onClick={onClear}
                disabled={!fullDisplayHinglish && !fullDisplayDevanagari}
                className="action-btn btn-danger"
                title="Clear Output"
              >
                <Trash2 size={16} />
                <span>Clear</span>
              </button>
            </div>

            <div className="action-right">
              <button
                onClick={() => setShowDevanagari(!showDevanagari)}
                className="toggle-text-btn"
                title="Toggle Raw Devanagari View"
              >
                {showDevanagari ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                <span>{showDevanagari ? 'Hide Raw ASR' : 'Show Raw Devanagari'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Raw Devanagari Recognition Stream Panel */}
        {showDevanagari && (
          <div className="output-card devanagari-card">
            <div className="card-header">
              <div className="card-title-group">
                <span className="card-tag secondary">Raw Devanagari ASR</span>
                <span className="card-subtag">hi-IN Acoustic Stream</span>
              </div>
              <div className="stats-group">
                <span className="stat-pill">{fullDisplayDevanagari.length} chars</span>
              </div>
            </div>

            <div className="textarea-wrapper">
              <div className="raw-stream-view">
                {fullDisplayDevanagari ? (
                  <p className="devanagari-content">{fullDisplayDevanagari}</p>
                ) : (
                  <p className="empty-placeholder">स्पीच इंजन द्वारा सुने गए मूल देवनागरी शब्द यहाँ दिखेंगे...</p>
                )}
              </div>
            </div>

            <div className="card-footer-info">
              <span>Acoustics: Google Hindi Neural / Edge SAPI</span>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
