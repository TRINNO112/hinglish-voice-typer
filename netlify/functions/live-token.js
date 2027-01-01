const LIVE_MODEL = 'models/gemini-transcribe-live-1';
const WS_CONSTRAINED_URL =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';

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

async function mintToken(apiKey, body) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify(body)
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data, raw: text.slice(0, 300) };
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { available: false, reason: 'method_not_allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(200, { available: false, reason: 'missing_key' });
  }

  const now = Date.now();
  const expireTime = new Date(now + 15 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(now + 2 * 60 * 1000).toISOString();

  // Lock ephemeral token to gemini-transcribe-live-1 TEXT-only transcription
  // so the long-lived GEMINI_API_KEY never leaves Netlify and the token cannot be misused.
  const lockedBody = {
    uses: 1,
    expireTime,
    newSessionExpireTime,
    bidiGenerateContentSetup: {
      model: LIVE_MODEL,
      generationConfig: {
        responseModalities: ['TEXT']
      }
    }
  };

  try {
    const result = await mintToken(apiKey, lockedBody);

    if (!result.ok) {
      return jsonResponse(200, {
        available: false,
        reason: result.status === 401 || result.status === 403 ? `upstream_${result.status}` : `token_error_${result.status}`
      });
    }

    const tokenName = result.data?.name;
    if (!tokenName) {
      return jsonResponse(200, { available: false, reason: 'invalid_token_response' });
    }

    return jsonResponse(200, {
      available: true,
      token: tokenName,
      model: LIVE_MODEL,
      wsUrl: WS_CONSTRAINED_URL,
      expireTime
    });
  } catch {
    return jsonResponse(200, { available: false, reason: 'network_error' });
  }
}
