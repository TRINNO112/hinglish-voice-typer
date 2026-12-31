import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Copy,
  Check,
  Download,
  Share2,
  Plus,
  Trash2,
  Pencil,
  Undo2,
  Users,
  Link2,
  LogOut,
  Send,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Radio,
  Sparkles,
  FileText
} from 'lucide-react';
import {
  EMOTIONS,
  SPEAKER_PALETTE,
  buildRoomInviteUrl,
  formatScriptMarkdown,
  formatScriptText,
  getEmotionMeta,
  getSafeInitials,
  normalizeRoomCode,
  slugifyFilename
} from '../utils/story';
import { devanagariToHinglish } from '../utils/transliterate';
import { detectEmotion } from '../utils/emotionDetector';
import { canWebShare, copyToClipboard, downloadTextFile, shareText } from '../utils/clipboard';

export function StoryMode({
  scenes,
  activeScene,
  onSelectScene,
  onCreateScene,
  onRenameScene,
  onClearScene,
  activeSpeakerId,
  onSelectSpeaker,
  onRenameSpeaker,
  onAddSpeaker,
  activeEmotion,
  onSelectEmotion,
  lastDetection,
  onAddLine,
  onUpdateLine,
  onDeleteLine,
  onUndoLastLine,
  isListening,
  onToggleListening,
  interimHinglish,
  interimDevanagari,
  customVocab,
  speechSupported,
  room,
  onToast
}) {
  const [editingSpeakerId, setEditingSpeakerId] = useState(null);
  const [speakerDraft, setSpeakerDraft] = useState('');
  const [editingLineId, setEditingLineId] = useState(null);
  const [lineDraft, setLineDraft] = useState('');
  const [manualText, setManualText] = useState('');
  const [showDevanagariInScript, setShowDevanagariInScript] = useState(false);
  const [showRoomPanel, setShowRoomPanel] = useState(() => room.isInRoom);
  const [showManualEmotions, setShowManualEmotions] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const feedEndRef = useRef(null);
  const lineCount = activeScene?.lines?.length || 0;
  const speakers = activeScene?.speakers || [];
  const activeSpeaker = speakers.find((s) => s.id === activeSpeakerId) || speakers[0];
  const isAutoEmotion = activeEmotion === 'auto';
  const activeEmotionMeta = isAutoEmotion ? null : getEmotionMeta(activeEmotion);
  const liveInterimGuess = interimHinglish
    ? getEmotionMeta(detectEmotion(interimHinglish, interimDevanagari).emotion)
    : null;
  const lastDetectionMeta = lastDetection ? getEmotionMeta(lastDetection.emotion) : null;

  // Auto-open room panel if user arrives via ?room=CODE
  useEffect(() => {
    if (room.isInRoom) setShowRoomPanel(true);
  }, [room.isInRoom]);

  // Smooth scroll when a new dialogue line arrives
  useEffect(() => {
    if (feedEndRef.current) {
      feedEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [lineCount, interimHinglish]);

  // Keyboard shortcuts: 1-9 to switch speakers (when not typing in an input)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isInput = tag === 'input' || tag === 'textarea' || tag === 'select' || document.activeElement?.isContentEditable;
      if (isInput || e.ctrlKey || e.metaKey || e.altKey) return;

      if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (speakers[idx]) {
          e.preventDefault();
          onSelectSpeaker(speakers[idx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [speakers, onSelectSpeaker]);

  const handleStartRenameSpeaker = (speaker) => {
    setEditingSpeakerId(speaker.id);
    setSpeakerDraft(speaker.name);
  };

  const handleCommitRenameSpeaker = (speakerId) => {
    const cleaned = speakerDraft.trim();
    if (cleaned) {
      onRenameSpeaker(speakerId, cleaned);
    }
    setEditingSpeakerId(null);
    setSpeakerDraft('');
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const raw = manualText.trim();
    if (!raw) return;

    const hasDevanagari = /[\u0900-\u097F]/.test(raw);
    const hinglish = hasDevanagari ? devanagariToHinglish(raw, customVocab) : raw;
    onAddLine({
      text: hinglish,
      devanagari: hasDevanagari ? raw : '',
      speakerId: activeSpeaker?.id,
      speakerName: activeSpeaker?.name,
      emotion: activeEmotion
    });
    setManualText('');
  };

  const handleCopyScript = async () => {
    const formatted = formatScriptText(activeScene, showDevanagariInScript);
    if (!formatted) return;
    const ok = await copyToClipboard(formatted);
    if (ok) {
      setCopiedScript(true);
      onToast('Script copied! Paste into WhatsApp, Docs, or Notes.');
      setTimeout(() => setCopiedScript(false), 1800);
    }
  };

  const handleShareScript = async () => {
    const formatted = formatScriptText(activeScene, showDevanagariInScript);
    if (!formatted) return;
    const result = await shareText({
      title: activeScene?.title || 'BoloHinglish Story Script',
      text: formatted
    });
    if (!result.shared && result.reason !== 'cancelled') {
      await handleCopyScript();
    }
  };

  const handleDownloadTxt = () => {
    const formatted = formatScriptText(activeScene, showDevanagariInScript);
    if (!formatted) return;
    downloadTextFile(`${slugifyFilename(activeScene.title)}.txt`, formatted);
    setShowExportMenu(false);
    onToast('Downloaded .txt script!');
  };

  const handleDownloadMd = () => {
    const formatted = formatScriptMarkdown(activeScene);
    if (!formatted) return;
    downloadTextFile(`${slugifyFilename(activeScene.title)}.md`, formatted, 'text/markdown;charset=utf-8');
    setShowExportMenu(false);
    onToast('Downloaded .md script!');
  };

  const handleCopyInviteLink = async () => {
    const invite = buildRoomInviteUrl(room.roomCode);
    const ok = await copyToClipboard(invite);
    if (ok) {
      setCopiedInvite(true);
      onToast('Room invite link copied! Send it to the other author.');
      setTimeout(() => setCopiedInvite(false), 1800);
    }
  };

  const handleShareInvite = async () => {
    const invite = buildRoomInviteUrl(room.roomCode);
    const result = await shareText({
      title: `Join BoloHinglish Story Room ${room.roomCode}`,
      text: `Join my live Hinglish story room (Code: ${room.roomCode}): ${invite}`
    });
    if (!result.shared && result.reason !== 'cancelled') {
      await handleCopyInviteLink();
    }
  };

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    const ok = room.joinRoom(joinInput);
    if (ok) {
      setJoinInput('');
    }
  };

  const startEditLine = (line) => {
    setEditingLineId(line.id);
    setLineDraft(line.text);
  };

  const commitEditLine = (lineId) => {
    const cleaned = lineDraft.trim();
    if (cleaned) {
      onUpdateLine(lineId, { text: cleaned });
    }
    setEditingLineId(null);
    setLineDraft('');
  };

  const statusMeta = (() => {
    if (!room.isInRoom) return { label: 'Same device', cls: 'solo' };
    if (room.status === 'connected') return { label: `Live · ${room.peerCount + 1} devices`, cls: 'connected' };
    if (room.status === 'waiting') return { label: `Waiting · ${room.roomCode}`, cls: 'waiting' };
    if (room.status === 'connecting') return { label: 'Connecting...', cls: 'waiting' };
    return { label: 'Local backup', cls: 'error' };
  })();

  const speakerMap = new Map(speakers.map((s) => [s.id, s]));

  return (
    <section className="story-mode" aria-label="Two-author story script studio">
      {/* Scene Top Bar */}
      <div className="story-toolbar card-surface">
        <div className="story-scene-meta">
          <div className="scene-select-row">
            <label htmlFor="scene-title-input" className="sr-only">Scene title</label>
            <input
              id="scene-title-input"
              type="text"
              value={activeScene?.title || ''}
              onChange={(e) => onRenameScene(e.target.value)}
              placeholder="Scene title..."
              className="scene-title-input"
              maxLength={60}
            />
            {scenes.length > 1 && (
              <select
                aria-label="Switch saved scene"
                className="scene-switcher"
                value={activeScene?.id}
                onChange={(e) => onSelectScene(e.target.value)}
              >
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.lines.length})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="chip-action-btn"
              onClick={onCreateScene}
              title="Start a new scene"
              aria-label="Start a new scene"
            >
              <Plus size={14} />
              <span>New Scene</span>
            </button>
          </div>
          <p className="story-scene-hint">
            {lineCount} {lineCount === 1 ? 'line' : 'lines'} · Same device or two devices via Room Code
          </p>
        </div>

        <div className="story-toolbar-actions">
          <button
            type="button"
            className={`room-toggle-pill ${statusMeta.cls}`}
            onClick={() => setShowRoomPanel((v) => !v)}
            aria-expanded={showRoomPanel}
          >
            <Radio size={14} />
            <span>{statusMeta.label}</span>
            {showRoomPanel ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          <button
            type="button"
            className="action-btn btn-primary compact-btn"
            onClick={handleCopyScript}
            disabled={lineCount === 0}
          >
            {copiedScript ? <Check size={15} /> : <Copy size={15} />}
            <span>{copiedScript ? 'Copied' : 'Copy Script'}</span>
          </button>

          {canWebShare() && (
            <button
              type="button"
              className="action-btn btn-secondary compact-btn"
              onClick={handleShareScript}
              disabled={lineCount === 0}
              aria-label="Share script"
            >
              <Share2 size={15} />
              <span className="hide-xs">Share</span>
            </button>
          )}

          <div className="export-dropdown-wrap">
            <button
              type="button"
              className="action-btn btn-secondary compact-btn"
              onClick={() => setShowExportMenu((v) => !v)}
              disabled={lineCount === 0}
              aria-expanded={showExportMenu}
              aria-label="Export options"
            >
              <Download size={15} />
              <span className="hide-xs">Export</span>
            </button>
            {showExportMenu && (
              <div className="export-menu" role="menu">
                <button type="button" role="menuitem" onClick={handleDownloadTxt}>
                  <FileText size={14} />
                  Download .txt
                </button>
                <button type="button" role="menuitem" onClick={handleDownloadMd}>
                  <Sparkles size={14} />
                  Download .md
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowDevanagariInScript((v) => !v);
                    setShowExportMenu(false);
                  }}
                >
                  <Check size={14} style={{ opacity: showDevanagariInScript ? 1 : 0.25 }} />
                  Include Hindi script
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Two-Device Live Room Sync Panel */}
      {showRoomPanel && (
        <div className="room-panel card-surface" aria-label="Two-device live room controls">
          <div className="room-panel-header">
            <div className="room-panel-title">
              <Users size={16} />
              <span>Two-Device Live Room (Netlify + Direct Sync)</span>
            </div>
            <p className="room-panel-desc">
              Enacting together on one device? You don&apos;t even need a room. On separate phones or laptops? Host a room and send the link!
            </p>
          </div>

          {!room.isInRoom ? (
            <div className="room-setup-row">
              <button
                type="button"
                className="action-btn btn-primary"
                onClick={() => room.hostRoom()}
              >
                <Radio size={15} />
                <span>Host Live Room</span>
              </button>

              <form className="room-join-form" onSubmit={handleJoinSubmit}>
                <label htmlFor="room-code-input" className="sr-only">Room code</label>
                <input
                  id="room-code-input"
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(normalizeRoomCode(e.target.value))}
                  placeholder="Enter code (e.g. K7P2M9)"
                  className="room-code-input"
                  maxLength={10}
                />
                <button type="submit" className="action-btn btn-secondary" disabled={joinInput.length < 4}>
                  Join Room
                </button>
              </form>
            </div>
          ) : (
            <div className="room-active-row">
              <div className="room-code-badge-box">
                <span className="room-code-label">ROOM CODE</span>
                <strong className="room-code-value">{room.roomCode}</strong>
                <span className={`room-role-tag ${room.role}`}>
                  {room.role === 'host' ? 'Host' : 'Joined'}
                </span>
              </div>
              <div className="room-active-actions">
                <button type="button" className="action-btn btn-secondary compact-btn" onClick={handleCopyInviteLink}>
                  {copiedInvite ? <Check size={14} /> : <Link2 size={14} />}
                  <span>{copiedInvite ? 'Link Copied' : 'Copy Invite Link'}</span>
                </button>
                {canWebShare() && (
                  <button type="button" className="action-btn btn-secondary compact-btn" onClick={handleShareInvite}>
                    <Share2 size={14} />
                    <span>Send Invite</span>
                  </button>
                )}
                <button type="button" className="action-btn btn-danger compact-btn" onClick={room.leaveRoom}>
                  <LogOut size={14} />
                  <span>Leave</span>
                </button>
              </div>
            </div>
          )}

          {room.error && (
            <p className="room-error-note" role="alert">
              {room.error}
            </p>
          )}
        </div>
      )}

      {/* Speaker / Author Selector */}
      <div className="speakers-strip card-surface" aria-label="Speakers and character names">
        <div className="strip-label-row">
          <span className="strip-label">Who is speaking?</span>
          <span className="strip-hint desktop-only-hint">Tap to switch or press 1–{Math.min(speakers.length, 9)} · Pencil renames any role</span>
        </div>

        <div className="speaker-pills-grid">
          {speakers.map((speaker, idx) => {
            const isSelected = speaker.id === activeSpeaker?.id;
            const isEditing = editingSpeakerId === speaker.id;

            return (
              <div
                key={speaker.id}
                className={`speaker-card ${isSelected ? 'selected' : ''}`}
                style={{ '--speaker-color': speaker.color }}
              >
                {isEditing ? (
                  <form
                    className="speaker-rename-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleCommitRenameSpeaker(speaker.id);
                    }}
                  >
                    <input
                      type="text"
                      value={speakerDraft}
                      onChange={(e) => setSpeakerDraft(e.target.value)}
                      onBlur={() => handleCommitRenameSpeaker(speaker.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setEditingSpeakerId(null);
                        }
                      }}
                      className="speaker-rename-input"
                      aria-label={`Rename ${speaker.name}`}
                      maxLength={30}
                      autoFocus
                    />
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      className="speaker-select-btn"
                      onClick={() => onSelectSpeaker(speaker.id)}
                      aria-pressed={isSelected}
                    >
                      <span className="speaker-avatar">{getSafeInitials(speaker.name)}</span>
                      <span className="speaker-name-text">{speaker.name}</span>
                      {idx < 9 && <kbd className="speaker-kbd desktop-only-hint">{idx + 1}</kbd>}
                    </button>
                    <button
                      type="button"
                      className="speaker-edit-btn"
                      onClick={() => handleStartRenameSpeaker(speaker)}
                      title={`Rename ${speaker.name}`}
                      aria-label={`Rename ${speaker.name}`}
                    >
                      <Pencil size={13} />
                    </button>
                  </>
                )}
              </div>
            );
          })}

          {speakers.length < 8 && (
            <button
              type="button"
              className="speaker-add-btn"
              onClick={() => {
                const nextColor = SPEAKER_PALETTE[speakers.length % SPEAKER_PALETTE.length];
                const defaultName = speakers.length === 2 ? 'Narrator' : `Author ${speakers.length + 1}`;
                onAddSpeaker(defaultName, nextColor);
              }}
              aria-label="Add another character or speaker"
            >
              <Plus size={15} />
              <span>Add Role</span>
            </button>
          )}
        </div>
      </div>

      {/* Automatic Emotion Detection Bar (No manual selection required!) */}
      <div className="emotions-strip auto-emotion-strip card-surface" aria-label="Automatic emotion detection">
        <div className="auto-emotion-row">
          <div className="auto-emotion-left">
            <span className={`auto-emotion-badge ${isAutoEmotion ? 'on' : 'manual'}`}>
              <Sparkles size={13} />
              <span>{isAutoEmotion ? 'Auto Emotion: ON' : `Locked: ${activeEmotionMeta?.emoji} ${activeEmotionMeta?.label}`}</span>
            </span>
            <span className="strip-hint">
              {isAutoEmotion
                ? lastDetectionMeta
                  ? `Last guessed: ${lastDetectionMeta.emoji} ${lastDetectionMeta.label} (${lastDetection.source})`
                  : 'Guesses mood & punctuation from your voice tone and words locally — no API key.'
                : 'Manual override active for next line.'}
            </span>
          </div>

          <div className="auto-emotion-actions">
            {!isAutoEmotion && (
              <button
                type="button"
                className="chip-action-btn primary"
                onClick={() => {
                  onSelectEmotion('auto');
                  setShowManualEmotions(false);
                }}
              >
                Back to Auto
              </button>
            )}
            <button
              type="button"
              className="chip-action-btn"
              onClick={() => setShowManualEmotions((v) => !v)}
              aria-expanded={showManualEmotions}
            >
              <span>{showManualEmotions ? 'Hide Override' : 'Override'}</span>
              {showManualEmotions ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
        </div>

        {showManualEmotions && (
          <div className="emotion-chips-row override-row">
            <button
              type="button"
              className={`emotion-chip ${isAutoEmotion ? 'active' : ''}`}
              onClick={() => {
                onSelectEmotion('auto');
                setShowManualEmotions(false);
              }}
              aria-pressed={isAutoEmotion}
            >
              <span aria-hidden="true">✨</span>
              <span>Auto-Detect</span>
            </button>
            {EMOTIONS.map((emo) => {
              const active = emo.id === activeEmotion;
              return (
                <button
                  key={emo.id}
                  type="button"
                  className={`emotion-chip ${active ? 'active' : ''}`}
                  onClick={() => onSelectEmotion(emo.id)}
                  aria-pressed={active}
                >
                  <span aria-hidden="true">{emo.emoji}</span>
                  <span>{emo.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Dialogue Script Feed */}
      <div className="script-feed-card card-surface">
        <div className="script-feed-header">
          <span className="card-tag primary">Story Script (Romanized Hindi)</span>
          <div className="script-feed-header-actions">
            <button
              type="button"
              className="toggle-text-btn"
              onClick={() => setShowDevanagariInScript((v) => !v)}
            >
              {showDevanagariInScript ? 'Hide Hindi' : 'Show Hindi'}
            </button>
            {lineCount > 0 && (
              <>
                <button
                  type="button"
                  className="toggle-text-btn"
                  onClick={onUndoLastLine}
                  aria-label="Undo last dialogue line"
                >
                  <Undo2 size={13} />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  className="toggle-text-btn danger-link"
                  onClick={onClearScene}
                  aria-label="Clear scene lines"
                >
                  <RotateCcw size={13} />
                  <span>Clear</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="script-feed-list" role="log" aria-live="polite" aria-label="Story dialogue lines">
          {lineCount === 0 && !interimHinglish && !room.remoteLiveStatus ? (
            <div className="script-empty-state">
              <p className="empty-title">Ready to enact your scene!</p>
              <p className="empty-subtitle">
                Just pick <strong>Author 1</strong> or <strong>Author 2</strong> and speak — BoloHinglish automatically guesses your emotion and punctuation from your voice tone and words.
              </p>
              <div className="empty-example">
                <div><span className="ex-speaker a1">Author 1</span> <em>(angry)</em>: Tumne mujhe pehle kyun nahi bataya?!</div>
                <div><span className="ex-speaker a2">Author 2</span> <em>(whispering)</em>: Main dar gayi thi... mujhe laga tum bura maan jaoge.</div>
                <div className="ex-action">[Dono ek second ke liye chup ho jaate hain.]</div>
              </div>
            </div>
          ) : (
            (activeScene?.lines || []).map((line) => {
              const speaker = speakerMap.get(line.speakerId);
              const color = speaker?.color || '#ec4899';
              const displayName = speaker?.name || line.speakerName || 'Author 1';
              const emoMeta = getEmotionMeta(line.emotion);
              const isAction = line.emotion === 'action';
              const isEditing = editingLineId === line.id;

              return (
                <article
                  key={line.id}
                  className={`dialogue-line-card ${isAction ? 'is-action' : ''}`}
                  style={{ '--line-color': color }}
                >
                  <div className="dialogue-line-top">
                    <div className="dialogue-meta-left">
                      {!isAction && (
                        <button
                          type="button"
                          className="dialogue-speaker-badge"
                          onClick={() => {
                            const currentIndex = speakers.findIndex((s) => s.id === line.speakerId);
                            const nextSpeaker = speakers[(currentIndex + 1) % speakers.length];
                            if (nextSpeaker) {
                              onUpdateLine(line.id, { speakerId: nextSpeaker.id, speakerName: nextSpeaker.name });
                            }
                          }}
                          title="Tap to swap speaker"
                        >
                          {displayName}
                        </button>
                      )}
                      <select
                        aria-label={`Emotion for line by ${displayName}`}
                        title={line.autoDetected ? `Auto-detected via ${line.emotionSource || 'auto'} — tap to adjust` : 'Tap to adjust emotion'}
                        className={`dialogue-emotion-select ${line.autoDetected ? 'auto-tagged' : ''}`}
                        value={line.emotion}
                        onChange={(e) => onUpdateLine(line.id, {
                          emotion: e.target.value,
                          autoDetected: false,
                          emotionSource: 'manual'
                        })}
                      >
                        {EMOTIONS.map((emo) => (
                          <option key={emo.id} value={emo.id}>
                            {emo.emoji} {emo.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="dialogue-line-actions">
                      <button
                        type="button"
                        className="line-icon-btn"
                        onClick={() => startEditLine(line)}
                        aria-label="Edit dialogue line"
                        title="Edit line"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="line-icon-btn delete"
                        onClick={() => onDeleteLine(line.id)}
                        aria-label="Delete dialogue line"
                        title="Delete line"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      className="line-edit-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitEditLine(line.id);
                      }}
                    >
                      <textarea
                        value={lineDraft}
                        onChange={(e) => setLineDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setEditingLineId(null);
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            commitEditLine(line.id);
                          }
                        }}
                        rows={2}
                        className="line-edit-textarea"
                        autoFocus
                      />
                      <div className="line-edit-buttons">
                        <button type="submit" className="chip-action-btn primary">Save</button>
                        <button type="button" className="chip-action-btn" onClick={() => setEditingLineId(null)}>Cancel</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p className={`dialogue-text ${isAction ? 'action-text' : ''}`}>
                        {isAction ? `[${line.text}]` : line.text}
                      </p>
                      {showDevanagariInScript && line.devanagari && (
                        <p className="dialogue-devanagari" lang="hi">
                          {line.devanagari}
                        </p>
                      )}
                      {!isAction && emoMeta.stageLabel && (
                        <span className="sr-only">Tone: {emoMeta.stageLabel}</span>
                      )}
                    </>
                  )}
                </article>
              );
            })
          )}

          {/* Local live interim line */}
          {interimHinglish && (
            <div
              className="dialogue-line-card live-interim"
              style={{ '--line-color': activeSpeaker?.color || '#ec4899' }}
            >
              <div className="dialogue-line-top">
                <span className="dialogue-speaker-badge">
                  {activeSpeaker?.name || 'Author 1'}
                </span>
                <span className="live-indicator-pill">
                  <span className="live-dot" />
                  {isAutoEmotion && liveInterimGuess
                    ? `✨ ${liveInterimGuess.emoji} ${liveInterimGuess.label} · guessing...`
                    : `${activeEmotionMeta?.emoji || '💬'} ${activeEmotionMeta?.label || 'Neutral'} · speaking...`}
                </span>
              </div>
              <p className="dialogue-text">{interimHinglish}...</p>
              {showDevanagariInScript && interimDevanagari && (
                <p className="dialogue-devanagari" lang="hi">{interimDevanagari}</p>
              )}
            </div>
          )}

          {/* Remote co-author live interim line */}
          {room.remoteLiveStatus?.active && (
            <div className="dialogue-line-card live-interim remote-live">
              <div className="dialogue-line-top">
                <span className="dialogue-speaker-badge remote">
                  {room.remoteLiveStatus.speakerName || 'Co-author'} (remote)
                </span>
                <span className="live-indicator-pill">
                  <span className="live-dot" />
                  enacting live...
                </span>
              </div>
              <p className="dialogue-text">
                {room.remoteLiveStatus.text || 'Listening...'}
              </p>
            </div>
          )}

          <div ref={feedEndRef} />
        </div>
      </div>

      {/* Sticky Performance Dock (Thumb-friendly on phones & fast on desktop) */}
      <div className="performance-dock">
        <div className="dock-inner">
          <button
            type="button"
            onClick={onToggleListening}
            className={`dock-mic-btn ${isListening ? 'listening' : ''}`}
            style={{ '--active-speaker-color': activeSpeaker?.color || '#ec4899' }}
            aria-pressed={isListening}
            aria-label={isListening ? 'Stop speaking' : `Speak as ${activeSpeaker?.name || 'Author 1'}`}
            disabled={!speechSupported}
          >
            {isListening ? <MicOff size={22} /> : <Mic size={22} />}
            <span>{isListening ? 'Stop' : 'Speak'}</span>
          </button>

          <form className="dock-manual-form" onSubmit={handleManualSubmit}>
            <div className="dock-context-chip" style={{ '--speaker-color': activeSpeaker?.color || '#ec4899' }}>
              <span className="dot" />
              <span>{activeSpeaker?.name || 'Author 1'}</span>
              <span aria-hidden="true">
                · {isAutoEmotion ? '✨ Auto' : `${activeEmotionMeta?.emoji} ${activeEmotionMeta?.label}`}
              </span>
            </div>
            <div className="dock-input-row">
              <label htmlFor="manual-line-input" className="sr-only">Type or paste dialogue in Hindi or Hinglish</label>
              <input
                id="manual-line-input"
                type="text"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Type Hindi or Hinglish..."
                className="dock-text-input"
              />
              <button
                type="submit"
                className="dock-send-btn"
                disabled={!manualText.trim()}
                aria-label="Add dialogue line"
              >
                <Send size={16} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
