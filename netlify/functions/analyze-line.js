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

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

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

  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = [
    'You are a script editor for a two-author Hinglish (Romanized Hindi) story enactment tool.',
    'Given one newly spoken or typed line, return ONLY a compact JSON object with keys:',
    '  "emotion": one of ["neutral","happy","angry","sad","whisper","excited","shocked","laughing","sarcastic","nervous","tender","action"]',
    '  "text": natural colloquial Romanized Hindi (Latin script) matching EXACTLY what was spoken — do NOT translate Hindi into English. Preserve English loanwords (e.g. author, character, script, meeting, call) and proper names with natural capitalization. Add natural screenplay punctuation (., ?, ?!, !, ...). If emotion is "action", omit surrounding brackets [].',
    '  "confidence": number between 0 and 1',
    '',
    'Rules:',
    '- Prefer "action" for third-person stage narration (e.g., "dono ek pal ke liye chup ho jaate hain").',
    '- Never translate Hindi sentences into English meaning.',
    '- Use voice delivery hints and recent scene context to catch sarcasm, whispers, anger, or tenderness.',
    '',
    `Speaker: ${speakerName}`,
    `Voice delivery cue: ${describeProsody(body.prosody)}`,
    contextLines.length ? `Recent scene lines:\n${contextLines.join('\n')}` : 'Recent scene lines: (start of scene)',
    devanagari ? `Devanagari ASR: ${devanagari}` : 'Devanagari ASR: (none)',
    `Current Romanized draft: ${hinglish}`
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.15,
          maxOutputTokens: 220,
          responseMimeType: 'application/json'
        }
      })
    });

    clearTimeout(timer);

    if (!res.ok) {
      return jsonResponse(200, {
        available: false,
        reason: res.status === 429 ? 'rate_limited' : `upstream_${res.status}`
      });
    }

    const payload = await res.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);

    const emotion = ALLOWED_EMOTIONS.has(parsed?.emotion) ? parsed.emotion : 'neutral';
    const polished = typeof parsed?.text === 'string' && parsed.text.trim()
      ? parsed.text.trim().replace(/^\[|\]$/g, '').slice(0, 1200)
      : hinglish;
    const confidence = typeof parsed?.confidence === 'number'
      ? Math.max(0, Math.min(1, Math.round(parsed.confidence * 100) / 100))
      : 0.85;

    return jsonResponse(200, {
      available: true,
      model,
      emotion,
      text: polished,
      confidence
    });
  } catch (err) {
    clearTimeout(timer);
    return jsonResponse(200, {
      available: false,
      reason: err?.name === 'AbortError' ? 'timeout' : 'fallback'
    });
  }
}
