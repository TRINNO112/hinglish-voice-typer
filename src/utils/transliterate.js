/**
 * ⚡ BoloHinglish Phonetic & Colloquial Transliteration Engine
 * Converts Devanagari ASR speech output directly into natural, colloquial Romanized Hinglish.
 */

// 1. High-Frequency Colloquial Dictionary (Direct exact word match overrides)
export const DEFAULT_HINGLISH_DICTIONARY = {
  // Pronouns & Common Connectors
  'मैं': 'main', 'हम': 'hum', 'तुम': 'tum', 'आप': 'aap', 'वह': 'woh', 'वे': 'woh',
  'यह': 'yeh', 'ये': 'yeh', 'वो': 'woh', 'इस': 'is', 'उस': 'us', 'इन': 'in', 'उन': 'un',
  'का': 'ka', 'की': 'ki', 'के': 'ke', 'को': 'ko', 'से': 'se', 'में': 'mein', 'पर': 'par',
  'ने': 'ne', 'तक': 'tak', 'लिए': 'liye', 'साथ': 'saath', 'बिना': 'bina',
  'और': 'aur', 'या': 'ya', 'लेकिन': 'lekin', 'मगर': 'magar', 'परंतु': 'parantu',

  // Question words
  'क्या': 'kya', 'क्यों': 'kyun', 'कैसे': 'kaise', 'कब': 'kab', 'कहाँ': 'kahan',
  'कहा': 'kaha', 'किधर': 'kidhar', 'कौन': 'kaun', 'किसका': 'kiska', 'कितना': 'kitna',
  'कितनी': 'kitni', 'कितने': 'kitne',

  // Auxiliaries & Tenses
  'है': 'hai', 'हैं': 'hain', 'हो': 'ho', 'हूँ': 'hoon', 'हूं': 'hoon',
  'था': 'tha', 'थी': 'thi', 'थे': 'the', 'थीं': 'theen',
  'हूंगा': 'hoonga', 'होगी': 'hogi', 'होंगे': 'honge', 'होगा': 'hoga',

  // Common Conversational & Slang
  'भाई': 'bhai', 'यार': 'yaar', 'दोस्त': 'dost', 'हाँ': 'haan', 'हा': 'haan',
  'नहीं': 'nahi', 'ना': 'na', 'मत': 'mat', 'अच्छा': 'achha', 'अच्छी': 'achhi',
  'अच्छे': 'achhe', 'ठीक': 'theek', 'सही': 'sahi', 'गलत': 'galat',
  'बहुत': 'bahut', 'ज्यादा': 'zyada', 'कम': 'kam', 'थोड़ा': 'thoda', 'थोड़ी': 'thodi',
  'अरे': 'arre', 'सुन': 'sun', 'सुनो': 'suno', 'बोल': 'bol', 'बोलो': 'bolo',
  'बता': 'bata', 'बताओ': 'batao', 'देख': 'dekh', 'देखो': 'dekho',
  'कर': 'kar', 'करो': 'karo', 'करना': 'karna', 'करेंगे': 'karenge', 'करदो': 'kardo',
  'करते': 'karte', 'करता': 'karta', 'करती': 'karti',
  'रहा': 'raha', 'रही': 'rahi', 'रहे': 'rahe',
  'रहते': 'rahte', 'रहता': 'rahta', 'रहती': 'rahti',
  'गया': 'gaya', 'गई': 'gayi', 'गए': 'gaye',
  'आया': 'aaya', 'आई': 'aayi', 'आए': 'aaye',
  'आओ': 'aao', 'जाओ': 'jaao', 'जा': 'jaa', 'चल': 'chal', 'चलो': 'chalo',
  'जाते': 'jaate', 'जाता': 'jaata', 'जाती': 'jaati',
  'आते': 'aate', 'आता': 'aata', 'आती': 'aati',
  'मिलते': 'milte', 'मिलता': 'milta', 'मिलती': 'milti', 'मिलेंगे': 'milenge',
  'मिला': 'mila', 'मिली': 'mili', 'मिले': 'mile', 'मिल': 'mil',
  'बोलते': 'bolte', 'बोलता': 'bolta', 'बोलती': 'bolti',
  'देखते': 'dekhte', 'देखता': 'dekhta', 'देखती': 'dekhti',
  'लगता': 'lagta', 'लगती': 'lagti', 'लगते': 'lagte', 'लगा': 'laga', 'लगी': 'lagi',
  'कल': 'kal', 'आज': 'aaj', 'परसों': 'parson', 'अभी': 'abhi', 'बाद': 'baad',
  'पहले': 'pehle', 'समय': 'samay', 'टाइम': 'time', 'काम': 'kaam',
  'घर': 'ghar', 'रूम': 'room', 'गाड़ी': 'gaadi', 'पैसा': 'paisa', 'पैसे': 'paise',
  'फोन': 'phone', 'मैसेज': 'message', 'बात': 'baat', 'चीज': 'cheez',
  'हाल': 'haal', 'चाल': 'chaal', 'साल': 'saal', 'रात': 'raat', 'हाथ': 'haath',
  'सब': 'sab', 'कुछ': 'kuch', 'कोई': 'koi', 'लोग': 'log', 'बंद': 'band',
  'चालू': 'chalu', 'शुरू': 'shuru', 'खत्म': 'khatam', 'पूरा': 'poora',
  'प्लीज': 'please', 'थैंक्यू': 'thank you', 'सॉरी': 'sorry', 'नमस्ते': 'namaste',
  'शुक्रिया': 'shukriya', 'धन्यवाद': 'dhanyawad', 'अलविदा': 'alvida',
  'समझ': 'samajh', 'समझा': 'samjha', 'समझे': 'samjhe', 'समझो': 'samjho'
};

// 2. Character-level Phonetic Mapping Tables
const VOWELS = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au'
};

const MATRAS = {
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
  'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au'
};

const CONSONANTS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f'
};

const SPECIALS = {
  'ं': 'n',
  'ँ': 'n',
  'ः': 'h',
  '़': ''
};

const HALANT = '्';

/**
 * Phonetic Transliteration Algorithm for a single Devanagari word
 */
export function transliterateDevanagariWord(word, customDict = {}) {
  // Check custom vocabulary overrides first, then default dictionary
  const cleanWord = word.trim().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
  if (customDict && customDict[cleanWord]) {
    return customDict[cleanWord];
  }
  if (DEFAULT_HINGLISH_DICTIONARY[cleanWord]) {
    return DEFAULT_HINGLISH_DICTIONARY[cleanWord];
  }

  let result = '';
  const len = word.length;

  for (let i = 0; i < len; i++) {
    const ch = word[i];
    const nextCh = i + 1 < len ? word[i + 1] : null;

    // 1. Independent Vowels
    if (VOWELS[ch]) {
      result += VOWELS[ch];
      continue;
    }

    // 2. Consonants
    if (CONSONANTS[ch]) {
      const c = CONSONANTS[ch];
      // Check if followed by halant (virama)
      if (nextCh === HALANT) {
        result += c;
        i++; // skip halant
      } else if (nextCh && MATRAS[nextCh]) {
        result += c + MATRAS[nextCh];
        i++; // skip matra
      } else {
        // In Hindi, trailing consonant usually drops inherent 'a' (Schwa deletion)
        const isEnd = (i === len - 1) || (i === len - 2 && (nextCh === 'ं' || nextCh === 'ँ'));
        result += isEnd ? c : c + 'a';
      }
      continue;
    }

    // 3. Special Diacritics (Anusvara, Chandrabindu)
    if (SPECIALS[ch] !== undefined) {
      result += SPECIALS[ch];
      continue;
    }

    // 4. Fallback (Punctuation, English alphanumeric characters, etc.)
    result += ch;
  }

  return result;
}

/**
 * Full Sentence Transliteration with code-switching preservation
 */
export function devanagariToHinglish(text, customDict = {}) {
  if (!text) return '';

  // Split into tokens preserving whitespaces and punctuations
  const tokens = text.split(/(\s+|[.,!?;:])/);

  return tokens.map(token => {
    if (!token || /^\s+$/.test(token) || /^[.,!?;:]$/.test(token)) {
      return token;
    }
    // If token has Devanagari characters
    if (/[\u0900-\u097F]/.test(token)) {
      return transliterateDevanagariWord(token, customDict);
    }
    // Already Latin / English word
    return token;
  }).join('');
}
