import React from 'react';
import {
  Volume2,
  VolumeX,
  BookOpen,
  History,
  Maximize2,
  Minimize2,
  Sun,
  Moon
} from 'lucide-react';

export function Header({
  appMode,
  setAppMode,
  isListening,
  soundEnabled,
  setSoundEnabled,
  theme = 'paper',
  onToggleTheme,
  isCompact,
  setIsCompact,
  onOpenHistory,
  onOpenVocab,
  historyCount
}) {
  const handleToggleCompact = async () => {
    if (!isCompact) {
      if (typeof window !== 'undefined' && window.documentPictureInPicture?.requestWindow) {
        try {
          const pipWindow = await window.documentPictureInPicture.requestWindow({
            width: 280,
            height: 185
          });
          const iframe = pipWindow.document.createElement('iframe');
          iframe.src = `${window.location.origin}/?compact=true`;
          iframe.allow = 'microphone; clipboard-write';
          iframe.style.cssText = 'border:0;width:100%;height:100%;display:block;background:#171412;';
          pipWindow.document.body.style.cssText = 'margin:0;overflow:hidden;background:#171412;';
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
        <div className="brand-mark">
          <h1 className="brand-title">BoloHinglish</h1>
          <span
            className={`brand-dot ${isListening ? 'listening' : ''}`}
            aria-hidden="true"
            title={isListening ? 'Recording live' : undefined}
          />
        </div>
        <span className="brand-subtitle">Hinglish Story Studio</span>
      </div>

      <div className="header-controls">
        <nav className="mode-switcher" role="tablist" aria-label="Workspace mode">
          <button
            type="button"
            role="tab"
            aria-selected={appMode === 'story'}
            className={`mode-tab ${appMode === 'story' ? 'active' : ''}`}
            onClick={() => setAppMode('story')}
          >
            Script
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={appMode === 'typer'}
            className={`mode-tab ${appMode === 'typer' ? 'active' : ''}`}
            onClick={() => setAppMode('typer')}
          >
            Dictate
          </button>
        </nav>

        <span className="header-divider" aria-hidden="true" />

        <div className="header-actions">
          <button
            type="button"
            onClick={onOpenHistory}
            className="icon-btn"
            title="Saved history"
            aria-label={`Open utterance history (${historyCount} saved)`}
          >
            <History size={16} strokeWidth={1.75} />
            {historyCount > 0 && <span className="btn-count-badge">{historyCount}</span>}
          </button>

          <button
            type="button"
            onClick={onOpenVocab}
            className="icon-btn"
            title="Names & dictionary"
            aria-label="Open custom names and dictionary"
          >
            <BookOpen size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`icon-btn ${soundEnabled ? 'active-icon' : ''}`}
            title={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute sound cues' : 'Enable sound cues'}
          >
            {soundEnabled ? <Volume2 size={16} strokeWidth={1.75} /> : <VolumeX size={16} strokeWidth={1.75} />}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="icon-btn"
            title={theme === 'paper' ? 'Switch to Ink (dark) theme' : 'Switch to Paper (light) theme'}
            aria-label={theme === 'paper' ? 'Switch to dark ink theme' : 'Switch to light paper theme'}
          >
            {theme === 'paper' ? <Moon size={16} strokeWidth={1.75} /> : <Sun size={16} strokeWidth={1.75} />}
          </button>

          <button
            type="button"
            onClick={handleToggleCompact}
            className="icon-btn mini-trigger desktop-only-btn"
            title={isCompact ? 'Full app view' : 'Floating mini bar'}
            aria-label={isCompact ? 'Switch to full app view' : 'Launch floating mini bar'}
          >
            {isCompact ? <Maximize2 size={14} strokeWidth={1.75} /> : <Minimize2 size={14} strokeWidth={1.75} />}
            <span>{isCompact ? 'Full' : 'Mini'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
