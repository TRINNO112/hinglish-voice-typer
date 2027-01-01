import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  Square,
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
  ArrowUp,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  FileText
} from 'lucide-react';
import {
  EMOTIONS,
  SPEAKER_PALETTE,
  buildRoomInviteUrl,
  formatScriptMarkdown,
  formatScriptText,
  getEmotionMeta,
  normalizeRoomCode,
  resolveSpeakerColor,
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
  isSpeaking = false,
  isProcessing = false,
  micLevel = 0,
  voiceEngine = 'ai',
  enrolledVoiceCount = 0,
  onResetVoices = null,
  pendingClipCount = 0,
  onRetryPending = null,
  onToggleListening,
  interimHinglish,
  interimDevanagari,
  customVocab,
  speechSupported,
  room,
  theme = 'paper',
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
  const exportMenuRef = useRef(null);
  const lineCount = activeScene?.lines?.length || 0;
  const speakers = activeScene?.speakers || [];
  const activeSpeaker = speakers.find((s) => s.id === activeSpeakerId) || speakers[0];
  const isAutoEmotion = activeEmotion === 'auto';
  const activeEmotionMeta = isAutoEmotion ? null : getEmotionMeta(activeEmotion);
  const liveInterimGuess = interimHinglish
    ? getEmotionMeta(detectEmotion(interimHinglish, interimDevanagari).emotion)
    : null;
  const lastDetectionMeta = lastDetection ? getEmotionMeta(lastDetection.emotion) : null;

  useEffect(() => {
    if (room.isInRoom) setShowRoomPanel(true);
  }, [room.isInRoom]);

  useEffect(() => {
    if (!showExportMenu) return;
    const onPointerDown = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowExportMenu(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showExportMenu]);

  useEffect(() => {
    if (feedEndRef.current) {
      const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      feedEndRef.current.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, [lineCount, interimHinglish]);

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
      onToast('Script copied to clipboard');
      setTimeout(() => setCopiedScript(false), 1800);
    }
  };

  const handleShareScript = async () => {
    const formatted = formatScriptText(activeScene, showDevanagariInScript);
    if (!formatted) return;
    const result = await shareText({
      title: activeScene?.title || 'BoloHinglish Script',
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
    onToast('Saved as .txt');
  };

  const handleDownloadMd = () => {
    const formatted = formatScriptMarkdown(activeScene);
    if (!formatted) return;
    downloadTextFile(`${slugifyFilename(activeScene.title)}.md`, formatted, 'text/markdown;charset=utf-8');
    setShowExportMenu(false);
    onToast('Saved as .md');
  };

  const handleCopyInviteLink = async () => {
    const invite = buildRoomInviteUrl(room.roomCode);
    const ok = await copyToClipboard(invite);
    if (ok) {
      setCopiedInvite(true);
      onToast('Invite link copied');
      setTimeout(() => setCopiedInvite(false), 1800);
    }
  };

  const handleShareInvite = async () => {
    const invite = buildRoomInviteUrl(room.roomCode);
    const result = await shareText({
      title: `Join BoloHinglish Room ${room.roomCode}`,
      text: `Join my Hinglish story room (${room.roomCode}): ${invite}`
    });
    if (!result.shared && result.reason !== 'cancelled') {
      await handleCopyInviteLink();
    }
  };

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    if (room.joinRoom(joinInput)) {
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
    if (!room.isInRoom) return { label: 'Room Sync', cls: 'solo' };
    if (room.status === 'connected') return { label: `Live · ${room.peerCount + 1}`, cls: 'connected' };
    if (room.status === 'waiting') return { label: `Waiting · ${room.roomCode}`, cls: 'waiting' };
    if (room.status === 'connecting') return { label: 'Connecting…', cls: 'waiting' };
    return { label: 'Local only', cls: 'error' };
  })();

  const speakerMap = new Map(speakers.map((s) => [s.id, s]));

  return (
    <section className="story-mode" aria-label="Two-author story script studio">
      {/* Open Editorial Scene Heading */}
      <div className="scene-head">
        <div className="scene-title-block">
          <div className="scene-kicker">
            <span>
              {lineCount} {lineCount === 1 ? 'line' : 'lines'}
            </span>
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
              className="text-action-btn"
              onClick={onCreateScene}
              aria-label="Start a new scene"
            >
              <Plus size={12} />
              <span>New scene</span>
            </button>
          </div>
          <label htmlFor="scene-title-input" className="sr-only">Scene title</label>
          <input
            id="scene-title-input"
            type="text"
            value={activeScene?.title || ''}
            onChange={(e) => onRenameScene(e.target.value)}
            placeholder="Untitled scene"
            className="scene-title-input"
            maxLength={60}
          />
        </div>

        <div className="scene-actions">
          <button
            type="button"
            className={`room-status-btn ${statusMeta.cls}`}
            onClick={() => setShowRoomPanel((v) => !v)}
            aria-expanded={showRoomPanel}
          >
            <span className="status-indicator" aria-hidden="true" />
            <span>{statusMeta.label}</span>
          </button>

          <button
            type="button"
            className={`btn-ink ${copiedScript ? 'copied' : ''}`}
            onClick={handleCopyScript}
            disabled={lineCount === 0}
          >
            {copiedScript ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedScript ? 'Copied' : 'Copy'}</span>
          </button>

          {canWebShare() && (
            <button
              type="button"
              className="btn-quiet"
              onClick={handleShareScript}
              disabled={lineCount === 0}
              aria-label="Share script"
            >
              <Share2 size={14} />
              <span className="hide-xs">Share</span>
            </button>
          )}

          <div className="export-dropdown-wrap" ref={exportMenuRef}>
            <button
              type="button"
              className="btn-quiet"
              onClick={() => setShowExportMenu((v) => !v)}
              disabled={lineCount === 0}
              aria-haspopup="menu"
              aria-expanded={showExportMenu}
              aria-label="Export options"
            >
              <Download size={14} />
              <span className="hide-xs">Export</span>
            </button>
            {showExportMenu && (
              <div className="export-menu" role="menu">
                <button type="button" role="menuitem" onClick={handleDownloadTxt}>
                  <FileText size={14} />
                  Download .txt
                </button>
                <button type="button" role="menuitem" onClick={handleDownloadMd}>
                  <FileText size={14} />
                  Download .md
                </button>
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={showDevanagariInScript}
                  onClick={() => {
                    setShowDevanagariInScript((v) => !v);
                    setShowExportMenu(false);
                  }}
                >
                  <Check size={14} style={{ opacity: showDevanagariInScript ? 1 : 0.2 }} aria-hidden="true" />
                  Include Devanagari
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Two-Device Room Sync Tray */}
      {showRoomPanel && (
        <div className="room-tray" aria-label="Two-device live room controls">
          <div className="room-tray-head">
            <div className="room-tray-title">
              <Users size={14} />
              <span>Write together on two devices</span>
            </div>
            <p className="room-tray-desc">
              Sharing one phone or laptop? No room needed. Apart? Host a room and send the invite link so both scripts stay synced live.
            </p>
          </div>

          {!room.isInRoom ? (
            <div className="room-setup-row">
              <button type="button" className="btn-ink" onClick={() => room.hostRoom()}>
                Host room
              </button>
              <form className="room-join-form" onSubmit={handleJoinSubmit}>
                <label htmlFor="room-code-input" className="sr-only">Room code</label>
                <input
                  id="room-code-input"
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(normalizeRoomCode(e.target.value))}
                  placeholder="Room code"
                  className="room-code-input"
                  maxLength={10}
                />
                <button type="submit" className="btn-quiet" disabled={joinInput.length < 4}>
                  Join
                </button>
              </form>
            </div>
          ) : (
            <div className="room-active-row">
              <div className="room-code-badge-box">
                <span className="room-code-label">CODE</span>
                <strong className="room-code-value">{room.roomCode}</strong>
                <span className={`room-role-tag ${room.role}`}>
                  {room.role === 'host' ? 'Host' : 'Joined'}
                </span>
              </div>
              <div className="room-active-actions">
                <button type="button" className="btn-quiet" onClick={handleCopyInviteLink}>
                  {copiedInvite ? <Check size={13} /> : <Link2 size={13} />}
                  <span>{copiedInvite ? 'Copied' : 'Copy link'}</span>
                </button>
                {canWebShare() && (
                  <button type="button" className="btn-quiet" onClick={handleShareInvite}>
                    <Share2 size={13} />
                    <span>Invite</span>
                  </button>
                )}
                <button type="button" className="btn-quiet danger" onClick={room.leaveRoom}>
                  <LogOut size={13} />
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

      {/* Compact Inline Cast & Auto-Tone Bar */}
      <div className="stage-bar">
        <div className="cast-row" aria-label="Speakers and character names">
          {speakers.map((speaker, idx) => {
            const isSelected = speaker.id === activeSpeaker?.id;
            const isEditing = editingSpeakerId === speaker.id;

            return (
              <div
                key={speaker.id}
                className={`speaker-pill ${isSelected ? 'selected' : ''}`}
                style={{ '--speaker-color': resolveSpeakerColor(speaker.color, theme) }}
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
                        if (e.key === 'Escape') setEditingSpeakerId(null);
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
                      <span className="speaker-dot" aria-hidden="true" />
                      <span className="speaker-name-text">{speaker.name}</span>
                      {idx < 9 && <span className="speaker-kbd desktop-only-hint">{idx + 1}</span>}
                    </button>
                    <button
                      type="button"
                      className="speaker-edit-btn"
                      onClick={() => handleStartRenameSpeaker(speaker)}
                      title={`Rename ${speaker.name}`}
                      aria-label={`Rename ${speaker.name}`}
                    >
                      <Pencil size={11} />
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
              <Plus size={13} />
              <span>Role</span>
            </button>
          )}
        </div>

        <div className="tone-status" aria-label="Automatic tone detection">
          <span className="tone-label">
            <span className={`tone-dot ${isAutoEmotion ? '' : 'manual'}`} aria-hidden="true" />
            {isAutoEmotion
              ? lastDetectionMeta
                ? `Auto · ${lastDetectionMeta.stageLabel || 'neutral'}`
                : 'Auto tone'
              : `Locked · ${activeEmotionMeta?.label}`}
          </span>
          {enrolledVoiceCount > 0 && onResetVoices && (
            <button
              type="button"
              className="text-action-btn"
              onClick={onResetVoices}
              title="Forget learned voice samples and re-learn from the next speaker"
            >
              Re-learn ({enrolledVoiceCount})
            </button>
          )}
          {!isAutoEmotion && (
            <button
              type="button"
              className="text-action-btn"
              onClick={() => {
                onSelectEmotion('auto');
                setShowManualEmotions(false);
              }}
            >
              Use auto
            </button>
          )}
          <button
            type="button"
            className="text-action-btn"
            onClick={() => setShowManualEmotions((v) => !v)}
            aria-expanded={showManualEmotions}
          >
            <span>{showManualEmotions ? 'Close' : 'Override'}</span>
            {showManualEmotions ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>

      {showManualEmotions && (
        <div className="override-tray" aria-label="Manual tone override">
          <button
            type="button"
            className={`emotion-chip ${isAutoEmotion ? 'active' : ''}`}
            onClick={() => {
              onSelectEmotion('auto');
              setShowManualEmotions(false);
            }}
            aria-pressed={isAutoEmotion}
          >
            Auto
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
                <span>{emo.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* THE HERO — Archival Manuscript Sheet */}
      <div className="manuscript-sheet">
        <div className="manuscript-meta-bar">
          <span className="manuscript-label">Manuscript · Romanized Hindi</span>
          <div className="manuscript-tools">
            <button
              type="button"
              className={`text-action-btn ${showDevanagariInScript ? 'active' : ''}`}
              onClick={() => setShowDevanagariInScript((v) => !v)}
            >
              {showDevanagariInScript ? 'Hide Hindi' : 'Show Hindi'}
            </button>
            {lineCount > 0 && (
              <>
                <button
                  type="button"
                  className="text-action-btn"
                  onClick={onUndoLastLine}
                  aria-label="Undo last dialogue line"
                >
                  <Undo2 size={12} />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  className="text-action-btn danger"
                  onClick={onClearScene}
                  aria-label="Clear scene lines"
                >
                  <RotateCcw size={12} />
                  <span>Clear</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="script-flow" role="log" aria-live="polite" aria-label="Story dialogue lines">
          {lineCount === 0 && !interimHinglish && !room.remoteLiveStatus ? (
            <div className="fresh-page">
              <p className="fresh-page-title">Begin enacting your scene.</p>
              <p className="fresh-page-copy">
                Tap the mic and start speaking naturally together. New voices and emotions are detected automatically — or pick a role pill below when typing.
              </p>

              <div className="sample-excerpt" aria-hidden="true">
                <div>
                  <div className="sample-line-head" style={{ color: resolveSpeakerColor(SPEAKER_PALETTE[0], theme) }}>
                    <span>Author 1</span>
                    <em>(angry)</em>
                  </div>
                  <p className="sample-line-body">Tumne mujhe pehle kyun nahi bataya?!</p>
                </div>
                <div>
                  <div className="sample-line-head" style={{ color: resolveSpeakerColor(SPEAKER_PALETTE[1], theme) }}>
                    <span>Author 2</span>
                    <em>(whispering)</em>
                  </div>
                  <p className="sample-line-body">Main dar gayi thi… mujhe laga tum bura maan jaoge.</p>
                </div>
                <p className="sample-action">[Dono ek pal ke liye chup ho jaate hain.]</p>
              </div>
            </div>
          ) : (
            (activeScene?.lines || []).map((line) => {
              const speaker = speakerMap.get(line.speakerId);
              const color = resolveSpeakerColor(speaker?.color || SPEAKER_PALETTE[0], theme);
              const displayName = speaker?.name || line.speakerName || 'Author 1';
              const emoMeta = getEmotionMeta(line.emotion);
              const isAction = line.emotion === 'action';
              const isEditing = editingLineId === line.id;

              return (
                <article
                  key={line.id}
                  className={`script-entry ${isAction ? 'is-action' : ''}`}
                  style={{ '--line-color': color }}
                >
                  <div className="script-entry-head">
                    <div className="script-entry-meta">
                      {!isAction && (
                        <button
                          type="button"
                          className="script-speaker-btn"
                          onClick={() => {
                            const currentIndex = speakers.findIndex((s) => s.id === line.speakerId);
                            const nextSpeaker = speakers[(currentIndex + 1) % speakers.length];
                            if (nextSpeaker) {
                              onUpdateLine(line.id, { speakerId: nextSpeaker.id, speakerName: nextSpeaker.name });
                            }
                          }}
                          title="Click to switch speaker"
                          aria-label={`Speaker ${displayName}, click to swap`}
                        >
                          {displayName}
                        </button>
                      )}
                      <select
                        aria-label={`Emotion for line by ${displayName}`}
                        title={line.autoDetected ? `Auto-detected (${line.emotionSource || 'auto'}) — click to adjust` : 'Click to adjust tone'}
                        className="script-emotion-inline"
                        value={line.emotion}
                        onChange={(e) => onUpdateLine(line.id, {
                          emotion: e.target.value,
                          autoDetected: false,
                          emotionSource: 'manual'
                        })}
                      >
                        {EMOTIONS.map((emo) => (
                          <option key={emo.id} value={emo.id}>
                            ({emo.stageLabel || 'neutral'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="script-entry-actions">
                      <button
                        type="button"
                        className="line-icon-btn"
                        onClick={() => startEditLine(line)}
                        aria-label={`Edit line by ${displayName}`}
                        title="Edit line"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="line-icon-btn delete"
                        onClick={() => onDeleteLine(line.id)}
                        aria-label={`Delete line by ${displayName}`}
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
                        aria-label={`Edit dialogue text by ${displayName}`}
                        autoFocus
                      />
                      <div className="line-edit-buttons">
                        <button type="submit" className="btn-ink">Save</button>
                        <button type="button" className="btn-quiet" onClick={() => setEditingLineId(null)}>Cancel</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p className={`script-dialogue ${isAction ? 'action-text' : ''}`}>
                        {isAction ? `[${line.text}]` : line.text}
                      </p>
                      {showDevanagariInScript && line.devanagari && (
                        <p className="script-devanagari" lang="hi">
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
        </div>

        {/* Live interim captions live outside role="log" so screen readers never spam partial words */}
        {interimHinglish && (
          <div
            className="script-entry live-interim"
            style={{ '--line-color': resolveSpeakerColor(activeSpeaker?.color || SPEAKER_PALETTE[0], theme) }}
            aria-live="off"
          >
            <div className="script-entry-head">
              <div className="script-entry-meta">
                <span className="script-speaker-btn">{activeSpeaker?.name || 'Author 1'}</span>
                <span className="live-cue">
                  <span className="live-dot" aria-hidden="true" />
                  {isAutoEmotion && liveInterimGuess?.stageLabel
                    ? `(${liveInterimGuess.stageLabel}…)`
                    : activeEmotionMeta?.stageLabel
                      ? `(${activeEmotionMeta.stageLabel})`
                      : '(listening…)'}
                </span>
              </div>
            </div>
            <p className="script-dialogue">{interimHinglish}…</p>
            {showDevanagariInScript && interimDevanagari && (
              <p className="script-devanagari" lang="hi">{interimDevanagari}</p>
            )}
          </div>
        )}

        {room.remoteLiveStatus?.active && (
          <div className="script-entry live-interim" aria-live="off">
            <div className="script-entry-head">
              <div className="script-entry-meta">
                <span className="script-speaker-btn remote">
                  {room.remoteLiveStatus.speakerName || 'Co-author'}
                </span>
                <span className="live-cue">
                  <span className="live-dot" aria-hidden="true" />
                  (speaking live…)
                </span>
              </div>
            </div>
            <p className="script-dialogue">{room.remoteLiveStatus.text || '…'}</p>
          </div>
        )}

        <div ref={feedEndRef} />
      </div>

      {/* Minimal Floating Studio Recorder Dock */}
      <div className="performance-dock">
        {pendingClipCount > 0 && onRetryPending && (
          <div className="dock-pending-strip" role="status" aria-live="polite">
            <span>{pendingClipCount} {pendingClipCount === 1 ? 'clip' : 'clips'} saved offline</span>
            <button type="button" className="text-action-btn" onClick={onRetryPending}>
              Retry now
            </button>
          </div>
        )}
        <div className="dock-inner">
          <button
            type="button"
            onClick={onToggleListening}
            className={`dock-mic-btn ${isListening ? 'listening' : ''} ${isSpeaking ? 'speaking' : ''} ${isProcessing ? 'processing' : ''}`}
            style={{ '--mic-level': micLevel }}
            aria-pressed={isListening}
            aria-label={isListening ? (isProcessing ? 'Stop recording (reconnecting)' : 'Stop recording') : 'Start recording'}
            title={isListening ? 'Stop (Spacebar)' : 'Speak (Spacebar)'}
            disabled={!speechSupported}
          >
            {isListening ? <Square size={16} fill="currentColor" /> : <Mic size={20} strokeWidth={1.9} />}
          </button>

          <form className="dock-composer" onSubmit={handleManualSubmit}>
            <div className="dock-input-stack">
              <div
                className="dock-context-line"
                style={{ '--speaker-color': resolveSpeakerColor(activeSpeaker?.color || SPEAKER_PALETTE[0], theme) }}
                role="status"
                aria-live="polite"
              >
                <span className="dot" aria-hidden="true" />
                <span>
                  {isProcessing
                    ? voiceEngine === 'live'
                      ? 'Reconnecting… audio saved'
                      : 'Processing voice…'
                    : isListening && isSpeaking
                      ? 'Hearing voice…'
                      : isListening
                        ? voiceEngine === 'live' || voiceEngine === 'ai'
                          ? 'Listening · auto-switching speakers'
                          : `${activeSpeaker?.name || 'Author 1'} · listening…`
                        : `Type as ${activeSpeaker?.name || 'Author 1'} · ${isAutoEmotion ? 'auto tone' : activeEmotionMeta?.label?.toLowerCase()}`}
                </span>
              </div>
              <label htmlFor="manual-line-input" className="sr-only">Type or paste dialogue in Hindi or Hinglish</label>
              <input
                id="manual-line-input"
                type="text"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Write or paste Hindi / Hinglish…"
                className="dock-text-input"
              />
            </div>
            <button
              type="submit"
              className="dock-send-btn"
              disabled={!manualText.trim()}
              aria-label="Add dialogue line"
            >
              <ArrowUp size={16} strokeWidth={2.2} />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
