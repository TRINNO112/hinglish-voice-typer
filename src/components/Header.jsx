import React from 'react';
import {
  Volume2,
  VolumeX,
  BookOpen,
  History,
  Maximize2,
  Minimize2,
  Clapperboard,
  Mic
} from 'lucide-react';

export function Header({
  appMode,
  setAppMode,
  isListening,
  soundEnabled,
  setSoundEnabled,
  isCompact,
  setIsCompact,
  onOpenHistory,
  onOpenVocab,
  historyCount
}) {
  const handleToggleCompact = async () => {
    if (!isCompact) {
      // Try modern Document Picture-in-Picture (always-on-top cross-OS floating card in Chromium)
      if (typeof window !== 'undefined' && window.documentPictureInPicture?.requestWindow) {
        try {
          const pipWindow = await window.documentPictureInPicture.requestWindow({
            width: 280,
            height: 185
          });
          const iframe = pipWindow.document.createElement('iframe');
          iframe.src = `${window.location.origin}/?compact=true`;
          iframe.allow = 'microphone; clipboard-write';
          iframe.style.cssText = 'border:0;width:100%;height:100%;display:block;background:#141416;';
          pipWindow.document.body.style.cssText = 'margin:0;overflow:hidden;background:#141416;';
          pipWindow.document.body.appendChild(iframe);
          return;
        } catch {
          // Fall back to popup or inline compact mode below
        }
      }

      const w = 280;
      const h = 185;
      const left = Math.round((window.screen.width - w) / 2);
      const top = 28;
      const popup = window.open(
        `${window.location.origin}/?compact=true`,
        'BoloHinglishMini',
        `popup=yes,width=${w},height=${h},top=${top},left=${left},toolbar=no,menubar=no,status=no,resizable=yes`
      );
      if (popup) {
        popup.focus();
        return;
      }
    }
    setIsCompact(!isCompact);
  };

  return (
    <header className="header-container">
      <div className="logo-group">
        <div className="logo-icon-box" aria-hidden="true">
          <span className="logo-text">BH</span>
        </div>
        <div>
          <div className="brand-row">
            <h1 className="brand-title">BoloHinglish</h1>
            <span className="version-pill">v2.0</span>
          </div>
          <p className="brand-subtitle">Real-time Speech → Romanized Hindi &amp; Story Script</p>
        </div>
      </div>

      <div className="header-controls">
        {/* Mode switcher: Story Mode vs Quick Typer */}
        <div className="mode-switcher" role="tablist" aria-label="Workspace mode">
          <button
            type="button"
            role="tab"
            aria-selected={appMode === 'story'}
            className={`mode-tab ${appMode === 'story' ? 'active' : ''}`}
            onClick={() => setAppMode('story')}
          >
            <Clapperboard size={14} />
            <span>Story Mode</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={appMode === 'typer'}
            className={`mode-tab ${appMode === 'typer' ? 'active' : ''}`}
            onClick={() => setAppMode('typer')}
          >
            <Mic size={14} />
            <span>Quick Typer</span>
          </button>
        </div>

        {/* Live status badge */}
        <div className={`status-pill ${isListening ? 'active' : ''}`} aria-live="polite">
          <span className={`status-dot ${isListening ? 'pulse' : ''}`} aria-hidden="true" />
          <span className="status-text">{isListening ? 'Listening...' : 'Ready'}</span>
        </div>

        <div className="header-actions">
          <button
            type="button"
            onClick={onOpenHistory}
            className="icon-btn"
            title="Utterance History"
            aria-label={`Open utterance history (${historyCount} saved)`}
          >
            <History size={16} />
            {historyCount > 0 && <span className="btn-count-badge">{historyCount}</span>}
          </button>

          <button
            type="button"
            onClick={onOpenVocab}
            className="icon-btn"
            title="Custom Names & Dictionary"
            aria-label="Open custom names and dictionary"
          >
            <BookOpen size={16} />
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`icon-btn ${soundEnabled ? 'active-icon' : ''}`}
            title={soundEnabled ? 'Acoustic Chimes Enabled' : 'Muted'}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute sound cues' : 'Enable sound cues'}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          <button
            type="button"
            onClick={handleToggleCompact}
            className="icon-btn highlight desktop-only-btn"
            title={isCompact ? 'Full App View' : 'Launch Floating Mini Bar'}
            aria-label={isCompact ? 'Switch to full app view' : 'Launch floating mini bar'}
          >
            {isCompact ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
            <span className="btn-label-text">{isCompact ? 'Full' : 'Mini Bar'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
