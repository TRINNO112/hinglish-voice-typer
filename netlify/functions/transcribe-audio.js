const ALLOWED_EMOTIONS = new Set([
  'neutral',
  'happy',
  'angry',
  'sad',
  'whisper',
  'excited',
  'shocked',
  'laughing',
  'sarcastic',
  'nervous',
  'tender',
  'action'
]);

// Multimodal audio-capable free-tier Gemini models (500 + 500 = 1,000 audio calls/day)
const DEFAULT_AUDIO_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite'
];

const PER_MODEL_TIMEOUT_MS = 6500;
const TOTAL_BUDGET_MS = 9200;
const MAX_CLIP_BASE64_LEN = 3_500_000;
const MAX_REF_BASE64_LEN = 180_000;
const MAX_REFS = 3;

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify(payload)
  };
}

function normalizeMimeType(raw) {
  const base = String(raw || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-m4a' || base === 'audio/aac') return 'audio/mp4';
  if (
    base === 'audio/webm' ||
    base === 'audio/mp4' ||
    base === 'audio/ogg' ||
    base === 'audio/wav' ||
    base === 'audio/mpeg' ||
    base === 'audio/mp3'
  ) {
    return base;
  }
  return 'audio/webm';
}

function buildAudioModelChain() {
  const override = (process.env.GEMINI_AUDIO_MODEL || '').trim();
  const list = override ? [override, ...DEFAULT_AUDIO_CHAIN] : DEFAULT_AUDIO_CHAIN;
  return [...new Set(list.filter(Boolean))];
}

function parseJsonObject(rawText) {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

async function tryAudioModel({ model, apiKey, parts, timeoutMs }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json'
        }
      })
    });

    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        fatalAuth: res.status === 401 || res.status === 403,
        reason: res.status === 429 ? 'rate_limited' : `upstream_${res.status}`
      };
    }

    const payload = await res.json();
    const resParts = payload?.candidates?.[0]?.content?.parts || [];
    const rawText = resParts
      .filter((p) => !p?.thought && typeof p?.text === 'string')
      .map((p) => p.text)
      .join('\n');
    const parsed = parseJsonObject(rawText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.turns)) {
      return { ok: false, status: 200, fatalAuth: false, reason: 'invalid_output' };
    }

    return { ok: true, parsed };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      status: 0,
      fatalAuth: false,
      reason: err?.name === 'AbortError' ? 'timeout' : 'network_error'
    };
  }
}

function sanitizeTurns(rawTurns) {
  const out = [];
  for (const t of rawTurns.slice(0, 12)) {
    if (!t || typeof t !== 'object') continue;
    const rawText = typeof t.text === 'string' ? t.text.trim() : '';
    if (!rawText) continue;

    const slotNum = Number.isFinite(Number(t.speakerSlot))
      ? Math.max(1, Math.min(8, Math.round(Number(t.speakerSlot))))
      : 1;
    const emotion = ALLOWED_EMOTIONS.has(t.emotion) ? t.emotion : 'neutral';
    const text = rawText.replace(/^\[|\]$/g, '').slice(0, 1200);
    const devanagari = typeof t.devanagari === 'string' ? t.devanagari.trim().slice(0, 1200) : '';
    const confidence = typeof t.confidence === 'number'
      ? Math.max(0, Math.min(1, Math.round(t.confidence * 100) / 100))
      : 0.85;

    out.push({
      speakerSlot: slotNum,
      isNewVoice: Boolean(t.isNewVoice),
      emotion,
      text,
      devanagari,
      confidence
    });
  }
  return out;
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { available: false, reason: 'method_not_allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(200, { available: false, reason: 'missing_key' });
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return jsonResponse(400, { available: false, reason: 'invalid_json' });
  }

  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  if (!audioBase64 || audioBase64.length < 100) {
    return jsonResponse(400, { available: false, reason: 'empty_audio' });
  }
  if (audioBase64.length > MAX_CLIP_BASE64_LEN) {
    return jsonResponse(413, { available: false, reason: 'audio_too_large' });
  }

  const mimeType = normalizeMimeType(body.mimeType);
  const speakers = Array.isArray(body.speakers)
    ? body.speakers.slice(0, 8).map((s, idx) => ({
        slot: Number.isFinite(Number(s?.slot)) ? Math.max(1, Math.min(8, Math.round(Number(s.slot)))) : idx + 1,
        name: typeof s?.name === 'string' ? s.name.trim().slice(0, 40) : `Author ${idx + 1}`
      }))
    : [
        { slot: 1, name: 'Author 1' },
        { slot: 2, name: 'Author 2' }
      ];

  const voiceRefs = Array.isArray(body.voiceRefs)
    ? body.voiceRefs
        .slice(0, MAX_REFS)
        .filter((ref) => ref && typeof ref.audioBase64 === 'string' && ref.audioBase64.length >= 100 && ref.audioBase64.length <= MAX_REF_BASE64_LEN)
        .map((ref) => ({
          slot: Math.max(1, Math.min(8, Math.round(Number(ref.slot) || 1))),
          name: typeof ref.name === 'string' ? ref.name.trim().slice(0, 40) : `Author ${ref.slot || 1}`,
          mimeType: normalizeMimeType(ref.mimeType),
          audioBase64: ref.audioBase64.trim()
        }))
    : [];

  const contextLines = Array.isArray(body.contextLines)
    ? body.contextLines.slice(-4).map((l) => String(l).slice(0, 240))
    : [];

  const rosterText = speakers.map((s) => `slot ${s.slot} = "${s.name}"`).join(', ');
  const enrolledSlots = new Set(voiceRefs.map((r) => r.slot));
  const nextFreeSlot = Math.min(8, Math.max(0, ...enrolledSlots) + 1);

  const buildParts = (refsToUse) => {
    const instruction = [
      'You are a real-time speech transcriber, speaker diarizer, and screenplay emotion detector for a two-author Hinglish (Romanized Hindi) story enactment studio.',
      'Listen carefully to the NEW RECORDING audio below (and compare vocal timbre, pitch, resonance, and accent against any enrolled speaker reference voice samples).',
      'Return ONLY a JSON object with this exact shape:',
      '{ "turns": [ { "speakerSlot": 1, "isNewVoice": false, "emotion": "neutral", "text": "...", "devanagari": "...", "confidence": 0.9 } ] }',
      '',
      'Strict rules:',
      '1. SILENCE / NOISE: If there is NO clear human speech (only silence, breath, mic bump, or background noise), return { "turns": [] }. Never hallucinate words.',
      '2. LANGUAGE & SCRIPT: Write "text" in natural colloquial Romanized Hindi (Latin script) matching EXACTLY what was spoken. Do NOT translate Hindi into English! Preserve English words with standard English spelling (e.g., author, script, scene, character, phone, meeting, call, bro, sorry). Put Hindi Devanagari script in "devanagari" (or "" if pure English).',
      '3. WORD SEPARATION: Always keep English words and Hindi words strictly separated with single spaces (e.g. "office mein", "call karo", "whatsapp par", "ho gaya", "kar raha", "de diya", "pata chala" — NEVER combine them like "officemein", "callkaro", "hogaya"). Add realistic screenplay punctuation (., ?, ?!, !, ...). If emotion is "action", omit brackets [].',
      `4. SPEAKER IDENTIFICATION (NO MANUAL SWITCHING): Known cast slots: ${rosterText}.`,
      refsToUse.length > 0
        ? `   Compare the speaker voice(s) in NEW RECORDING against the ${refsToUse.length} reference voice clip(s) provided below. If a voice clearly matches an enrolled speaker's voice, use that speakerSlot and set "isNewVoice": false. If a voice sounds clearly DIFFERENT from all enrolled reference clips (e.g., a second actor/brother/friend speaking), assign slot ${nextFreeSlot} (or next unused slot up to 8) and set "isNewVoice": true. If multiple people speak in the NEW RECORDING, split chronologically into separate objects in "turns".`
        : '   No reference voices are enrolled yet. Assign the first speaker voice to speakerSlot 1 (isNewVoice: true). If a clearly DIFFERENT second voice speaks later inside the SAME recording, assign speakerSlot 2 (isNewVoice: true), and so on.',
      '5. EMOTION: Allowed values are ["neutral","happy","angry","sad","whisper","excited","shocked","laughing","sarcastic","nervous","tender","action"]. Infer emotion from ACTUAL VOCAL TONE (pitch, loudness, trembling, laughter, sigh, whispering, sarcasm) + spoken words + scene context. Use "action" for third-person stage narration (e.g., "dono ek pal ke liye chup ho jaate hain").',
      contextLines.length ? `Recent scene lines:\n${contextLines.join('\n')}` : 'Recent scene lines: (start of scene)'
    ].join('\n');

    const built = [{ text: instruction }];
    for (const ref of refsToUse) {
      built.push({ text: `Reference voice sample for speakerSlot ${ref.slot} ("${ref.name}"):` });
      built.push({
        inlineData: {
          mimeType: ref.mimeType,
          data: ref.audioBase64
        }
      });
    }
    built.push({ text: 'NEW RECORDING to transcribe, identify speaker(s), and detect emotion:' });
    built.push({
      inlineData: {
        mimeType,
        data: audioBase64
      }
    });
    return built;
  };

  const models = buildAudioModelChain();
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastReason = 'fallback';
  const fullParts = buildParts(voiceRefs);
  const slimParts = voiceRefs.length > 0 ? buildParts([]) : fullParts;

  for (let i = 0; i < models.length; i++) {
    const remaining = deadline - Date.now();
    if (remaining < 1200) break;

    const model = models[i];
    let result = await tryAudioModel({
      model,
      apiKey,
      parts: fullParts,
      timeoutMs: Math.min(PER_MODEL_TIMEOUT_MS, remaining)
    });

    // If a reference clip caused a 400 codec error or timed out, retry cleanly with ONLY the new clip
    if (
      !result.ok &&
      !result.fatalAuth &&
      voiceRefs.length > 0 &&
      (result.status === 400 || result.reason === 'timeout') &&
      deadline - Date.now() >= 1500
    ) {
      result = await tryAudioModel({
        model,
        apiKey,
        parts: slimParts,
        timeoutMs: Math.min(PER_MODEL_TIMEOUT_MS, deadline - Date.now())
      });
    }

    if (result.ok) {
      const turns = sanitizeTurns(result.parsed.turns);
      return jsonResponse(200, {
        available: true,
        model,
        fallbackUsed: i > 0,
        turns
      });
    }

    lastReason = result.reason;
    if (result.fatalAuth) break;
  }

  return jsonResponse(200, {
    available: false,
    reason: lastReason
  });
}
