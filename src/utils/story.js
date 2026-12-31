/**
 * Story Mode domain model, emotions, defaults, formatting, and room helpers.
 * Default speakers are intentionally generic ("Author 1" and "Author 2") so authors
 * can enact any story, genre, or character background.
 */

export const SPEAKER_PALETTE = [
  '#b83b2a', // Terracotta / Vermilion Ink
  '#1d5464', // Prussian Teal Ink
  '#4e6e46', // Botanical Sage / Olive Ink
  '#9a6a16', // Warm Ochre Ink
  '#7a4b5d', // Dusty Fig / Plum Ink
  '#3e5c76', // Slate Indigo Ink
  '#a25128', // Burnt Sienna Ink
  '#524d47'  // Warm Graphite Ink
];

export const EMOTIONS = [
  { id: 'neutral', label: 'Neutral', emoji: '💬', stageLabel: '' },
  { id: 'happy', label: 'Happy', emoji: '😊', stageLabel: 'happy' },
  { id: 'angry', label: 'Angry', emoji: '😠', stageLabel: 'angry' },
  { id: 'sad', label: 'Sad', emoji: '😢', stageLabel: 'sad' },
  { id: 'whisper', label: 'Whisper', emoji: '🤫', stageLabel: 'whispering' },
  { id: 'excited', label: 'Excited', emoji: '🤩', stageLabel: 'excited' },
  { id: 'shocked', label: 'Shocked', emoji: '😲', stageLabel: 'shocked' },
  { id: 'laughing', label: 'Laughing', emoji: '😂', stageLabel: 'laughing' },
  { id: 'sarcastic', label: 'Sarcastic', emoji: '😏', stageLabel: 'sarcastic' },
  { id: 'nervous', label: 'Nervous', emoji: '😰', stageLabel: 'nervous' },
  { id: 'tender', label: 'Softly', emoji: '🥹', stageLabel: 'softly' },
  { id: 'action', label: 'Action / Beat', emoji: '🎬', stageLabel: 'action' }
];

export const DEFAULT_SPEAKERS = [
  { id: 'author-1', name: 'Author 1', color: SPEAKER_PALETTE[0], slot: '1' },
  { id: 'author-2', name: 'Author 2', color: SPEAKER_PALETTE[1], slot: '2' }
];

export function getEmotionMeta(emotionId) {
  return EMOTIONS.find((e) => e.id === emotionId) || EMOTIONS[0];
}

export function getSafeInitials(name) {
  const trimmed = (name || '').trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function createDefaultScene(title = 'Scene 1') {
  return {
    id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    updatedAt: new Date().toISOString(),
    speakers: DEFAULT_SPEAKERS.map((s) => ({ ...s })),
    lines: []
  };
}

export function createDialogueLine({
  speakerId,
  speakerName,
  emotion = 'neutral',
  text,
  devanagari = '',
  authorLabel = '',
  autoDetected = false,
  emotionSource = ''
}) {
  return {
    id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    speakerId: speakerId || 'author-1',
    speakerName: (speakerName || 'Author 1').trim() || 'Author 1',
    emotion: emotion || 'neutral',
    text: (text || '').trim(),
    devanagari: (devanagari || '').trim(),
    authorLabel: authorLabel || '',
    autoDetected: Boolean(autoDetected),
    emotionSource: emotionSource || '',
    createdAt: new Date().toISOString()
  };
}

/**
 * Formats a scene into clean screenplay-style plain text.
 */
export function formatScriptText(scene, includeDevanagari = false) {
  if (!scene) return '';
  const speakerMap = new Map((scene.speakers || []).map((s) => [s.id, s]));
  const header = scene.title ? `${scene.title}\n${'='.repeat(Math.max(8, scene.title.length))}\n\n` : '';

  const body = (scene.lines || [])
    .map((line) => {
      const speaker = speakerMap.get(line.speakerId);
      const name = speaker?.name || line.speakerName || 'Author 1';
      const emo = getEmotionMeta(line.emotion);

      let formatted;
      if (line.emotion === 'action') {
        formatted = `[${line.text}]`;
      } else if (emo.stageLabel) {
        formatted = `${name} (${emo.stageLabel}): ${line.text}`;
      } else {
        formatted = `${name}: ${line.text}`;
      }

      if (includeDevanagari && line.devanagari) {
        formatted += `\n  [hi]: ${line.devanagari}`;
      }
      return formatted;
    })
    .join('\n');

  return `${header}${body}`.trim();
}

/**
 * Formats a scene into clean Markdown screenplay format.
 */
export function formatScriptMarkdown(scene) {
  if (!scene) return '';
  const speakerMap = new Map((scene.speakers || []).map((s) => [s.id, s]));
  const header = `# ${scene.title || 'Untitled Scene'}\n\n`;
  const cast = (scene.speakers || []).map((s) => s.name).join(' · ');
  const meta = cast ? `> **Characters:** ${cast}\n\n` : '';

  const body = (scene.lines || [])
    .map((line) => {
      const speaker = speakerMap.get(line.speakerId);
      const name = speaker?.name || line.speakerName || 'Author 1';
      const emo = getEmotionMeta(line.emotion);

      if (line.emotion === 'action') {
        return `*[${line.text}]*`;
      }
      if (emo.stageLabel) {
        return `**${name}** *(${emo.stageLabel})*: ${line.text}`;
      }
      return `**${name}**: ${line.text}`;
    })
    .join('\n\n');

  return `${header}${meta}${body}`.trim();
}

export function slugifyFilename(title) {
  return (title || 'hinglish-story')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'hinglish-story';
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6) {
  let code = '';
  const randomVals = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(randomVals);
    for (let i = 0; i < length; i++) {
      code += ROOM_ALPHABET[randomVals[i] % ROOM_ALPHABET.length];
    }
    return code;
  }
  for (let i = 0; i < length; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(input) {
  return (input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
}

export function buildRoomInviteUrl(code) {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.searchParams.delete('compact');
  url.searchParams.set('room', normalizeRoomCode(code));
  return url.toString();
}
