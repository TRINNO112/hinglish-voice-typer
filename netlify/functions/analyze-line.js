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

// Free-tier fallback chain (separate RPD buckets: 500 + 500 + 14,400 = 15,400/day)
const DEFAULT_FALLBACK_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemma-4-26b-a4b-it'
];

const PER_MODEL_TIMEOUT_MS = 3000;
const TOTAL_BUDGET_MS = 8200;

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

function describeProsody(prosody) {
  if (!prosody || typeof prosody !== 'object' || (prosody.sampleCount || 0) < 4) {
    return 'unavailable';
  }
  const hints = [];
  if (prosody.energyRatio >= 1.5) hints.push('loud/raised voice');
  else if (prosody.energyRatio <= 0.6) hints.push('very quiet/whispered voice');
  else hints.push('normal volume');

  if (prosody.wordsPerSec >= 3.4) hints.push('fast pace');
  else if (prosody.wordsPerSec > 0 && prosody.wordsPerSec <= 1.9) hints.push('slow pace');

  return hints.join(', ');
}

function buildModelChain() {
  const override = (process.env.GEMINI_MODEL || '').trim();
  const list = override ? [override, ...DEFAULT_FALLBACK_CHAIN] : DEFAULT_FALLBACK_CHAIN;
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

async function tryModel({ model, apiKey, prompt, timeoutMs }) {
  const isGemma = model.toLowerCase().startsWith('gemma');
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig = {
    temperature: 0.15,
    maxOutputTokens: 400,
    ...(isGemma ? {} : { responseMimeType: 'application/json' })
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig
      })
    });

    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        fatalAuth: res.status === 401 || res.status === 403,
        reason: res.status === 429 ? 'rate_limited' : `upstream_${res.status}`
      };
    }

    const payload = await res.json();
    const parts = payload?.candidates?.[0]?.content?.parts || [];
    const rawText = parts
      .filter((p) => !p?.thought && typeof p?.text === 'string')
      .map((p) => p.text)
      .join('\n');
    const parsed = parseJsonObject(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, fatalAuth: false, reason: 'invalid_output' };
    }

    return { ok: true, parsed };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      fatalAuth: false,
      reason: err?.name === 'AbortError' ? 'timeout' : 'network_error'
    };
  }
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

  const hinglish = typeof body.text === 'string' ? body.text.trim().slice(0, 1200) : '';
  const devanagari = typeof body.devanagari === 'string' ? body.devanagari.trim().slice(0, 1200) : '';
  const speakerName = typeof body.speakerName === 'string' ? body.speakerName.trim().slice(0, 40) : 'Author 1';
  const contextLines = Array.isArray(body.contextLines)
    ? body.contextLines.slice(-4).map((l) => String(l).slice(0, 240))
    : [];

  if (!hinglish && !devanagari) {
    return jsonResponse(400, { available: false, reason: 'empty_input' });
  }

  const prompt = [
    'You are a script editor for a two-author Hinglish (Romanized Hindi) story enactment tool.',
    'Return ONLY a compact JSON object with keys:',
    '  "emotion": one of ["neutral","happy","angry","sad","whisper","excited","shocked","laughing","sarcastic","nervous","tender","action"]',
    '  "text": natural colloquial Romanized Hindi (Latin script) matching EXACTLY what was spoken — do NOT translate Hindi into English. Preserve English loanwords (e.g. author, character, script, meeting, call) and proper names with natural capitalization. Add natural screenplay punctuation (., ?, ?!, !, ...). If emotion is "action", omit surrounding brackets [].',
    '  "confidence": number between 0 and 1',
    '',
    'Rules:',
    '- Prefer "action" for third-person stage narration (e.g., "dono ek pal ke liye chup ho jaate hain").',
    '- Never translate Hindi sentences into English meaning.',
    '- Always keep English words and Hindi words cleanly separated with spaces (e.g., "office mein", "call karo", "whatsapp par", "ho gaya", "kar raha" — never combine them like "officemein" or "hogaya").',
    '- Use voice delivery hints and recent scene context to catch sarcasm, whispers, anger, or tenderness.',
    '',
    `Speaker: ${speakerName}`,
    `Voice delivery cue: ${describeProsody(body.prosody)}`,
    contextLines.length ? `Recent scene lines:\n${contextLines.join('\n')}` : 'Recent scene lines: (start of scene)',
    devanagari ? `Devanagari ASR: ${devanagari}` : 'Devanagari ASR: (none)',
    `Current Romanized draft: ${hinglish}`
  ].join('\n');

  const models = buildModelChain();
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastReason = 'fallback';

  for (let i = 0; i < models.length; i++) {
    const remaining = deadline - Date.now();
    if (remaining < 800) break;

    const model = models[i];
    const result = await tryModel({
      model,
      apiKey,
      prompt,
      timeoutMs: Math.min(PER_MODEL_TIMEOUT_MS, remaining)
    });

    if (result.ok) {
      const emotion = ALLOWED_EMOTIONS.has(result.parsed.emotion) ? result.parsed.emotion : 'neutral';
      const polished = typeof result.parsed.text === 'string' && result.parsed.text.trim()
        ? result.parsed.text.trim().replace(/^\[|\]$/g, '').slice(0, 1200)
        : hinglish;
      const confidence = typeof result.parsed.confidence === 'number'
        ? Math.max(0, Math.min(1, Math.round(result.parsed.confidence * 100) / 100))
        : 0.85;

      return jsonResponse(200, {
        available: true,
        model,
        fallbackUsed: i > 0,
        emotion,
        text: polished,
        confidence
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
