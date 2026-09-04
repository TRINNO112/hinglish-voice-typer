import React, { useState } from 'react';
import { X, Copy, Check, Trash2, ArrowUpRight, Search } from 'lucide-react';

export function HistoryDrawer({
  isOpen,
  onClose,
  history,
  onCopyText,
  onAppendText,
  onClearHistory,
  onDeleteItem
}) {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  if (!isOpen) return null;

  const filtered = history.filter(item =>
    item.text.toLowerCase().includes(search.toLowerCase())
  );

  const handleCopy = (id, text) => {
    onCopyText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const formatTime = (isoString) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  };

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer-content" onClick={(e) => e.stopPropagation()}>
        
        <div className="drawer-header">
          <div className="drawer-title-group">
            <h3>Utterance History</h3>
            <span className="drawer-count">{history.length} saved</span>
          </div>
          <button onClick={onClose} className="drawer-close-btn">
            <X size={20} />
          </button>
        </div>

        <div className="drawer-search-row">
          <div className="search-input-box">
            <Search size={15} className="text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search previous utterances..."
              className="drawer-search-input"
            />
          </div>
          {history.length > 0 && (
            <button
              onClick={onClearHistory}
              className="btn-clear-history"
              title="Clear all history"
            >
              <Trash2 size={14} />
              <span>Clear All</span>
            </button>
          )}
        </div>

        <div className="drawer-list">
          {filtered.length === 0 ? (
            <div className="drawer-empty-state">
              <p>{history.length === 0 ? 'No utterances logged yet. Speak to populate!' : 'No matching results.'}</p>
            </div>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className="history-item-card">
                <div className="history-item-header">
                  <span className="history-time">{formatTime(item.timestamp)}</span>
                  <span className="history-words">{item.text.split(/\s+/).length} words</span>
                </div>

                <p className="history-item-text">{item.text}</p>

                <div className="history-item-actions">
                  <button
                    onClick={() => handleCopy(item.id, item.text)}
                    className={`history-btn ${copiedId === item.id ? 'copied' : ''}`}
                    title="Copy to clipboard"
                  >
                    {copiedId === item.id ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    onClick={() => {
                      onAppendText(item.text);
                      onClose();
                    }}
                    className="history-btn"
                    title="Append into active speech editor"
                  >
                    <ArrowUpRight size={14} />
                    <span>Insert</span>
                  </button>

                  <button
                    onClick={() => onDeleteItem(item.id)}
                    className="history-btn delete"
                    title="Delete item"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

      </div>
    </div>
  );
}
