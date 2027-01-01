import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useHinglishSpeech } from './hooks/useHinglishSpeech';
import { useStoryRoom } from './hooks/useStoryRoom';
import { useSmartVoiceCapture } from './hooks/useSmartVoiceCapture';
import { useGeminiLiveTranscribe } from './hooks/useGeminiLiveTranscribe';
import { Header } from './components/Header';
import { MicHero } from './components/MicHero';
import { OutputGrid } from './components/OutputGrid';
import { CompactMode } from './components/CompactMode';
import { StoryMode } from './components/StoryMode';
import { HistoryDrawer } from './components/HistoryDrawer';
import { CustomVocabModal } from './components/CustomVocabModal';
import { playCopySound, playClearSound } from './utils/audio';
import { copyToClipboard } from './utils/clipboard';
import { devanagariToHinglish, isVoiceBackspaceCommand, separateHinglishWords } from './utils/transliterate';
import {
  detectEmotion,
  refineLineWithGemini,
  transcribeAudioWithGemini
} from './utils/emotionDetector';
import {
  SPEAKER_PALETTE,
  createDefaultScene,
  createDialogueLine,
  normalizeRoomCode
} from './utils/story';

function readStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved !== null ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

export function App() {
  const [customVocab, setCustomVocab] = useState(() => readStorage('bolo_custom_vocab', {}));
  const [history, setHistory] = useState(() => readStorage('bolo_history', []));
  const [autoCopy, setAutoCopy] = useState(() => readStorage('bolo_autocopy', true));
  const [soundEnabled, setSoundEnabled] = useState(() => readStorage('bolo_sound', true));
  const [theme, setTheme] = useState(() => readStorage('bolo_theme', 'paper'));
  const [appMode, setAppMode] = useState(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
      return 'story';
    }
    return readStorage('bolo_app_mode', 'story');
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', theme === 'ink' ? '#161311' : '#f3ede2');
      }
    }
    try { localStorage.setItem('bolo_theme', JSON.stringify(theme)); } catch {}
  }, [theme]);

  const [scenes, setScenes] = useState(() => {
    const saved = readStorage('bolo_story_scenes', null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return [createDefaultScene('Scene 1')];
  });

  const [activeSceneId, setActiveSceneId] = useState(() => {
    const saved = readStorage('bolo_active_scene_id', '');
    return saved;
  });

  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0];

  const [activeSpeakerId, setActiveSpeakerId] = useState(() =>
    readStorage('bolo_active_speaker_id', 'author-1')
  );
  // Default is ALWAYS automatic detection — authors don't have to pick emotions manually
  const [activeEmotion, setActiveEmotion] = useState('auto');
  const [lastDetection, setLastDetection] = useState(null);

  const [isCompact, setIsCompact] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.location.search.includes('compact=true');
    }
    return false;
  });

  const [historyOpen, setHistoryOpen] = useState(false);
  const [vocabOpen, setVocabOpen] = useState(false);
  const [teachHindi, setTeachHindi] = useState('');
  const [teachHinglish, setTeachHinglish] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [lastFinalChunk, setLastFinalChunk] = useState(null);

  const toastTimerRef = useRef(null);
  const compactSeqRef = useRef(0);
  const autoJoinDoneRef = useRef(false);
  const autoLearnTimerRef = useRef(null);

  const appModeRef = useRef(appMode);
  const isCompactRef = useRef(isCompact);
  const activeSceneRef = useRef(activeScene);
  const activeSpeakerIdRef = useRef(activeSpeakerId);
  const activeEmotionRef = useRef(activeEmotion);

  useEffect(() => { appModeRef.current = appMode; }, [appMode]);
  useEffect(() => { isCompactRef.current = isCompact; }, [isCompact]);
  useEffect(() => { activeSceneRef.current = activeScene; }, [activeScene]);
  useEffect(() => { activeSpeakerIdRef.current = activeSpeakerId; }, [activeSpeakerId]);
  useEffect(() => { activeEmotionRef.current = activeEmotion; }, [activeEmotion]);

  // Keep activeSpeakerId valid if scenes switch
  useEffect(() => {
    if (activeScene?.speakers?.length && !activeScene.speakers.some((s) => s.id === activeSpeakerId)) {
      setActiveSpeakerId(activeScene.speakers[0].id);
    }
  }, [activeScene, activeSpeakerId]);

  // Persist to localStorage
  useEffect(() => {
    try { localStorage.setItem('bolo_custom_vocab', JSON.stringify(customVocab)); } catch {}
  }, [customVocab]);
  useEffect(() => {
    try { localStorage.setItem('bolo_history', JSON.stringify(history)); } catch {}
  }, [history]);
  useEffect(() => {
    try { localStorage.setItem('bolo_autocopy', JSON.stringify(autoCopy)); } catch {}
  }, [autoCopy]);
  useEffect(() => {
    try { localStorage.setItem('bolo_sound', JSON.stringify(soundEnabled)); } catch {}
  }, [soundEnabled]);
  useEffect(() => {
    try { localStorage.setItem('bolo_app_mode', JSON.stringify(appMode)); } catch {}
  }, [appMode]);
  useEffect(() => {
    try { localStorage.setItem('bolo_story_scenes', JSON.stringify(scenes)); } catch {}
  }, [scenes]);
  useEffect(() => {
    if (activeScene?.id) {
      try { localStorage.setItem('bolo_active_scene_id', JSON.stringify(activeScene.id)); } catch {}
    }
  }, [activeScene?.id]);
  useEffect(() => {
    try { localStorage.setItem('bolo_active_speaker_id', JSON.stringify(activeSpeakerId)); } catch {}
  }, [activeSpeakerId]);

  // Mini Window styling
  useEffect(() => {
    if (isCompact) {
      document.title = 'BoloHinglish Mini Voice Bar';
      document.body.classList.add('compact-viewport');
      try {
        window.resizeTo(280, 185);
      } catch {}
    } else {
      document.title = appMode === 'story'
        ? 'BoloHinglish — Two-Author Story Studio'
        : 'BoloHinglish — Romanized Hindi Voice Typer';
      document.body.classList.remove('compact-viewport');
    }
  }, [isCompact, appMode]);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (autoLearnTimerRef.current) clearTimeout(autoLearnTimerRef.current);
    };
  }, []);

  const addHistoryItem = useCallback((text) => {
    if (!text || !text.trim()) return;
    setHistory((prev) => {
      const cleaned = text.trim();
      if (prev.length > 0 && prev[0].text === cleaned) return prev;
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: cleaned,
          timestamp: new Date().toISOString()
        },
        ...prev.slice(0, 49)
      ];
    });
  }, []);

  // Update active scene helper
  const updateActiveScene = useCallback((updater) => {
    const targetId = activeSceneRef.current?.id;
    setScenes((prev) =>
      prev.map((scene) => {
        if (scene.id !== targetId) return scene;
        const next = updater(scene);
        return { ...next, updatedAt: new Date().toISOString() };
      })
    );
  }, []);

  // Remote collaboration room (PeerJS + BroadcastChannel)
  const room = useStoryRoom({
    getSnapshot: () => activeSceneRef.current,
    onRemoteEvent: (message) => {
      const { type, data } = message;
      if (type === 'SCENE_SYNC' && data?.scene) {
        updateActiveScene((scene) => ({
          ...scene,
          title: data.scene.title || scene.title,
          speakers: Array.isArray(data.scene.speakers) && data.scene.speakers.length > 0
            ? data.scene.speakers
            : scene.speakers,
          lines: Array.isArray(data.scene.lines) ? data.scene.lines : scene.lines
        }));
        showToast('Synced live scene from co-author!');
      } else if (type === 'LINE_ADD' && data?.line) {
        updateActiveScene((scene) => {
          if (scene.lines.some((l) => l.id === data.line.id)) return scene;
          return { ...scene, lines: [...scene.lines, data.line] };
        });
      } else if (type === 'LINE_UPDATE' && data?.lineId && data?.patch) {
        updateActiveScene((scene) => ({
          ...scene,
          lines: scene.lines.map((l) => (l.id === data.lineId ? { ...l, ...data.patch } : l))
        }));
      } else if (type === 'LINE_DELETE' && data?.lineId) {
        updateActiveScene((scene) => ({
          ...scene,
          lines: scene.lines.filter((l) => l.id !== data.lineId)
        }));
      } else if (type === 'SCENE_CLEAR') {
        updateActiveScene((scene) => ({ ...scene, lines: [] }));
      } else if (type === 'SCENE_TITLE' && typeof data?.title === 'string') {
        updateActiveScene((scene) => ({ ...scene, title: data.title }));
      } else if (type === 'SPEAKERS_SYNC' && Array.isArray(data?.speakers)) {
        updateActiveScene((scene) => ({ ...scene, speakers: data.speakers }));
      }
    }
  });

  const roomRef = useRef(room);
  useEffect(() => { roomRef.current = room; }, [room]);

  // Auto-join room from ?room=CODE URL when opening invite link
  useEffect(() => {
    if (autoJoinDoneRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const code = normalizeRoomCode(params.get('room') || '');
    if (code && code.length >= 4) {
      autoJoinDoneRef.current = true;
      setAppMode('story');
      room.joinRoom(code);
      // Default joining author to Author 2 for smooth two-device enactment
      setActiveSpeakerId('author-2');
      showToast(`Joining Story Room ${code}...`);
    }
  }, [room, showToast]);

  // 'live' = continuous WebSocket streaming via gemini-transcribe-live-1 (zero pause, unlimited quota)
  // 'ai' = fallback MediaRecorder + transcribe-audio chunking
  // 'browser' = offline SpeechRecognition fallback
  const [voiceEngine, setVoiceEngine] = useState('live');
  const voiceRefsRef = useRef({});
  const liveTranscribeRef = useRef(null);
  const [enrolledVoiceCount, setEnrolledVoiceCount] = useState(0);
  const pendingClipsRef = useRef([]);
  const flushingQueueRef = useRef(false);
  const [pendingClipCount, setPendingClipCount] = useState(0);
  const voiceEngineRef = useRef(voiceEngine);
  useEffect(() => { voiceEngineRef.current = voiceEngine; }, [voiceEngine]);

  const handleResetVoices = useCallback(() => {
    if (typeof window !== 'undefined' && !window.confirm('Forget all learned voice profiles and re-learn from the next speaker?')) {
      return;
    }
    voiceRefsRef.current = {};
    liveTranscribeRef.current?.resetVoices?.();
    setEnrolledVoiceCount(0);
    showToast('Cleared learned voices — next speaker becomes Author 1.');
  }, [showToast]);

  const handleAddLine = useCallback(({ text, devanagari = '', speakerId, speakerName, emotion }) => {
    if (!text || !text.trim()) return;
    const scene = activeSceneRef.current;
    const speakers = scene?.speakers || [];
    const chosenSpeaker = speakers.find((s) => s.id === (speakerId || activeSpeakerIdRef.current)) || speakers[0];

    const requestedEmotion = emotion || activeEmotionRef.current || 'auto';
    let finalEmotion = requestedEmotion;
    let finalText = text.trim();
    let autoDetected = false;
    let emotionSource = 'manual';

    if (requestedEmotion === 'auto') {
      const detected = detectEmotion(finalText, devanagari);
      finalEmotion = detected.emotion;
      finalText = detected.polishedText || finalText;
      autoDetected = true;
      emotionSource = detected.source;
      setLastDetection({
        emotion: detected.emotion,
        confidence: detected.confidence,
        source: detected.source
      });
    }

    const line = createDialogueLine({
      speakerId: chosenSpeaker?.id || 'author-1',
      speakerName: speakerName || chosenSpeaker?.name || 'Author 1',
      emotion: finalEmotion,
      text: finalText,
      devanagari,
      autoDetected,
      emotionSource
    });

    const contextLines = (scene?.lines || [])
      .slice(-4)
      .map((l) => `${l.speakerName} (${l.emotion}): ${l.text}`);

    updateActiveScene((prev) => ({
      ...prev,
      lines: [...prev.lines, line]
    }));
    addHistoryItem(`${line.speakerName}: ${line.text}`);
    roomRef.current.broadcastEvent('LINE_ADD', { line });

    // Non-blocking AI upgrade when GEMINI_API_KEY is configured in Netlify
    if (requestedEmotion === 'auto') {
      const originalLineId = line.id;
      const originalText = line.text;
      refineLineWithGemini({
        text: originalText,
        devanagari,
        speakerName: line.speakerName,
        contextLines
      }).then((aiResult) => {
        if (!aiResult) return;
        const sourceLabel = aiResult.model?.toLowerCase().startsWith('gemma') ? 'Gemma' : 'Gemini';
        const separatedText = aiResult.text ? separateHinglishWords(aiResult.text) : originalText;
        const patch = {
          emotion: aiResult.emotion,
          text: separatedText || originalText,
          autoDetected: true,
          emotionSource: sourceLabel
        };
        const currentLines = activeSceneRef.current?.lines || [];
        const currentLine = currentLines.find((item) => item.id === originalLineId);
        // Respect any manual text/emotion edits (or scene switches) made while the AI model responded
        if (!currentLine || !currentLine.autoDetected || currentLine.text !== originalText) {
          return;
        }
        updateActiveScene((prev) => ({
          ...prev,
          lines: prev.lines.map((item) =>
            item.id === originalLineId && item.autoDetected && item.text === originalText
              ? { ...item, ...patch }
              : item
          )
        }));
        if (currentLines[currentLines.length - 1]?.id === originalLineId) {
          setLastDetection({
            emotion: aiResult.emotion,
            confidence: aiResult.confidence,
            source: sourceLabel
          });
        }
        roomRef.current.broadcastEvent('LINE_UPDATE', { lineId: originalLineId, patch });
      });
    }
  }, [updateActiveScene, addHistoryItem]);

  const handleUpdateLine = useCallback((lineId, patch) => {
    updateActiveScene((prev) => ({
      ...prev,
      lines: prev.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l))
    }));
    roomRef.current.broadcastEvent('LINE_UPDATE', { lineId, patch });
  }, [updateActiveScene]);

  const handleDeleteLine = useCallback((lineId) => {
    updateActiveScene((prev) => ({
      ...prev,
      lines: prev.lines.filter((l) => l.id !== lineId)
    }));
    roomRef.current.broadcastEvent('LINE_DELETE', { lineId });
  }, [updateActiveScene]);

  const handleUndoLastLine = useCallback(() => {
    const lines = activeSceneRef.current?.lines || [];
    if (lines.length === 0) return;
    const last = lines[lines.length - 1];
    handleDeleteLine(last.id);
    if (soundEnabled) playClearSound();
    showToast('Removed last dialogue line.');
  }, [handleDeleteLine, soundEnabled, showToast]);

  const handleClearScene = useCallback(() => {
    if (!activeSceneRef.current?.lines?.length) return;
    if (!window.confirm('Clear all dialogue lines in this scene?')) return;
    updateActiveScene((prev) => ({ ...prev, lines: [] }));
    roomRef.current.broadcastEvent('SCENE_CLEAR');
    if (soundEnabled) playClearSound();
    showToast('Cleared scene.');
  }, [updateActiveScene, soundEnabled, showToast]);

  const handleRenameScene = useCallback((title) => {
    updateActiveScene((prev) => ({ ...prev, title }));
    roomRef.current.broadcastEvent('SCENE_TITLE', { title });
  }, [updateActiveScene]);

  const handleCreateScene = useCallback(() => {
    const nextNum = scenes.length + 1;
    const newScene = createDefaultScene(`Scene ${nextNum}`);
    setScenes((prev) => [...prev, newScene]);
    setActiveSceneId(newScene.id);
    setActiveSpeakerId('author-1');
    setActiveEmotion('auto');
    setLastDetection(null);
    showToast(`Created ${newScene.title}`);
  }, [scenes.length, showToast]);

  const handleRenameSpeaker = useCallback((speakerId, newName) => {
    const scene = activeSceneRef.current;
    if (!scene) return;
    const updatedSpeakers = scene.speakers.map((s) =>
      s.id === speakerId ? { ...s, name: newName } : s
    );
    updateActiveScene((prev) => ({
      ...prev,
      speakers: updatedSpeakers,
      lines: prev.lines.map((l) => (l.speakerId === speakerId ? { ...l, speakerName: newName } : l))
    }));
    roomRef.current.broadcastEvent('SPEAKERS_SYNC', { speakers: updatedSpeakers });
    showToast(`Renamed role to "${newName}"`);
  }, [updateActiveScene, showToast]);

  const handleAddSpeaker = useCallback((name, color) => {
    const scene = activeSceneRef.current;
    if (!scene) return;
    const newSpeaker = {
      id: `role-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      color
    };
    const updatedSpeakers = [...scene.speakers, newSpeaker];
    updateActiveScene((prev) => ({ ...prev, speakers: updatedSpeakers }));
    setActiveSpeakerId(newSpeaker.id);
    roomRef.current.broadcastEvent('SPEAKERS_SYNC', { speakers: updatedSpeakers });
    showToast(`Added "${name}"`);
  }, [updateActiveScene, showToast]);

  const handleUtteranceFinalized = useCallback(({ devanagari, hinglish }) => {
    if (isCompactRef.current) {
      compactSeqRef.current += 1;
      setLastFinalChunk({ seq: compactSeqRef.current, text: hinglish });
      addHistoryItem(hinglish);
      return;
    }

    if (appModeRef.current === 'story') {
      handleAddLine({
        text: hinglish,
        devanagari,
        speakerId: activeSpeakerIdRef.current,
        emotion: activeEmotionRef.current
      });
    }
  }, [handleAddLine, addHistoryItem]);

  const handleVoiceBackspace = useCallback(() => {
    if (appModeRef.current === 'story' && !isCompactRef.current) {
      handleUndoLastLine();
      return;
    }
    showToast('Removed last word');
  }, [handleUndoLastLine, showToast]);

  const {
    isListening,
    finalHinglish,
    finalDevanagari,
    interimHinglish,
    interimDevanagari,
    alignedTokens,
    supported,
    insecureContext,
    errorStatus,
    toggleListening,
    stopListening,
    backspaceLastWord,
    clearAll,
    setFinalHinglish,
    setFinalDevanagari
  } = useHinglishSpeech({
    customVocab,
    autoCopy: !isCompact && appMode === 'typer' && autoCopy,
    soundEnabled,
    onAutoCopy: () => {
      showToast('Auto-copied Romanized Hindi to clipboard!');
    },
    onAddHistory: (text) => {
      addHistoryItem(text);
    },
    onUtteranceFinalized: handleUtteranceFinalized,
    onVoiceBackspace: handleVoiceBackspace
  });

  const smartCaptureRef = useRef(null);

  const handleTurnAudio = useCallback(async ({ audioBase64, mimeType, durationMs }, isRetry = false) => {
    const scene = activeSceneRef.current;
    if (!scene) return false;

    const speakersList = (scene.speakers || []).map((s, idx) => ({
      slot: idx + 1,
      id: s.id,
      name: s.name
    }));

    const voiceRefs = [];
    for (const s of speakersList) {
      const refClip = voiceRefsRef.current[s.id];
      if (refClip && voiceRefs.length < 3) {
        voiceRefs.push({
          slot: s.slot,
          name: s.name,
          audioBase64: refClip.audioBase64,
          mimeType: refClip.mimeType
        });
      }
    }

    const contextLines = (scene.lines || [])
      .slice(-4)
      .map((l) => `${l.speakerName} (${l.emotion}): ${l.text}`);

    const result = await transcribeAudioWithGemini({
      audioBase64,
      mimeType,
      speakers: speakersList,
      voiceRefs,
      contextLines
    });

    if (!result.available) {
      if (
        result.reason === 'missing_key' ||
        result.reason === 'endpoint_unavailable' ||
        result.reason === 'upstream_401' ||
        result.reason === 'upstream_403'
      ) {
        smartCaptureRef.current?.stop();
        setVoiceEngine('browser');
        showToast('AI voice ID unavailable — switched to browser dictation. Tap mic again.');
        return false;
      }

      if (result.retryable && !isRetry) {
        pendingClipsRef.current = [
          ...pendingClipsRef.current.slice(-9),
          {
            id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            audioBase64,
            mimeType,
            durationMs
          }
        ];
        setPendingClipCount(pendingClipsRef.current.length);
        showToast(
          result.reason === 'offline'
            ? 'Offline — audio saved locally. Will send when signal returns.'
            : 'Weak signal — audio saved to retry queue.'
        );
      } else if (!isRetry) {
        showToast('Could not transcribe that clip — please repeat.');
      }
      return false;
    }

    if (!result.turns || result.turns.length === 0) return true;

    const sourceLabel = result.model?.toLowerCase().startsWith('gemma') ? 'Gemma' : 'Gemini';
    const workingSpeakers = [...(scene.speakers || [])];
    let speakersChanged = false;
    const newLines = [];
    let lastSpeaker = null;
    let lastTurnEmotion = 'neutral';
    let lastTurnConfidence = 0.85;

    for (const turn of result.turns) {
      const cleanedText = separateHinglishWords(turn.text);
      if (
        result.turns.length === 1 &&
        (isVoiceBackspaceCommand(cleanedText) || isVoiceBackspaceCommand(turn.devanagari))
      ) {
        handleUndoLastLine();
        return true;
      }

      const targetSlot = Math.max(1, Math.min(8, Number(turn.speakerSlot) || 1));
      while (workingSpeakers.length < targetSlot) {
        const nextIdx = workingSpeakers.length;
        workingSpeakers.push({
          id: `role-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: `Author ${nextIdx + 1}`,
          color: SPEAKER_PALETTE[nextIdx % SPEAKER_PALETTE.length]
        });
        speakersChanged = true;
      }

      const speaker = workingSpeakers[targetSlot - 1];
      const requestedEmotion = activeEmotionRef.current || 'auto';
      const lineEmotion = requestedEmotion === 'auto' ? turn.emotion : requestedEmotion;

      const line = createDialogueLine({
        speakerId: speaker.id,
        speakerName: speaker.name,
        emotion: lineEmotion,
        text: cleanedText,
        devanagari: turn.devanagari || '',
        autoDetected: requestedEmotion === 'auto',
        emotionSource: requestedEmotion === 'auto' ? sourceLabel : 'manual'
      });

      newLines.push(line);
      lastSpeaker = speaker;
      lastTurnEmotion = lineEmotion;
      lastTurnConfidence = turn.confidence || 0.85;
      addHistoryItem(`${line.speakerName}: ${line.text}`);
    }

    if (newLines.length === 0) return true;

    updateActiveScene((prev) => ({
      ...prev,
      speakers: speakersChanged ? workingSpeakers : prev.speakers,
      lines: [...prev.lines, ...newLines]
    }));

    if (speakersChanged) {
      roomRef.current.broadcastEvent('SPEAKERS_SYNC', { speakers: workingSpeakers });
    }
    for (const line of newLines) {
      roomRef.current.broadcastEvent('LINE_ADD', { line });
    }

    if (lastSpeaker) {
      setActiveSpeakerId(lastSpeaker.id);
    }
    if ((activeEmotionRef.current || 'auto') === 'auto') {
      setLastDetection({
        emotion: lastTurnEmotion,
        confidence: lastTurnConfidence,
        source: sourceLabel
      });
    }

    // Automatically enroll compact single-speaker clips (<= 120KB base64) to keep uploads fast on weak data
    if (
      result.turns.length === 1 &&
      lastSpeaker &&
      !voiceRefsRef.current[lastSpeaker.id] &&
      durationMs >= 1000 &&
      durationMs <= 8000 &&
      audioBase64.length <= 120_000 &&
      Object.keys(voiceRefsRef.current).length < 3
    ) {
      voiceRefsRef.current[lastSpeaker.id] = { audioBase64, mimeType, durationMs };
      const count = Object.keys(voiceRefsRef.current).length;
      setEnrolledVoiceCount(count);
      showToast(
        count === 1
          ? `Learned ${lastSpeaker.name}'s voice — next new voice becomes Author 2.`
          : `Learned ${lastSpeaker.name}'s voice.`
      );
    }

    // Connection succeeded — flush any queued weak-internet clips behind it
    if (!isRetry && pendingClipsRef.current.length > 0) {
      setTimeout(() => flushPendingClipsRef.current?.(), 300);
    }

    return true;
  }, [addHistoryItem, handleUndoLastLine, showToast, updateActiveScene]);

  const flushPendingClipsRef = useRef(null);
  const handleRetryPending = useCallback(async () => {
    if (flushingQueueRef.current || pendingClipsRef.current.length === 0) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      showToast('Still offline — reconnect to send queued audio.');
      return;
    }
    flushingQueueRef.current = true;
    const queued = [...pendingClipsRef.current];
    const remaining = [];
    let flushedCount = 0;

    for (let i = 0; i < queued.length; i++) {
      const clip = queued[i];
      const ok = await handleTurnAudio(clip, true);
      if (ok) {
        flushedCount++;
      } else {
        remaining.push(clip, ...queued.slice(i + 1));
        break;
      }
    }

    pendingClipsRef.current = remaining;
    setPendingClipCount(remaining.length);
    flushingQueueRef.current = false;

    if (flushedCount > 0) {
      showToast(`Recovered ${flushedCount} queued ${flushedCount === 1 ? 'line' : 'lines'}!`);
    } else if (remaining.length > 0) {
      showToast('Signal still weak — queued audio kept safe.');
    }
  }, [handleTurnAudio, showToast]);
  flushPendingClipsRef.current = handleRetryPending;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      if (pendingClipsRef.current.length > 0) {
        flushPendingClipsRef.current?.();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  const liveCustomVocabulary = useMemo(() => {
    const terms = new Set(['BoloHinglish', 'Hinglish']);
    for (const s of activeScene?.speakers || []) {
      if (s?.name) terms.add(s.name);
    }
    for (const val of Object.values(customVocab || {})) {
      if (val && typeof val === 'string') terms.add(val);
    }
    return Array.from(terms).slice(0, 120);
  }, [activeScene?.speakers, customVocab]);

  const handleLiveFinalTurn = useCallback(({ rawText, fingerprint, prosody }) => {
    if (!rawText || !rawText.trim()) return;
    const scene = activeSceneRef.current;
    if (!scene) return;

    const hasDevanagari = /[\u0900-\u097F]/.test(rawText);
    const romanized = devanagariToHinglish(rawText, customVocab).trim();
    if (!romanized) return;

    if (isVoiceBackspaceCommand(romanized) || isVoiceBackspaceCommand(rawText)) {
      handleUndoLastLine();
      return;
    }

    const workingSpeakers = [...(scene.speakers || [])];
    const match = liveTranscribeRef.current?.matchOrEnrollSpeaker(fingerprint, workingSpeakers) || {
      slotIndex: 0,
      enrolled: false,
      isNew: false
    };

    let speakersChanged = false;
    while (workingSpeakers.length <= match.slotIndex && workingSpeakers.length < 8) {
      const nextIdx = workingSpeakers.length;
      const newSpeaker = {
        id: `role-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `Author ${nextIdx + 1}`,
        color: SPEAKER_PALETTE[nextIdx % SPEAKER_PALETTE.length]
      };
      workingSpeakers.push(newSpeaker);
      speakersChanged = true;
      if (match.pendingFingerprint) {
        liveTranscribeRef.current?.registerSpeakerProfile(newSpeaker.id, match.pendingFingerprint);
      }
    }

    const speaker = workingSpeakers[match.slotIndex] || workingSpeakers[0];
    const requestedEmotion = activeEmotionRef.current || 'auto';
    let lineEmotion = requestedEmotion;
    let lineText = romanized;
    let emotionSource = 'manual';

    if (requestedEmotion === 'auto') {
      const detected = detectEmotion(romanized, hasDevanagari ? rawText : '', prosody);
      lineEmotion = detected.emotion;
      lineText = detected.polishedText || romanized;
      emotionSource = detected.source;
      setLastDetection({
        emotion: detected.emotion,
        confidence: detected.confidence,
        source: detected.source
      });
    }

    const line = createDialogueLine({
      speakerId: speaker?.id || 'author-1',
      speakerName: speaker?.name || 'Author 1',
      emotion: lineEmotion,
      text: lineText,
      devanagari: hasDevanagari ? rawText : '',
      autoDetected: requestedEmotion === 'auto',
      emotionSource
    });

    const contextLines = (scene.lines || [])
      .slice(-4)
      .map((l) => `${l.speakerName} (${l.emotion}): ${l.text}`);

    updateActiveScene((prev) => ({
      ...prev,
      speakers: speakersChanged ? workingSpeakers : prev.speakers,
      lines: [...prev.lines, line]
    }));

    if (speakersChanged) {
      roomRef.current.broadcastEvent('SPEAKERS_SYNC', { speakers: workingSpeakers });
    }
    roomRef.current.broadcastEvent('LINE_ADD', { line });
    addHistoryItem(`${line.speakerName}: ${line.text}`);

    if (speaker?.id) setActiveSpeakerId(speaker.id);
    if (match.isNew) {
      const count = liveTranscribeRef.current?.enrolledVoiceCount || workingSpeakers.length;
      setEnrolledVoiceCount((prev) => Math.max(prev, count, match.slotIndex + 1));
    }

    // Non-blocking AI polish (15,400/day free text quota) — never pauses continuous voice stream!
    if (requestedEmotion === 'auto') {
      const originalLineId = line.id;
      const originalText = line.text;
      refineLineWithGemini({
        text: originalText,
        devanagari: hasDevanagari ? rawText : '',
        speakerName: line.speakerName,
        prosody,
        contextLines
      }).then((aiResult) => {
        if (!aiResult) return;
        const sourceLabel = aiResult.model?.toLowerCase().startsWith('gemma') ? 'Gemma' : 'Gemini';
        const separatedText = aiResult.text ? separateHinglishWords(aiResult.text) : originalText;
        const patch = {
          emotion: aiResult.emotion,
          text: separatedText || originalText,
          autoDetected: true,
          emotionSource: sourceLabel
        };
        const currentLines = activeSceneRef.current?.lines || [];
        const currentLine = currentLines.find((item) => item.id === originalLineId);
        if (!currentLine || !currentLine.autoDetected || currentLine.text !== originalText) return;

        updateActiveScene((prev) => ({
          ...prev,
          lines: prev.lines.map((item) =>
            item.id === originalLineId && item.autoDetected && item.text === originalText
              ? { ...item, ...patch }
              : item
          )
        }));
        if (currentLines[currentLines.length - 1]?.id === originalLineId) {
          setLastDetection({
            emotion: aiResult.emotion,
            confidence: aiResult.confidence,
            source: sourceLabel
          });
        }
        roomRef.current.broadcastEvent('LINE_UPDATE', { lineId: originalLineId, patch });
      });
    }
  }, [addHistoryItem, customVocab, handleUndoLastLine, updateActiveScene]);

  const liveTranscribe = useGeminiLiveTranscribe({
    soundEnabled,
    customVocabulary: liveCustomVocabulary,
    onFinalTurn: handleLiveFinalTurn,
    onFallbackNeeded: (reason) => {
      if (reason === 'missing_key' || reason === 'upstream_401' || reason === 'upstream_403') {
        setVoiceEngine('browser');
        showToast('Gemini key unavailable — switched to browser dictation.');
      } else {
        setVoiceEngine('ai');
        showToast('Switched to clip-based AI voice mode (live stream unavailable).');
      }
    }
  });
  liveTranscribeRef.current = liveTranscribe;

  const smartCapture = useSmartVoiceCapture({
    soundEnabled,
    onTurnAudio: handleTurnAudio,
    onFallbackNeeded: () => {
      setVoiceEngine('browser');
      showToast('Using browser speech recognition fallback.');
    }
  });
  smartCaptureRef.current = smartCapture;

  const useLiveMic = appMode === 'story' && !isCompact && voiceEngine === 'live';
  const useSmartMic = appMode === 'story' && !isCompact && voiceEngine === 'ai';
  const activeIsListening = useLiveMic
    ? liveTranscribe.isListening
    : useSmartMic
      ? smartCapture.isListening
      : isListening;
  const activeToggleListening = useLiveMic
    ? liveTranscribe.toggle
    : useSmartMic
      ? smartCapture.toggle
      : toggleListening;
  const activeSpeechSupported = useLiveMic
    ? true
    : useSmartMic
      ? (smartCapture.supported || supported)
      : supported;
  const activeErrorStatus = useLiveMic
    ? liveTranscribe.errorStatus
    : useSmartMic
      ? smartCapture.errorStatus
      : errorStatus;
  const activeLiveInterimHinglish = useMemo(() => {
    if (!useLiveMic) return interimHinglish;
    return liveTranscribe.interimText
      ? devanagariToHinglish(liveTranscribe.interimText, customVocab)
      : '';
  }, [useLiveMic, liveTranscribe.interimText, interimHinglish, customVocab]);
  const activeEnrolledCount = useLiveMic
    ? liveTranscribe.enrolledVoiceCount
    : enrolledVoiceCount;

  // Keep only ONE microphone engine active at a time so mobile browsers never lock the mic
  useEffect(() => {
    if (!useLiveMic) liveTranscribe.stop();
    if (!useSmartMic) smartCapture.stop();
    if ((useLiveMic || useSmartMic) && isListening) stopListening();
  }, [useLiveMic, useSmartMic, isListening, liveTranscribe, smartCapture, stopListening]);

  // Broadcast live interim speech / voice activity to co-author when in a Story Room
  useEffect(() => {
    if (!room.isInRoom || appMode !== 'story') return;
    const speaker = activeScene?.speakers?.find((s) => s.id === activeSpeakerId);
    const activeSpeaking = useLiveMic
      ? Boolean(activeLiveInterimHinglish || liveTranscribe.isSpeaking)
      : useSmartMic
        ? smartCapture.isSpeaking || smartCapture.isProcessing
        : Boolean(interimHinglish || isListening);
    if (activeSpeaking) {
      room.broadcastEvent('LIVE_STATUS', {
        active: true,
        speakerName: useLiveMic ? 'Live stream' : useSmartMic ? 'Voice detected' : (speaker?.name || 'Author 1'),
        text: useLiveMic
          ? (activeLiveInterimHinglish || 'Speaking…')
          : useSmartMic
            ? (smartCapture.isProcessing ? 'Transcribing…' : 'Speaking…')
            : interimHinglish
      });
    } else {
      room.broadcastEvent('LIVE_STATUS', { active: false });
    }
  }, [
    room.isInRoom,
    appMode,
    useLiveMic,
    useSmartMic,
    activeLiveInterimHinglish,
    liveTranscribe.isSpeaking,
    smartCapture.isSpeaking,
    smartCapture.isProcessing,
    isListening,
    interimHinglish,
    activeScene,
    activeSpeakerId
  ]);

  // Safe auto-learner: only learns when word count matches AND exactly one word changed
  const handleHinglishChange = useCallback((newText) => {
    setFinalHinglish(newText);

    if (autoLearnTimerRef.current) clearTimeout(autoLearnTimerRef.current);

    autoLearnTimerRef.current = setTimeout(() => {
      if (!alignedTokens || alignedTokens.length === 0) return;

      const newWords = newText.trim().split(/\s+/).filter(Boolean);
      if (newWords.length !== alignedTokens.length) return;

      const diffs = [];
      for (let i = 0; i < newWords.length; i++) {
        const expected = alignedTokens[i].hing.replace(/[.,!?;:।॥"'()[\]{}]/g, '');
        const actual = newWords[i].replace(/[.,!?;:।॥"'()[\]{}]/g, '');
        if (expected !== actual && actual.length > 0 && /^[a-zA-Z][a-zA-Z0-9'-]*$/.test(actual)) {
          diffs.push({ dev: alignedTokens[i].dev, actual });
        }
      }

      if (diffs.length === 1) {
        const { dev, actual } = diffs[0];
        if (dev && /[\u0900-\u097F]/.test(dev) && customVocab[dev] !== actual) {
          setCustomVocab((prev) => ({
            ...prev,
            [dev]: actual
          }));
          showToast(`Auto-learned: "${dev}" → "${actual}"`);
        }
      }
    }, 900);
  }, [alignedTokens, customVocab, setFinalHinglish, showToast]);

  const handleCopy = useCallback(async (text) => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      if (soundEnabled) playCopySound();
      setCopied(true);
      showToast('Copied Romanized Hindi to clipboard!');
      addHistoryItem(text);
      setTimeout(() => setCopied(false), 1600);
    } else {
      showToast('Copy blocked by browser — select text manually.');
    }
  }, [soundEnabled, showToast, addHistoryItem]);

  const handleClear = useCallback(() => {
    clearAll();
    if (soundEnabled) playClearSound();
    showToast('Cleared transcript!');
  }, [clearAll, soundEnabled, showToast]);

  const handleInsertFromHistory = useCallback((text) => {
    if (appMode === 'story') {
      handleAddLine({
        text,
        speakerId: activeSpeakerId,
        emotion: activeEmotion
      });
      showToast('Inserted line into active scene!');
    } else {
      setFinalHinglish((prev) => (prev ? `${prev} ${text}` : text));
      showToast('Inserted from history!');
    }
  }, [appMode, handleAddLine, activeSpeakerId, activeEmotion, setFinalHinglish, showToast]);

  const handleDevanagariChange = useCallback((newDevText) => {
    setFinalDevanagari(newDevText);
    const transliterated = devanagariToHinglish(newDevText, customVocab);
    setFinalHinglish(transliterated);
  }, [customVocab, setFinalDevanagari, setFinalHinglish]);

  // Global spacebar shortcut to toggle mic
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isInput = tag === 'input' || tag === 'textarea' || tag === 'select' || document.activeElement?.isContentEditable;
      if (e.code === 'Space' && !isInput && !historyOpen && !vocabOpen) {
        e.preventDefault();
        activeToggleListening();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeToggleListening, historyOpen, vocabOpen]);

  return (
    <div className={`app-container ${isCompact ? 'compact-window' : ''}`}>
      {isCompact ? (
        <CompactMode
          isListening={isListening}
          onToggleListening={toggleListening}
          lastFinalChunk={lastFinalChunk}
          finalHinglish={finalHinglish}
          interimHinglish={interimHinglish}
          onOpenSettings={() => setVocabOpen(true)}
          onExpand={() => setIsCompact(false)}
        />
      ) : (
        <div className="main-wrapper">
          <Header
            appMode={appMode}
            setAppMode={setAppMode}
            isListening={activeIsListening}
            soundEnabled={soundEnabled}
            setSoundEnabled={setSoundEnabled}
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'paper' ? 'ink' : 'paper'))}
            isCompact={isCompact}
            setIsCompact={setIsCompact}
            onOpenHistory={() => setHistoryOpen(true)}
            onOpenVocab={() => setVocabOpen(true)}
            historyCount={history.length}
          />

          {insecureContext && (
            <div className="error-banner" role="alert">
              Microphone access requires <strong>HTTPS</strong> on phones and remote devices. Open your <strong>Netlify HTTPS</strong> link (or <code>localhost</code>) to enable voice capture.
            </div>
          )}

          {!activeSpeechSupported && (
            <div className="error-banner" role="alert">
              Microphone recording isn&apos;t supported in this browser. Open in <strong>Chrome/Edge</strong>, <strong>Safari</strong>, or <strong>Firefox</strong> — or type/paste Hindi (Devanagari) below to convert offline!
            </div>
          )}

          {activeErrorStatus && activeSpeechSupported && (
            <div className="error-banner" role="alert">
              {activeErrorStatus}
            </div>
          )}

          <main className="main-content">
          {appMode === 'story' ? (
            <StoryMode
              scenes={scenes}
              activeScene={activeScene}
              onSelectScene={setActiveSceneId}
              onCreateScene={handleCreateScene}
              onRenameScene={handleRenameScene}
              onClearScene={handleClearScene}
              activeSpeakerId={activeSpeakerId}
              onSelectSpeaker={setActiveSpeakerId}
              onRenameSpeaker={handleRenameSpeaker}
              onAddSpeaker={handleAddSpeaker}
              activeEmotion={activeEmotion}
              onSelectEmotion={setActiveEmotion}
              lastDetection={lastDetection}
              onAddLine={handleAddLine}
              onUpdateLine={handleUpdateLine}
              onDeleteLine={handleDeleteLine}
              onUndoLastLine={handleUndoLastLine}
              isListening={activeIsListening}
              isSpeaking={useLiveMic ? liveTranscribe.isSpeaking : useSmartMic ? smartCapture.isSpeaking : false}
              isProcessing={useLiveMic ? liveTranscribe.isReconnecting : useSmartMic ? smartCapture.isProcessing : false}
              micLevel={useLiveMic ? liveTranscribe.micLevel : useSmartMic ? smartCapture.micLevel : 0}
              voiceEngine={useLiveMic ? 'live' : useSmartMic ? 'ai' : 'browser'}
              enrolledVoiceCount={activeEnrolledCount}
              onResetVoices={handleResetVoices}
              pendingClipCount={pendingClipCount}
              onRetryPending={handleRetryPending}
              onToggleListening={activeToggleListening}
              interimHinglish={activeLiveInterimHinglish}
              interimDevanagari={useLiveMic ? liveTranscribe.interimText : interimDevanagari}
              customVocab={customVocab}
              speechSupported={activeSpeechSupported}
              room={room}
              theme={theme}
              onToast={showToast}
            />
          ) : (
            <>
              <MicHero
                isListening={isListening}
                onToggleListening={toggleListening}
                autoCopy={autoCopy}
                setAutoCopy={setAutoCopy}
                interimHinglish={interimHinglish}
                supported={supported}
              />

              <OutputGrid
                finalHinglish={finalHinglish}
                interimHinglish={interimHinglish}
                finalDevanagari={finalDevanagari}
                interimDevanagari={interimDevanagari}
                onHinglishChange={handleHinglishChange}
                onDevanagariChange={handleDevanagariChange}
                onBackspaceWord={() => {
                  backspaceLastWord();
                  showToast('Removed last word');
                }}
                onTeachWord={(dev, hing) => {
                  setTeachHindi(dev);
                  setTeachHinglish(hing);
                  setVocabOpen(true);
                }}
                onCopy={handleCopy}
                onClear={handleClear}
                copied={copied}
              />

              <div className="tips-container">
                <div className="tip-box">
                  <div className="tip-title">30,700+ Words &amp; Loanwords</div>
                  <div>
                    Everyday English words spoken in Hindi (<em>call, meeting, office, check, link, screen, code, problem, please, thanks</em>) stay cleanly spelled in Latin script while core Hindi words like <code>ke</code>, <code>aayi</code>, and <code>ji</code> stay accurate.
                  </div>
                </div>

                <div className="tip-box">
                  <div className="tip-title">Voice &amp; Button Backspace</div>
                  <div>
                    Say <code>&quot;Backspace&quot;</code> or <code>&quot;Hatao&quot;</code> or tap <strong>Undo Word</strong> to remove the last word from both Romanized Hindi and Devanagari in real time.
                  </div>
                </div>
              </div>
            </>
          )}
          </main>
        </div>
      )}

      <HistoryDrawer
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        history={history}
        onCopyText={handleCopy}
        onAppendText={handleInsertFromHistory}
        onClearHistory={() => setHistory([])}
        onDeleteItem={(id) => setHistory((prev) => prev.filter((item) => item.id !== id))}
      />

      <CustomVocabModal
        isOpen={vocabOpen}
        onClose={() => {
          setVocabOpen(false);
          setTeachHindi('');
          setTeachHinglish('');
        }}
        customVocab={customVocab}
        onUpdateVocab={setCustomVocab}
        initialHindi={teachHindi}
        initialHinglish={teachHinglish}
      />

      {!isCompact && toastMessage && (
        <div className="toast-notification" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
