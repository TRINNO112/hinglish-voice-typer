import React, { useState } from 'react';
import { X, Plus, Trash2, Download, Upload, RotateCcw, BookCheck } from 'lucide-react';

const PRESET_PACKS = {
  tech: {
    'कोड': 'code',
    'सर्वर': 'server',
    'बग': 'bug',
    'डेटा': 'data',
    'प्रोजेक्ट': 'project',
    'डिप्लॉय': 'deploy',
    'फिक्स': 'fix',
    'ब्रांच': 'branch',
    'टेस्टिंग': 'testing'
  },
  slang: {
    'ब्रो': 'bro',
    'लौंडे': 'launde',
    'सीन': 'scene',
    'बवाल': 'bawaal',
    'जुगाड़': 'jugaad',
    'चिल': 'chill',
    'ओपी': 'OP'
  }
};

export function CustomVocabModal({
  isOpen,
  onClose,
  customVocab,
  onUpdateVocab,
  initialHindi = '',
  initialHinglish = ''
}) {
  const [hindiWord, setHindiWord] = useState('');
  const [hinglishWord, setHinglishWord] = useState('');
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      if (initialHindi) setHindiWord(initialHindi);
      if (initialHinglish) setHinglishWord(initialHinglish);
    }
  }, [isOpen, initialHindi, initialHinglish]);

  if (!isOpen) return null;

  const handleAdd = (e) => {
    e.preventDefault();
    if (!hindiWord.trim() || !hinglishWord.trim()) {
      setError('Both Hindi word and Hinglish spelling are required.');
      return;
    }
    setError('');
    const updated = {
      ...customVocab,
      [hindiWord.trim()]: hinglishWord.trim().toLowerCase()
    };
    onUpdateVocab(updated);
    setHindiWord('');
    setHinglishWord('');
  };

  const handleDelete = (word) => {
    const updated = { ...customVocab };
    delete updated[word];
    onUpdateVocab(updated);
  };

  const handleLoadPreset = (key) => {
    const preset = PRESET_PACKS[key];
    if (preset) {
      onUpdateVocab({ ...customVocab, ...preset });
    }
  };

  const handleReset = () => {
    if (window.confirm('Reset all custom vocabulary entries?')) {
      onUpdateVocab({});
    }
  };

  const entries = Object.entries(customVocab);

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="vocab-modal-content" onClick={(e) => e.stopPropagation()}>
        
        <div className="drawer-header">
          <div className="drawer-title-group">
            <h3>Custom Slang & Vocabulary</h3>
            <span className="drawer-count">{entries.length} custom rules</span>
          </div>
          <button onClick={onClose} className="drawer-close-btn">
            <X size={20} />
          </button>
        </div>

        <p className="modal-description">
          Define custom transliteration rules for names, gaming tags, or slang that you want mapped to your preferred spelling.
        </p>

        {/* Add new rule form */}
        <form onSubmit={handleAdd} className="add-vocab-form">
          <div className="vocab-input-group">
            <input
              type="text"
              value={hindiWord}
              onChange={(e) => setHindiWord(e.target.value)}
              placeholder="Hindi (e.g. अमित)"
              className="vocab-input"
            />
            <span className="vocab-arrow">$\to$</span>
            <input
              type="text"
              value={hinglishWord}
              onChange={(e) => setHinglishWord(e.target.value)}
              placeholder="Hinglish (e.g. Amit)"
              className="vocab-input"
            />
          </div>
          <button type="submit" className="action-btn btn-primary add-vocab-btn">
            <Plus size={16} />
            <span>Add Rule</span>
          </button>
        </form>
        {error && <p className="form-error-msg">{error}</p>}

        {/* Quick Presets */}
        <div className="preset-bar">
          <span className="preset-label">Quick Presets:</span>
          <button
            type="button"
            onClick={() => handleLoadPreset('tech')}
            className="preset-chip"
          >
            + Tech & Dev Terms
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset('slang')}
            className="preset-chip"
          >
            + Street Slang (Jugaad, Bawaal...)
          </button>
        </div>

        {/* List of active rules */}
        <div className="vocab-list-container">
          {entries.length === 0 ? (
            <div className="drawer-empty-state">
              <p>No custom overrides yet. Add words above or load a quick preset!</p>
            </div>
          ) : (
            <table className="vocab-table">
              <thead>
                <tr>
                  <th>Devanagari Speech Word</th>
                  <th>Your Custom Hinglish Output</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(([hindi, hinglish]) => (
                  <tr key={hindi}>
                    <td className="font-hindi">{hindi}</td>
                    <td className="font-mono text-emerald">{hinglish}</td>
                    <td>
                      <button
                        onClick={() => handleDelete(hindi)}
                        className="table-delete-btn"
                        title="Delete rule"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {entries.length > 0 && (
          <div className="modal-footer-actions">
            <button onClick={handleReset} className="reset-vocab-btn">
              <RotateCcw size={14} />
              <span>Clear All Custom Rules</span>
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
