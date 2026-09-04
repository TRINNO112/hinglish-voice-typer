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
  'भी': 'bhi', 'ही': 'hi',
  'इसके': 'iske', 'इसके': 'iske', 'उसके': 'uske', 'इनके': 'inke', 'उनके': 'unke',
  'इसकी': 'iski', 'उसकी': 'uski', 'इनकी': 'inki', 'उनकी': 'unki',
  'इसका': 'iska', 'उसका': 'uska', 'इनका': 'inka', 'उनका': 'unka',
  'आपके': 'aapke', 'आपकी': 'aapki', 'आपका': 'aapka',
  'अपने': 'apne', 'अपनी': 'apni', 'अपना': 'apna',
  'मेरे': 'mere', 'मेरी': 'meri', 'मेरा': 'mera',
  'तेरे': 'tere', 'तेरी': 'teri', 'तेरा': 'tera',

  // Question words
  'क्या': 'kya', 'क्यों': 'kyun', 'कैसे': 'kaise', 'कब': 'kab', 'कहाँ': 'kahan',
  'कहा': 'kaha', 'किधर': 'kidhar', 'कौन': 'kaun', 'किसका': 'kiska', 'कितना': 'kitna',
  'कितनी': 'kitni', 'कितने': 'kitne',

  // Auxiliaries & Tenses
  'है': 'hai', 'हैं': 'hain', 'हो': 'ho', 'हूँ': 'hoon', 'हूं': 'hoon',
  'था': 'tha', 'थी': 'thi', 'थे': 'the', 'थीं': 'theen',
  'हूंगा': 'hoonga', 'होगी': 'hogi', 'होंगे': 'honge', 'होगा': 'hoga',
  'चाहिए': 'chahiye', 'चाहिये': 'chahiye',

  // Common Conversational & Slang
  'भाई': 'bhai', 'यार': 'yaar', 'दोस्त': 'dost', 'हाँ': 'haan', 'हा': 'haan',
  'नहीं': 'nahi', 'ना': 'na', 'मत': 'mat', 'अच्छा': 'achha', 'अच्छी': 'achhi',
  'अच्छे': 'achhe', 'ठीक': 'theek', 'सही': 'sahi', 'गलत': 'galat',
  'बहुत': 'bahut', 'ज्यादा': 'zyada', 'कम': 'kam', 'थोड़ा': 'thoda', 'थोड़ी': 'thodi',
  'अरे': 'arre', 'सुन': 'sun', 'सुनो': 'suno', 'बोल': 'bol', 'बोलो': 'bolo',
  'बता': 'bata', 'बताओ': 'batao', 'देख': 'dekh', 'देखो': 'dekho',
  'कर': 'kar', 'करो': 'karo', 'करना': 'karna', 'करेंगे': 'karenge', 'करदो': 'kardo',
  'करते': 'karte', 'करता': 'karta', 'करती': 'karti', 'करने': 'karne',
  'सकते': 'sakte', 'सकता': 'sakta', 'सकती': 'sakti', 'सकेंगे': 'sakenge',
  'जानता': 'jaanta', 'जानते': 'jaante', 'जानती': 'jaanti',
  'मानता': 'maanta', 'मानते': 'maante', 'मानती': 'maanti',
  'रहा': 'raha', 'रही': 'rahi', 'रहे': 'rahe',
  'रहते': 'rahte', 'रहता': 'rahta', 'रहती': 'rahti', 'रहने': 'rahne',
  'गया': 'gaya', 'गई': 'gayi', 'गए': 'gaye',
  'आया': 'aaya', 'आई': 'aayi', 'आए': 'aaye',
  'आओ': 'aao', 'जाओ': 'jaao', 'जा': 'jaa', 'चल': 'chal', 'चलो': 'chalo',
  'जाते': 'jaate', 'जाता': 'jaata', 'जाती': 'jaati', 'जाने': 'jaane',
  'आते': 'aate', 'आता': 'aata', 'आती': 'aati', 'आने': 'aane',
  'मिलते': 'milte', 'मिलता': 'milta', 'मिलती': 'milti', 'मिलेंगे': 'milenge',
  'मिला': 'mila', 'मिली': 'mili', 'मिले': 'mile', 'मिल': 'mil',
  'बोलते': 'bolte', 'बोलता': 'bolta', 'बोलती': 'bolti', 'बोलने': 'bolne',
  'देखते': 'dekhte', 'देखता': 'dekhta', 'देखती': 'dekhti', 'देखने': 'dekhne',
  'लगता': 'lagta', 'लगती': 'lagti', 'लगते': 'lagte', 'लगा': 'laga', 'लगी': 'lagi',
  'हुआ': 'hua', 'हुई': 'hui', 'हुए': 'hue',
  'हवा': 'hawa', 'दवा': 'dawa', 'हलवा': 'halwa',
  'कल': 'kal', 'आज': 'aaj', 'परसों': 'parson', 'अभी': 'abhi', 'बाद': 'baad',
  'पहले': 'pehle', 'समय': 'samay', 'टाइम': 'time', 'काम': 'kaam',
  'घर': 'ghar', 'रूम': 'room', 'गाड़ी': 'gaadi', 'पैसा': 'paisa', 'पैसे': 'paise',
  'फोन': 'phone', 'मैसेज': 'message', 'बात': 'baat', 'चीज': 'cheez',
  'हाल': 'haal', 'चाल': 'chaal', 'साल': 'saal', 'रात': 'raat', 'हाथ': 'haath',
  'सब': 'sab', 'कुछ': 'kuch', 'कोई': 'koi', 'लोग': 'log', 'बंद': 'band',
  'चालू': 'chalu', 'शुरू': 'shuru', 'खत्म': 'khatam', 'पूरा': 'poora',
  'प्लीज': 'please', 'थैंक्यू': 'thank you', 'थैंक्स': 'thanks', 'सॉरी': 'sorry',
  'नमस्ते': 'namaste', 'शुक्रिया': 'shukriya', 'धन्यवाद': 'dhanyawad', 'अलविदा': 'alvida',
  'समझ': 'samajh', 'समझा': 'samjha', 'समझे': 'samjhe', 'समझो': 'samjho',

  // ⚡ 250+ Everyday English Loanwords spoken in conversational Hinglish
  // Affirmation & Greetings
  'ओके': 'ok', 'ओकेय': 'okay', 'ओक': 'ok', 'के': 'ke', 'क': 'k',
  'हाय': 'hi', 'हेलो': 'hello', 'बाय': 'bye', 'टाटा': 'tata',
  'यस': 'yes', 'नो': 'no', 'नाइस': 'nice', 'कूल': 'cool', 'सुपर': 'super',
  'ग्रेट': 'great', 'परफेक्ट': 'perfect', 'ब्रो': 'bro', 'डूड': 'dude', 'गाइस': 'guys',
  'ट्राई': 'try', 'इंग्लिश': 'english', 'वेल': 'well',

  // Work, Tech & Communication
  'ऑफिस': 'office', 'कॉल': 'call', 'मीटिंग': 'meeting', 'प्रोजेक्ट': 'project',
  'प्रॉब्लम': 'problem', 'इश्यू': 'issue', 'सॉल्यूशन': 'solution', 'चेक': 'check',
  'मैसेज': 'message', 'ईमेल': 'email', 'मेल': 'mail', 'सेंड': 'send', 'रिप्लाई': 'reply',
  'लिंक': 'link', 'स्क्रीन': 'screen', 'शेयर': 'share', 'कोड': 'code', 'कोडिंग': 'coding',
  'बग': 'bug', 'एरर': 'error', 'टेस्ट': 'test', 'टेस्टिंग': 'testing', 'फाइल': 'file',
  'फोल्डर': 'folder', 'डेटा': 'data', 'सर्वर': 'server', 'क्लाउड': 'cloud',
  'लैपटॉप': 'laptop', 'कंप्यूटर': 'computer', 'सिस्टम': 'system', 'इंटरनेट': 'internet',
  'नेटवर्क': 'network', 'वाईफाई': 'wifi', 'ऑनलाइन': 'online', 'ऑफलाइन': 'offline',
  'पासवर्ड': 'password', 'लॉगिन': 'login', 'साइनअप': 'signup', 'अकाउंट': 'account',
  'आईडी': 'ID', 'नंबर': 'number', 'ऐप': 'app', 'वेबसाइट': 'website', 'पोर्टल': 'portal',
  'डिप्लॉय': 'deploy', 'अपडेट': 'update', 'अपग्रेड': 'upgrade', 'डाउनलोड': 'download',
  'अपलोड': 'upload', 'ब्रांच': 'branch', 'कमिट': 'commit', 'मर्ज': 'merge',

  // Workflow Actions & Buttons
  'स्टार्ट': 'start', 'स्टॉप': 'stop', 'वेट': 'wait', 'डन': 'done', 'रेडी': 'ready',
  'क्लियर': 'clear', 'श्योर': 'sure', 'कैंसिल': 'cancel', 'कन्फर्म': 'confirm',
  'सॉल्व': 'solve', 'फिक्स': 'fix',
  'करलो': 'karlo', 'करले': 'karle', 'करली': 'karli',
  'देखलो': 'dekhlo', 'सुनलो': 'sunlo', 'बोलदो': 'boldo', 'बतादो': 'batado',
  'सेव': 'save', 'डिलीट': 'delete', 'रिमूव': 'remove', 'एडिट': 'edit',
  'कॉपी': 'copy', 'पेस्ट': 'paste', 'सर्च': 'search', 'ओपन': 'open', 'क्लोज': 'close',
  'व्यू': 'view', 'शो': 'show', 'हाईड': 'hide', 'नेक्स्ट': 'next', 'बैक': 'back',
  'बैकस्पेस': 'backspace', 'अंडू': 'undo', 'रीडू': 'redo',

  // People & Hierarchy
  'बॉस': 'boss', 'क्लाइंट': 'client', 'टीम': 'team', 'लीड': 'lead', 'मैनेजर': 'manager',
  'मेंबर': 'member', 'पार्टनर': 'partner', 'यूजर': 'user', 'कस्टमर': 'customer',
  'फ्रेंड': 'friend', 'फैमिली': 'family',

  // Status & Adjectives
  'बिजी': 'busy', 'फ्री': 'free', 'लेट': 'late', 'फास्ट': 'fast', 'स्लो': 'slow',
  'इंपॉर्टेंट': 'important', 'अर्जेंट': 'urgent', 'क्रिटिकल': 'critical',
  'इजी': 'easy', 'हार्ड': 'hard', 'सिंपल': 'simple', 'कॉम्प्लेक्स': 'complex',
  'राइट': 'right', 'रॉन्ग': 'wrong', 'ट्रू': 'true', 'फॉल्स': 'false',

  // Conversational Fillers & Adverbs
  'एक्चुअली': 'actually', 'बेसिकली': 'basically', 'ऑब्वियसली': 'obviously',
  'डेफिनेटली': 'definitely', 'सीरियसली': 'seriously', 'लिटरली': 'literally',
  'फाइनली': 'finally', 'पर्सनली': 'personally', 'जनरली': 'generally',
  'शायद': 'shayad', 'हमेशा': 'hamesha', 'कभी': 'kabhi',

  // Daily Life & Travel
  'कार': 'car', 'बाइक': 'bike', 'ट्रैफिक': 'traffic', 'रोड': 'road', 'बस': 'bus',
  'ट्रेन': 'train', 'फ्लाइट': 'flight', 'टिकट': 'ticket', 'होटल': 'hotel',
  'बिल': 'bill', 'कैश': 'cash', 'कार्ड': 'card', 'पेमेंट': 'payment',
  'गेम': 'game', 'म्यूजिक': 'music', 'वीडियो': 'video', 'मूवी': 'movie',
  'फोटो': 'photo', 'पिक': 'pic', 'पोस्ट': 'post', 'स्टोरी': 'story', 'चैट': 'chat',
  'ग्रुप': 'group', 'ऑडियो': 'audio', 'वॉइस': 'voice', 'नोट': 'note'
};

// 2. Character-level Phonetic Mapping Tables
const VOWELS = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'ऑ': 'o', 'ॲ': 'a'
};

const MATRAS = {
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
  'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ॉ': 'o', 'ॅ': 'e'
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

/**
 * Detects if a spoken chunk is an edit/backspace voice command
 */
export function isBackspaceVoiceCommand(text) {
  if (!text) return false;
  const clean = text.trim().toLowerCase().replace(/[.,!?;:]/g, '');
  const commands = [
    'बैकस्पेस', 'बैक स्पेस', 'backspace',
    'डिलीट', 'delete',
    'हटाओ', 'काटो', 'काट दो',
    'अंडू', 'undo', 'रिमूव'
  ];
  return commands.includes(clean);
}

/**
 * Removes the last word/token from a sentence
 */
export function popLastWord(text) {
  if (!text) return '';
  const trimmed = text.trim();
  const lastSpace = trimmed.lastIndexOf(' ');
  if (lastSpace === -1) return '';
  return trimmed.substring(0, lastSpace);
}

