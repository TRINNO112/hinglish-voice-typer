import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Trash2, Download, Upload, RotateCcw } from 'lucide-react';
import { downloadTextFile } from '../utils/clipboard';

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
  story: {
    'खामोशी': 'khamoshi',
    'सन्नाटा': 'sannata',
    'फुसफुसाकर': 'phusphusakar',
    'मुस्कुराकर': 'muskurakar',
    'चीखकर': 'cheekhkar',
    'कांपते': 'kaanpte'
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
  const [notice, setNotice] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setNotice('');
      if (initialHindi) setHindiWord(initialHindi);
      if (initialHinglish) setHinglishWord(initialHinglish);
    }
  }, [isOpen, initialHindi, initialHinglish]);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAdd = (e) => {
    e.preventDefault();
    if (!hindiWord.trim() || !hinglishWord.trim()) {
      setError('Both Devanagari word and Romanized spelling are required.');
      return;
    }
    setError('');
    // Preserve exact user casing so character names (Elena, Marcus, Amit, OP) stay accurate!
    const updated = {
      ...customVocab,
      [hindiWord.trim().normalize('NFC')]: hinglishWord.trim()
    };
    onUpdateVocab(updated);
    setHindiWord('');
    setHinglishWord('');
    setNotice('Rule saved!');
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
      setNotice(`Loaded "${key}" pack!`);
    }
  };

  const handleExportJson = () => {
    downloadTextFile(
      'bolohinglish-vocab.json',
      JSON.stringify(customVocab, null, 2),
      'application/json;charset=utf-8'
    );
    setNotice('Exported dictionary JSON!');
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Invalid format');
        }
        const cleaned = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof k === 'string' && typeof v === 'string' && k.trim() && v.trim()) {
            cleaned[k.trim().normalize('NFC')] = v.trim();
          }
        }
        onUpdateVocab({ ...customVocab, ...cleaned });
        setError('');
        setNotice(`Imported ${Object.keys(cleaned).length} rules!`);
      } catch {
        setError('Could not read JSON file. Expected {"देवनागरी": "Romanized"} format.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const handleReset = () => {
    if (window.confirm('Reset all custom vocabulary entries?')) {
      onUpdateVocab({});
      setNotice('Cleared all custom rules.');
    }
  };

  const entries = Object.entries(customVocab);

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div
        className="vocab-modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vocab-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div className="drawer-title-group">
            <h3 id="vocab-modal-title">Custom Names &amp; Dictionary</h3>
            <span className="drawer-count">{entries.length} rules</span>
          </div>
          <button type="button" onClick={onClose} className="drawer-close-btn" aria-label="Close dictionary modal" autoFocus>
            <X size={20} />
          </button>
        </div>

        <p className="modal-description">
          Add exact spellings for character names, places, or slang (e.g., <strong>एलेना → Elena</strong>, <strong>अमित → Amit</strong>). Capital letters are preserved.
        </p>

        <form onSubmit={handleAdd} className="add-vocab-form">
          <div className="vocab-input-group">
            <label htmlFor="vocab-hindi-input" className="sr-only">Hindi word in Devanagari</label>
            <input
              id="vocab-hindi-input"
              type="text"
              lang="hi"
              value={hindiWord}
              onChange={(e) => setHindiWord(e.target.value)}
              placeholder="Hindi (e.g. एलेना)"
              className="vocab-input"
            />
            <span className="vocab-arrow" aria-hidden="true">→</span>
            <label htmlFor="vocab-hinglish-input" className="sr-only">Preferred Romanized spelling</label>
            <input
              id="vocab-hinglish-input"
              type="text"
              value={hinglishWord}
              onChange={(e) => setHinglishWord(e.target.value)}
              placeholder="Spelling (e.g. Elena)"
              className="vocab-input"
            />
          </div>
          <button type="submit" className="action-btn btn-primary add-vocab-btn">
            <Plus size={16} />
            <span>Add Rule</span>
          </button>
        </form>
        {error && <p className="form-error-msg" role="alert">{error}</p>}
        {notice && !error && <p className="form-notice-msg" aria-live="polite">{notice}</p>}

        <div className="preset-bar">
          <span className="preset-label">Quick Presets:</span>
          <button type="button" onClick={() => handleLoadPreset('story')} className="preset-chip">
            + Story &amp; Emotions
          </button>
          <button type="button" onClick={() => handleLoadPreset('tech')} className="preset-chip">
            + Tech Terms
          </button>
          <button type="button" onClick={() => handleLoadPreset('slang')} className="preset-chip">
            + Street Slang
          </button>
        </div>

        <div className="vocab-io-row">
          <button
            type="button"
            className="chip-action-btn"
            onClick={handleExportJson}
            disabled={entries.length === 0}
          >
            <Download size={13} />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            className="chip-action-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={13} />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="sr-only"
            aria-label="Import custom vocabulary JSON"
          />
        </div>

        <div className="vocab-list-container">
          {entries.length === 0 ? (
            <div className="drawer-empty-state">
              <p>No custom overrides yet. Add character names above or import a shared JSON file!</p>
            </div>
          ) : (
            <table className="vocab-table">
              <thead>
                <tr>
                  <th scope="col">Devanagari Word</th>
                  <th scope="col">Your Spelling</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(([hindi, hinglish]) => (
                  <tr key={hindi}>
                    <td className="font-hindi" lang="hi">{hindi}</td>
                    <td className="font-mono text-emerald">{hinglish}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleDelete(hindi)}
                        className="table-delete-btn"
                        title={`Delete rule for ${hindi}`}
                        aria-label={`Delete rule for ${hindi}`}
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
            <button type="button" onClick={handleReset} className="reset-vocab-btn">
              <RotateCcw size={14} />
              <span>Clear All Custom Rules</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
