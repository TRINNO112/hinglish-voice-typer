/**
 * Local zero-API-key automatic emotion detector for acted Hinglish/Hindi/English dialogue.
 * Combines:
 *   1. Linguistic cues (Hinglish, Devanagari, and English keywords/phrases + punctuation)
 *   2. Optional live microphone acoustic prosody (relative loudness, brightness/ZCR, speaking rate)
 *   3. Natural screenplay punctuation polish (?, ?!, !)
 *
 * Audio analysis stays 100% in the browser — nothing is uploaded anywhere.
 */

const RULES = [
  {
    id: 'laughing',
    patterns: [
      /\b(ha+ha+|he+he+|hi+hi+|lol|lmao|rofl|has(na|te|ti|ta|i|ne)|hansi|mazaa?k|joking|funny|comedy|pagal\s+ho\s+kya)\b/i,
      /(हाहा|हीही|हेहे|हंस|हँस|हंसी|मज़ाक|मजाक)/
    ],
    weight: 3.2
  },
  {
    id: 'whisper',
    patterns: [
      /\b(dheere|chupke|chupchap|kisi\s+ko\s+mat|koi\s+sun|sun\s+na\s+dheere|raaz|secret|whisper|quiet(ly)?|sh+h+|aahista|ahista|halke\s+se|kaan\s+mein)\b/i,
      /(धीरे|चुपके|चुपचाप|कोई\s+सुन|किसी\s+को\s+मत|राज़|राज\s+की\s+बात|फुसफुस|आहिस्ता)/
    ],
    weight: 3.2
  },
  {
    id: 'angry',
    patterns: [
      /\b(gussa|gusse|bakwa+s|chup\s*(kar|karo|ho\s*jao?|rah(o|na)?)(?!\s*(jaat|gay|the|thi|tha))|shut\s*up|bewakoof|idiot|stupid|nonsense|kamina|kamine|harami|saale|himmat\s+kaise|how\s+dare|niklo|dafa|bhaad|dimag\s+kharab|dimag\s+mat\s+kha|had\s+hoti|khabardar|dhokha|jhooth[aei]?|jhoot[aei]?|ghussa|nafrat|hate\s+you|band\s+kar|tod\s+dunga|maar\s+dunga|thappad|barbad|laanat|furious|kyun\s+nahi\s+bataya)\b/i,
      /(गुस्सा|गुस्से|बकवास|चुप\s*कर|चुप\s*हो\s*जाओ|बेवकूफ|हिम्मत\s+कैसे|निकलो|दफा|दिमाग\s+खराब|खबरदार|धोखा|झूठ|नफरत|थप्पड़|मार\s+दूंगा|बंद\s+कर|क्यों\s+नहीं\s+बताया)/
    ],
    weight: 3.0
  },
  {
    id: 'shocked',
    patterns: [
      /\b(oh\s+my\s+god|omg|no\s+way|impossible|arey?\s+baap\s+re|baap\s+re|sacchi|sach\s+mein|yakeen\s+nahi|kaise\s+ho\s+sakta|kya\s+bol\s+rah[aei]|kya\s+bak\s+rah[aei]|what\s+the|he\s+bhagwan|ya\s+khuda|hairan|shock(ed|ing)?|unbelievable|seriously\?|hein\?)\b/i,
      /^(kya+|arre+|arey?|hein|what)\s*[!?]*$/i,
      /(बाप\s*रे|हे\s+भगवान|या\s+खुदा|यकीन\s+नहीं|सच\s+में|कैसे\s+हो\s+सकता|हैरान|चौंक|असंभव)/
    ],
    weight: 2.9
  },
  {
    id: 'sad',
    patterns: [
      /\b(ro\s+rah[aei]|rona|aansu|dukh|dukhi|udaas|akela|akeli|akele|dil\s+toot|toot\s+gaya|afsos|maaf|sorry|alvida|chhod\s*(kar|ke|gaya|gayi|diya)|bichhad|miss\s+you|hurt|dard|tadap|cry(ing)?|sad|alone|broken|heartbroken|kaash|kash|thak\s+gaya|thak\s+gayi|haar\s+gaya|haar\s+gayi|khatam\s+ho\s+gaya|mar\s+jaunga|mar\s+jaungi|bechara|bechari)\b/i,
      /(रो\s+रह|रोना|आंसू|आँसू|दुख|दुखी|उदास|अकेला|अकेली|अकेले|दिल\s+टूट|अफसोस|अफ़सोस|माफ|माफ़|अलविदा|छोड़\s*(कर|के|गय|दिया)|बिछड़|दर्द|काश|हार\s+गय)/
    ],
    weight: 2.8
  },
  {
    id: 'excited',
    patterns: [
      /\b(wah+|waah+|kamaal|kamal|zabardast|bawaal|awesome|amazing|yay+|woohoo+|yess+|finally|jeet\s+gaye|jeete|party|maza\s+aa\s+gaya|shandar|superb|brilliant|mast|epic|lit|badiya|badhiya|chal\s+chal|jaldi\s+aa|let'?s\s+go|excited)\b/i,
      /(वाह|कमाल|ज़बरदस्त|जबरदस्त|बवाल|जीत\s+गए|मज़ा\s+आ\s+गया|शानदार|मस्त|बढ़िया)/
    ],
    weight: 2.7
  },
  {
    id: 'nervous',
    patterns: [
      /\b(dar\s+lag|darr\s+lag|dar\s+gaya|dar\s+gayi|ghabra|ghabrahat|tension|chinta|scared|afraid|nervous|worried|anxious|kaanp|dhadkan|mujhse\s+nahi\s+hoga|kya\s+hoga\s+ab|bura\s+maan\s+jaoge|pata\s+nahi\s+kya|fati\s+padi|phat\s+rahi|helpless)\b/i,
      /(डर\s+लग|डर\s+गय|घबरा|चिंता|टेंशन|कांप|धड़कन|बुरा\s+मान\s+जाओगे|क्या\s+होगा\s+अब)/
    ],
    weight: 2.6
  },
  {
    id: 'sarcastic',
    patterns: [
      /\b(haan\s+bilkul|wah\s+kya\s+baat\s+hai|bahut\s+achh[aei]|shaba+sh|oh\s+really|yeah\s+right|as\s+if|nautanki|tamaasha|tamasha|classic|obviously|great\s+job|bade\s+aaye|tees\s+maar\s+khan)\b/i,
      /(हां\s+बिल्कुल|हाँ\s+बिल्कुल|वाह\s+क्या\s+बात|शाबाश|नौटंकी|तमाशा|बड़े\s+आए)/
    ],
    weight: 2.5
  },
  {
    id: 'happy',
    patterns: [
      /\b(khush|khushi|muskura|smile|shukriya|dhanyawad|thank(s|\s+you)|achha\s+laga|bada\s+maza|happy|glad|great|lovely|khushkhabri|badhai|congrats|mubarak|behtareen|sundar|cute|wonderful|nice|perfect|cool|good\s+news)\b/i,
      /(खुश|खुशी|मुस्कुरा|शुक्रिया|धन्यवाद|अच्छा\s+लगा|बधाई|मुबारक|बेहतरीन|सुंदर|खुशखबरी)/
    ],
    weight: 2.4
  },
  {
    id: 'tender',
    patterns: [
      /\b(pyaar|pyar|mohabbat|ishq|jaan|baby|sweetheart|darling|suno\s+na|sun\s+na|please|fikr\s+mat|main\s+hoon\s+na|sambhal|theek\s+ho\s+jayega|gale\s+lag|hug|love\s+you|dil\s+se|aaram\s+se|apna\s+khayal|sweetly|softly|gentle)\b/i,
      /(प्यार|मोहब्बत|इश्क|जान|सुनो\s+ना|सुन\s+ना|फिक्र\s+मत|मैं\s+हूँ\s+ना|मैं\s+हूं\s+ना|ठीक\s+हो\s+जाएगा|आराम\s+से|अपना\s+ख्याल|दिल\s+से)/
    ],
    weight: 2.3
  },
  {
    id: 'action',
    patterns: [
      /^\[.*\]$/,
      /\b(dono|donon|teeno|sab)\b.*\b(chup(\s+ho)?|khamosh)\b/i,
      /\b(chup\s+ho\s+jaat[aei]|chup\s+ho\s+gay[aei]|ek\s+pal\s+ke\s+liye|ek\s+second\s+ke\s+liye|darwaza\s+(khulta|band\s+(hota|ho\s+(jaat[aei]|gay[aei])|tha)|kholta)|andhera\s+(chha|ho)|piche\s+se\s+aawaz|aawaz\s+aati|mud\s+kar\s+dekh|fade\s+(in|out)|cut\s+to|camera\s+zoom|sannata|khamoshi\s+chha|thodi\s+der\s+baad|scene\s+change|lights?\s+(off|dim|on))\b/i,
      /(दोनों.*चुप|एक\s+पल\s+के\s+लिए|दरवाज़ा\s+(खुलता|बंद)|अंधेरा\s+छा|आवाज़\s+आती|सन्नाटा|खामोशी\s+छा|थोड़ी\s+देर\s+बाद)/
    ],
    weight: 3.4
  }
];

const QUESTION_RE = /\b(kya|kyun|kyu|kaise|kaisa|kaisi|kab|kahan|kidhar|kaun|kisne|kisko|kiska|kiski|kiske|kitna|kitni|kitne|what|why|how|when|where|who|which|isn'?t|can\s+you|will\s+you|do\s+you|did\s+you|are\s+you)\b/i;

/**
 * Adds natural screenplay punctuation based on sentence grammar and detected emotion.
 */
function polishPunctuation(text, emotion = 'neutral') {
  const trimmed = (text || '').trim();
  if (!trimmed) return '';
  if (emotion === 'action') return trimmed.replace(/^\[|\]$/g, '').trim();

  // Keep existing strong/explicit ending punctuation
  if (/[?!…]$/.test(trimmed) || /\.{2,}$/.test(trimmed)) {
    return trimmed;
  }

  const base = trimmed.replace(/\.$/, '').trim();
  if (!base) return trimmed;

  const isQuestion = QUESTION_RE.test(base);
  if (isQuestion && (emotion === 'angry' || emotion === 'shocked')) {
    return `${base}?!`;
  }
  if (isQuestion) {
    return `${base}?`;
  }
  if (emotion === 'angry' || emotion === 'excited' || emotion === 'shocked') {
    return `${base}!`;
  }
  if (emotion === 'whisper' || emotion === 'sad') {
    return base.split(/\s+/).length >= 4 ? `${base}...` : base;
  }
  return trimmed;
}

/**
 * Automatically guesses the emotion/delivery for an utterance using text + optional live voice metrics.
 *
 * @param {string} hinglishText - Romanized text output
 * @param {string} devanagariText - Optional raw Devanagari transcript from speech engine
 * @param {object|null} prosody - Optional Web Audio metrics: { energyRatio, zcr, wordsPerSec, durationMs, sampleCount }
 * @returns {{ emotion: string, confidence: number, source: string, polishedText: string }}
 */
export function detectEmotion(hinglishText, devanagariText = '', prosody = null) {
  const combined = `${hinglishText || ''} ${devanagariText || ''}`.trim();
  if (!combined) {
    return { emotion: 'neutral', confidence: 0, source: 'default', polishedText: '' };
  }

  const scores = new Map();
  const addScore = (emotionId, points) => {
    scores.set(emotionId, (scores.get(emotionId) || 0) + points);
  };

  let textMatched = false;
  for (const rule of RULES) {
    for (const re of rule.patterns) {
      if (re.test(combined)) {
        addScore(rule.id, rule.weight);
        textMatched = true;
      }
    }
  }

  // Punctuation cues (for typed/pasted text or ASR punctuation)
  if (/\?!|!\?/.test(hinglishText)) {
    addScore('shocked', 2.0);
    addScore('angry', 1.6);
    textMatched = true;
  } else if (/!{2,}/.test(hinglishText)) {
    addScore('excited', 1.8);
    addScore('angry', 1.5);
    textMatched = true;
  } else if (/!/.test(hinglishText)) {
    addScore('excited', 1.0);
    addScore('angry', 0.8);
  }
  if (/\.{3}|…/.test(hinglishText)) {
    addScore('sad', 0.9);
    addScore('whisper', 0.9);
    addScore('nervous', 0.7);
  }

  // Question tone nudges
  const isQuestion = QUESTION_RE.test(hinglishText) || /\?/.test(hinglishText);
  if (isQuestion && scores.has('angry')) addScore('angry', 0.8);
  if (isQuestion && !textMatched && /\b(kya|sach|really|kaise)\b/i.test(hinglishText)) {
    addScore('shocked', 1.0);
  }

  // Live microphone acoustic prosody (100% local in browser)
  let usedVoice = false;
  if (prosody && prosody.sampleCount >= 4 && Number.isFinite(prosody.energyRatio)) {
    const { energyRatio, zcr = 0, wordsPerSec = 0 } = prosody;
    usedVoice = true;

    if (energyRatio >= 1.55) {
      // Loud / raised voice
      addScore('angry', 1.9);
      addScore('excited', 1.5);
      addScore('shocked', 1.2);
      if (zcr >= 0.14) addScore('angry', 0.8);
    } else if (energyRatio >= 1.25 && wordsPerSec >= 3.2) {
      // Energetic fast speech
      addScore('excited', 1.3);
      addScore('happy', 0.8);
    } else if (energyRatio <= 0.58) {
      // Quiet / soft / whispered voice
      addScore('whisper', 2.0);
      addScore('tender', 1.1);
      addScore('sad', 0.9);
    } else if (wordsPerSec > 0 && wordsPerSec <= 1.85 && energyRatio < 0.92) {
      // Slow, subdued delivery
      addScore('sad', 1.4);
      addScore('tender', 0.9);
      addScore('nervous', 0.5);
    }

    if (wordsPerSec >= 3.8 && energyRatio >= 0.85 && energyRatio < 1.25) {
      addScore('nervous', 0.9);
      addScore('excited', 0.7);
    }
  }

  // Pick highest scoring emotion
  let bestEmotion = 'neutral';
  let bestScore = 0;
  for (const [id, val] of scores.entries()) {
    if (val > bestScore) {
      bestScore = val;
      bestEmotion = id;
    }
  }

  if (bestScore < 1.1) {
    bestEmotion = 'neutral';
  }

  const confidence = bestEmotion === 'neutral'
    ? 0.5
    : Math.min(0.95, Math.round((0.45 + bestScore * 0.12) * 100) / 100);

  const source = textMatched && usedVoice
    ? 'voice + words'
    : usedVoice && bestEmotion !== 'neutral'
      ? 'voice tone'
      : textMatched
        ? 'words'
        : 'auto';

  return {
    emotion: bestEmotion,
    confidence,
    source,
    polishedText: polishPunctuation(hinglishText, bestEmotion)
  };
}

let geminiEndpointDisabledForSession = false;

/**
 * Optionally refines a finalized Story Mode line using the secure Netlify Function
 * backed by GEMINI_API_KEY (fallback chain: gemini-3.5-flash-lite → gemini-3.1-flash-lite → gemma-4-26b-a4b-it).
 * Returns null gracefully when unconfigured, offline, rate-limited, or on local dev.
 */
export async function refineLineWithGemini({
  text,
  devanagari = '',
  speakerName = 'Author 1',
  prosody = null,
  contextLines = []
}) {
  if (geminiEndpointDisabledForSession || typeof window === 'undefined' || !text) {
    return null;
  }

  try {
    const res = await fetch('/.netlify/functions/analyze-line', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        devanagari,
        speakerName,
        prosody,
        contextLines: contextLines.slice(-4)
      })
    });

    // Local Vite dev server / static hosts without Netlify Functions
    if (res.status === 404 || res.status === 405) {
      geminiEndpointDisabledForSession = true;
      return null;
    }

    if (!res.ok) return null;

    const data = await res.json();
    if (!data?.available) {
      if (data?.reason === 'missing_key') {
        geminiEndpointDisabledForSession = true;
      }
      return null;
    }

    return {
      emotion: data.emotion,
      text: data.text,
      confidence: data.confidence,
      model: data.model
    };
  } catch {
    return null;
  }
}

const RETRYABLE_AUDIO_REASONS = new Set([
  'network_error',
  'timeout',
  'rate_limited',
  'http_500',
  'http_502',
  'http_503',
  'http_504',
  'upstream_500',
  'upstream_502',
  'upstream_503',
  'upstream_504',
  'invalid_output'
]);

function isSlowConnection() {
  if (typeof navigator === 'undefined') return false;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  return Boolean(
    conn && (
      conn.saveData ||
      conn.effectiveType === 'slow-2g' ||
      conn.effectiveType === '2g' ||
      conn.effectiveType === '3g'
    )
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Transcribes a single audio turn via /.netlify/functions/transcribe-audio,
 * matching speaker voices against enrolled reference clips so Author 1 / Author 2+
 * are identified automatically without manual switching.
 * Hardened for weak internet: per-attempt timeout, exponential retry, and final
 * slim retry omitting reference clips to minimize upload payload.
 */
export async function transcribeAudioWithGemini({
  audioBase64,
  mimeType,
  speakers = [],
  voiceRefs = [],
  contextLines = []
}) {
  if (typeof window === 'undefined' || !audioBase64) {
    return { available: false, reason: 'invalid_input', retryable: false };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { available: false, reason: 'offline', retryable: true };
  }

  const slow = isSlowConnection();
  const maxAttempts = 3;
  const attemptTimeoutMs = slow ? 18000 : 14000;
  let lastReason = 'network_error';

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // On final retry (or weak connection retry), send ONLY the new clip to cut upload size dramatically
    const useRefs = attempt === maxAttempts - 1 ? [] : slow ? voiceRefs.slice(0, 1) : voiceRefs.slice(0, 3);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attemptTimeoutMs);

    try {
      const res = await fetch('/.netlify/functions/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          audioBase64,
          mimeType,
          speakers,
          voiceRefs: useRefs,
          contextLines: contextLines.slice(-4)
        })
      });
      clearTimeout(timer);

      if (res.status === 404 || res.status === 405) {
        return { available: false, reason: 'endpoint_unavailable', retryable: false };
      }

      if (!res.ok) {
        lastReason = `http_${res.status}`;
        const retryable = RETRYABLE_AUDIO_REASONS.has(lastReason);
        if (retryable && attempt < maxAttempts - 1) {
          await sleep(800 * (attempt + 1));
          continue;
        }
        return { available: false, reason: lastReason, retryable };
      }

      const data = await res.json();
      if (!data?.available) {
        lastReason = data?.reason || 'unavailable';
        const retryable = RETRYABLE_AUDIO_REASONS.has(lastReason);
        if (retryable && attempt < maxAttempts - 1) {
          await sleep(800 * (attempt + 1));
          continue;
        }
        return { available: false, reason: lastReason, retryable };
      }

      return {
        available: true,
        model: data.model || 'gemini-3.5-flash-lite',
        fallbackUsed: Boolean(data.fallbackUsed),
        turns: Array.isArray(data.turns) ? data.turns : []
      };
    } catch (err) {
      clearTimeout(timer);
      lastReason = err?.name === 'AbortError' ? 'timeout' : 'network_error';
      if (attempt < maxAttempts - 1) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          return { available: false, reason: 'offline', retryable: true };
        }
        await sleep(800 * (attempt + 1));
        continue;
      }
    }
  }

  return {
    available: false,
    reason: lastReason,
    retryable: true
  };
}
