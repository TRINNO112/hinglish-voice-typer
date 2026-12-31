/**
 * ⚡ BoloHinglish Phonetic & Colloquial Transliteration Engine
 * Converts Devanagari ASR speech output directly into natural, colloquial Romanized Hinglish.
 */
import LEXICON_5000 from './lexicon-5000.js';
import {
  splitScriptBoundaries,
  splitGluedDevanagariToken,
  separateHinglishWords
} from './wordSeparator.js';
export { separateHinglishWords };

// 1. High-Frequency Colloquial Dictionary (Direct exact word match overrides)
const DEFAULT_HINGLISH_DICTIONARY = {
  ...LEXICON_5000,
  // Pronouns & Common Connectors
  'मैं': 'main', 'हम': 'hum', 'तुम': 'tum', 'आप': 'aap', 'वह': 'woh', 'वे': 'woh',
  'यह': 'yeh', 'ये': 'yeh', 'वो': 'woh', 'इस': 'is', 'उस': 'us', 'इन': 'in', 'उन': 'un',
  'का': 'ka', 'की': 'ki', 'के': 'ke', 'को': 'ko', 'से': 'se', 'में': 'mein', 'पर': 'par',
  'ने': 'ne', 'तक': 'tak', 'लिए': 'liye', 'लिये': 'liye', 'साथ': 'saath', 'बिना': 'bina',
  'और': 'aur', 'या': 'ya', 'लेकिन': 'lekin', 'मगर': 'magar', 'परंतु': 'parantu',
  'भी': 'bhi', 'ही': 'hi', 'तो': 'to',
  'इसके': 'iske', 'उसके': 'uske', 'इनके': 'inke', 'उनके': 'unke',
  'इसकी': 'iski', 'उसकी': 'uski', 'इनकी': 'inki', 'उनकी': 'unki',
  'इसका': 'iska', 'उसका': 'uska', 'इनका': 'inka', 'उनका': 'unka',
  'आपके': 'aapke', 'आपकी': 'aapki', 'आपका': 'aapka',
  'अपने': 'apne', 'अपनी': 'apni', 'अपना': 'apna',
  'मेरे': 'mere', 'मेरी': 'meri', 'मेरा': 'mera',
  'तेरे': 'tere', 'तेरी': 'teri', 'तेरा': 'tera',
  'हमारा': 'hamara', 'हमारी': 'hamari', 'हमारे': 'hamare',
  'तुम्हारा': 'tumhara', 'तुम्हारी': 'tumhari', 'तुम्हारे': 'tumhare',
  'मुझे': 'mujhe', 'तुझे': 'tujhe', 'उसे': 'use', 'इसे': 'ise', 'हमें': 'humein', 'उन्हें': 'unhein', 'इन्हें': 'inhein',
  'मैंने': 'maine', 'तुमने': 'tumne', 'आपने': 'aapne', 'हमने': 'humne', 'उसने': 'usne', 'इसने': 'isne', 'उन्होंने': 'unhone', 'इन्होंने': 'inhone',

  // Question words
  'क्या': 'kya', 'क्यों': 'kyun', 'कैसे': 'kaise', 'कब': 'kab', 'कहाँ': 'kahan', 'कहा': 'kaha',
  'किधर': 'kidhar', 'कौन': 'kaun', 'किसका': 'kiska', 'किसकी': 'kiski', 'किसके': 'kiske',
  'किसने': 'kisne', 'किसे': 'kise', 'कितना': 'kitna', 'कितनी': 'kitni', 'कितने': 'kitne',

  // Auxiliaries & Tenses
  'है': 'hai', 'हैं': 'hain', 'हो': 'ho', 'हूँ': 'hoon', 'हूं': 'hoon',
  'था': 'tha', 'थी': 'thi', 'थे': 'the', 'थीं': 'theen',
  'हूंगा': 'hoonga', 'हूँगी': 'hoongi', 'होगी': 'hogi', 'होंगे': 'honge', 'होगा': 'hoga',
  'चाहिए': 'chahiye', 'चाहिये': 'chahiye', 'सकते': 'sakte', 'सकता': 'sakta', 'सकती': 'sakti', 'सकेंगे': 'sakenge',

  // Common Conversational, Adverbs & Fillers
  'भाई': 'bhai', 'यार': 'yaar', 'दोस्त': 'dost', 'हाँ': 'haan', 'हा': 'haan',
  'नहीं': 'nahi', 'ना': 'na', 'मत': 'mat', 'अच्छा': 'achha', 'अच्छी': 'achhi', 'अच्छे': 'achhe',
  'ठीक': 'theek', 'सही': 'sahi', 'गलत': 'galat',
  'बहुत': 'bahut', 'ज्यादा': 'zyada', 'कम': 'kam', 'थोड़ा': 'thoda', 'थोड़ी': 'thodi', 'थोड़े': 'thode',
  'अरे': 'arre', 'सुन': 'sun', 'सुनो': 'suno', 'बोल': 'bol', 'बोलो': 'bolo',
  'बता': 'bata', 'बताओ': 'batao', 'देख': 'dekh', 'देखो': 'dekho',

  // High-frequency Colloquial & Urdu Loanwords
  'फिलहाल': 'filhal', 'हालत': 'haalat', 'हालात': 'haalaat', 'हाल': 'haal', 'चाल': 'chaal',
  'ज़रूर': 'zaroor', 'जरूर': 'zaroor', 'ज़रूरी': 'zaroori', 'जरूरी': 'zaroori', 'ज़रूरत': 'zaroorat', 'जरूरत': 'zaroorat',
  'बिल्कुल': 'bilkul', 'बिलकुल': 'bilkul',
  'शायद': 'shayad', 'हमेशा': 'hamesha', 'कभी': 'kabhi', 'अक्सर': 'aksar',
  'कोशिश': 'koshish', 'परेशान': 'pareshan', 'परेशानी': 'pareshani', 'टेंशन': 'tension',
  'फायदा': 'fayda', 'नुकसान': 'nuksan', 'सवाल': 'sawal', 'सवालों': 'sawalon', 'जवाब': 'jawab', 'जवाबों': 'jawabon',
  'वजह': 'wajah', 'तरीका': 'tareeka', 'तरीके': 'tareeke', 'मौका': 'mauka', 'मौके': 'mauke',
  'दुनिया': 'duniya', 'ज़िंदगी': 'zindagi', 'जिंदगी': 'zindagi', 'खुशी': 'khushi', 'खुश': 'khush',
  'अकेले': 'akele', 'अकेला': 'akela', 'अकेली': 'akeli',
  'वैसे': 'waise', 'जैसे': 'jaise', 'ऐसे': 'aise',
  'जल्दी': 'jaldi', 'धीरे': 'dheere', 'तेज': 'tez', 'तेज़ी': 'tezi',
  'हिम्मत': 'himmat', 'किस्मत': 'kismat', 'नसीब': 'naseeb',
  'शक': 'shak', 'यकीन': 'yakeen', 'यक़ीन': 'yakeen', 'विश्वास': 'vishwas',
  'ख्याल': 'khayal', 'सोच': 'soch', 'फिक्र': 'fikr', 'मजबूर': 'majboor', 'मजबूरी': 'majboori',
  'आसान': 'aasan', 'मुश्किल': 'mushkil', 'कठिन': 'kathin', 'खराब': 'kharab',
  'बकवास': 'bakwaas', 'मस्त': 'mast', 'जबरदस्त': 'zabardast', 'बढ़िया': 'badhiya',
  'प्यार': 'pyaar', 'मोहब्बत': 'mohabbat', 'नफरत': 'nafrat', 'गुस्सा': 'gussa',
  'दर्द': 'dard', 'बीमार': 'beemar', 'तबीयत': 'tabiyat', 'दवा': 'dawa', 'इलाज': 'ilaaj',
  'रास्ता': 'raasta', 'रास्ते': 'raaste', 'मंजिल': 'manzil', 'सफर': 'safar',
  'हवा': 'hawa', 'हलवा': 'halwa', 'पानी': 'paani', 'धूप': 'dhoop', 'छांव': 'chhaanv',
  'अजीब': 'ajeeb', 'गरीब': 'gareeb', 'अमीर': 'ameer',
  'फर्क': 'fark', 'असर': 'asar', 'नतीजा': 'nateeja', 'फैसला': 'faisla', 'फैसले': 'faisle',
  'उम्मीद': 'ummeed', 'इंतजार': 'intezar', 'इंतज़ार': 'intezar',
  'हिसाब': 'hisaab', 'किताब': 'kitaab', 'बात': 'baat', 'बातें': 'baatein', 'बातों': 'baaton', 'बातचीत': 'baatcheet', 'मुलाकात': 'mulaqaat',
  'जुगाड़': 'jugaad', 'बिंदास': 'bindaas', 'लोचा': 'locha', 'पंगा': 'panga', 'धंधा': 'dhandha',

  // Verb Inflections
  'जानता': 'jaanta', 'जानते': 'jaante', 'जानती': 'jaanti', 'जानना': 'jaanna',
  'मानता': 'maanta', 'मानते': 'maante', 'मानती': 'maanti', 'मानना': 'maanna',
  'कर': 'kar', 'करो': 'karo', 'करना': 'karna', 'करेंगे': 'karenge', 'करदो': 'kardo',
  'करते': 'karte', 'करता': 'karta', 'करती': 'karti', 'करने': 'karne', 'किया': 'kiya', 'किए': 'kiye', 'किये': 'kiye',
  'करलो': 'karlo', 'करले': 'karle', 'करली': 'karli',
  'दे': 'de', 'दो': 'do', 'देना': 'dena', 'देंगे': 'denge', 'देते': 'dete', 'देता': 'deta', 'देती': 'deti',
  'दिया': 'diya', 'दिए': 'diye', 'दिये': 'diye',
  'ले': 'le', 'लो': 'lo', 'लेना': 'lena', 'लेंगे': 'lenge', 'लेते': 'lete', 'लेता': 'leta', 'लेती': 'leti',
  'लिया': 'liya', 'लिए': 'liye',
  'जा': 'jaa', 'जाओ': 'jaao', 'जाना': 'jaana', 'जाएंगे': 'jaayenge', 'जाते': 'jaate', 'जाता': 'jaata', 'जाती': 'jaati', 'जाने': 'jaane',
  'गया': 'gaya', 'गई': 'gayi', 'गए': 'gaye',
  'आ': 'aa', 'आओ': 'aao', 'आना': 'aana', 'आएंगे': 'aayenge', 'आते': 'aate', 'आता': 'aata', 'आती': 'aati', 'आने': 'aane',
  'आया': 'aaya', 'आई': 'aayi', 'आए': 'aaye',
  'चल': 'chal', 'चलो': 'chalo', 'चलना': 'chalna', 'चलेंगे': 'chalenge', 'चलते': 'chalte', 'चलता': 'chalta', 'चलती': 'chalti',
  'चला': 'chala', 'चली': 'chali', 'चले': 'chale',
  'बोल': 'bol', 'बोलो': 'bolo', 'बोलना': 'bolna', 'बोलेंगे': 'bolenge', 'बोलते': 'bolte', 'बोलता': 'bolta', 'बोलती': 'bolti',
  'बोला': 'bola', 'बोली': 'boli', 'बोले': 'bole', 'बोलदो': 'boldo',
  'बता': 'bata', 'बताओ': 'batao', 'बताना': 'bataana', 'बताएंगे': 'bataayenge', 'बताते': 'bataate', 'बताता': 'bataata', 'बताती': 'bataati',
  'बताया': 'bataya', 'बताई': 'bataayi', 'बताए': 'bataaye', 'बतादो': 'batado',
  'देख': 'dekh', 'देखो': 'dekho', 'देखना': 'dekhna', 'देखेंगे': 'dekhenge', 'देखते': 'dekhte', 'देखता': 'dekhta', 'देखती': 'dekhti',
  'देखा': 'dekha', 'देखी': 'dekhi', 'देखे': 'dekhe', 'देखलो': 'dekhlo',
  'सुन': 'sun', 'सुनो': 'suno', 'सुनना': 'sunna', 'सुनेंगे': 'sunenge', 'सुनते': 'sunte', 'सुनता': 'sunta', 'सुनती': 'sunti',
  'सुना': 'suna', 'सुनी': 'suni', 'सुने': 'sune', 'सुनलो': 'sunlo', 'सुनाओ': 'sunao',
  'सोच': 'soch', 'सोचो': 'socho', 'सोचना': 'sochna', 'सोचेंगे': 'sochenge', 'सोचते': 'sochte', 'सोचता': 'sochta', 'सोचती': 'sochti',
  'सोचा': 'socha', 'सोची': 'sochi', 'सोचे': 'soche',
  'समझ': 'samajh', 'समझो': 'samjho', 'समझना': 'samjhna', 'समझेंगे': 'samjhenge', 'समझते': 'samjhte', 'समझता': 'samjhta', 'समझती': 'samjhti',
  'समझा': 'samjha', 'समझी': 'samjhi', 'समझे': 'samjhe',
  'रह': 'rah', 'रहो': 'raho', 'रहना': 'rahna', 'रहेंगे': 'rahenge', 'रहते': 'rahte', 'रहता': 'rahta', 'रहती': 'rahti',
  'रहा': 'raha', 'रही': 'rahi', 'रहे': 'rahe',
  'लग': 'lag', 'लगो': 'lago', 'लगना': 'lagna', 'लगेंगे': 'lagenge', 'लगते': 'lagte', 'लगता': 'lagta', 'लगती': 'lagti',
  'लगा': 'laga', 'लगी': 'lagi', 'लगे': 'lage',
  'बैठ': 'baith', 'बैठो': 'baitho', 'बैठना': 'baithna', 'बैठेंगे': 'baithenge', 'बैठते': 'baithte', 'बैठता': 'baithta', 'बैठती': 'baithti',
  'बैठा': 'baitha', 'बैठी': 'baithi', 'बैठे': 'baithe',
  'उठ': 'uth', 'उठो': 'utho', 'उठना': 'uthna', 'उठेंगे': 'uthenge', 'उठते': 'uthte', 'उठता': 'uthta', 'उठती': 'uthti',
  'उठा': 'utha', 'उठी': 'uthi', 'उठे': 'uthe',
  'रुक': 'ruk', 'रुको': 'ruko', 'रुकना': 'rukna', 'रुकेंगे': 'rukenge', 'रुकते': 'rukte', 'रुकता': 'rukta', 'रुकती': 'rukti',
  'रुका': 'ruka', 'रुकी': 'ruki', 'रुके': 'ruke',
  'मिल': 'mil', 'मिलो': 'milo', 'मिलना': 'milna', 'मिलेंगे': 'milenge', 'मिलते': 'milte', 'मिलता': 'milta', 'मिलती': 'milti',
  'मिला': 'mila', 'मिली': 'mili', 'मिले': 'mile',
  'हुआ': 'hua', 'हुई': 'hui', 'हुए': 'hue', 'होने': 'hone',

  // Time & Days
  'कल': 'kal', 'आज': 'aaj', 'परसों': 'parson', 'अभी': 'abhi', 'बाद': 'baad',
  'पहले': 'pehle', 'समय': 'samay', 'टाइम': 'time', 'काम': 'kaam',
  'सुबह': 'subah', 'दोपहर': 'dopahar', 'शाम': 'shaam', 'रात': 'raat',
  'हफ्ता': 'hafta', 'हफ्ते': 'hafte', 'महीना': 'mahina', 'महीने': 'mahine', 'साल': 'saal',
  'सोमवार': 'somwar', 'मंगलवार': 'mangalwar', 'बुधवार': 'budhwar', 'गुरुवार': 'guruwar',
  'शुक्रवार': 'shukrawar', 'शनिवार': 'shaniwar', 'रविवार': 'ravivar',

  // Numbers & Quantities
  'एक': 'ek', 'दो': 'do', 'तीन': 'teen', 'चार': 'chaar', 'पांच': 'paanch',
  'छह': 'chhah', 'सात': 'saat', 'आठ': 'aath', 'नौ': 'nau', 'दस': 'das',
  'सौ': 'sau', 'हजार': 'hazaar', 'लाख': 'lakh', 'करोड़': 'crore',
  'सब': 'sab', 'कुछ': 'kuch', 'कोई': 'koi', 'दोनों': 'dono', 'तीनों': 'teeno', 'लोग': 'log', 'बंद': 'band',
  'चालू': 'chalu', 'शुरू': 'shuru', 'खत्म': 'khatam', 'पूरा': 'poora',

  // Courtesy & Salutations
  'प्लीज': 'please', 'थैंक्यू': 'thank you', 'थैंक्स': 'thanks', 'सॉरी': 'sorry',
  'नमस्ते': 'namaste', 'शुक्रिया': 'shukriya', 'धन्यवाद': 'dhanyawad', 'अलविदा': 'alvida',

  // ⚡ Everyday English Loanwords spoken in conversational Hinglish
  'ओके': 'ok', 'ओकेय': 'okay', 'ओक': 'ok',
  'हाय': 'hi', 'हेलो': 'hello', 'बाय': 'bye', 'टाटा': 'tata',
  'यस': 'yes', 'नो': 'no', 'नाइस': 'nice', 'कूल': 'cool', 'सुपर': 'super',
  'ग्रेट': 'great', 'परफेक्ट': 'perfect', 'ब्रो': 'bro', 'डूड': 'dude', 'गाइस': 'guys',
  'ट्राई': 'try', 'इंग्लिश': 'english', 'वेल': 'well', 'प्रैक्टिस': 'practice',
  'ऑफिस': 'office', 'कॉल': 'call', 'मीटिंग': 'meeting', 'प्रोजेक्ट': 'project',
  'प्रॉब्लम': 'problem', 'इश्यू': 'issue', 'सॉल्यूशन': 'solution', 'चेक': 'check',
  'मैसेज': 'message', 'ईमेल': 'email', 'मेल': 'mail', 'सेंड': 'send', 'रिप्लाई': 'reply',
  'रिसीव': 'receive', 'लिंक': 'link', 'स्क्रीन': 'screen', 'शेयर': 'share',
  'कोड': 'code', 'कोडिंग': 'coding', 'बग': 'bug', 'एरर': 'error', 'टेस्ट': 'test',
  'टेस्टिंग': 'testing', 'फाइल': 'file', 'फोल्डर': 'folder', 'डेटा': 'data',
  'सर्वर': 'server', 'क्लाउड': 'cloud', 'लैपटॉप': 'laptop', 'कंप्यूटर': 'computer',
  'सिस्टम': 'system', 'इंटरनेट': 'internet', 'नेटवर्क': 'network', 'वाईफाई': 'wifi',
  'ऑनलाइन': 'online', 'ऑफलाइन': 'offline', 'पासवर्ड': 'password', 'लॉगिन': 'login',
  'लॉगआउट': 'logout', 'साइनअप': 'signup', 'अकाउंट': 'account', 'आईडी': 'ID',
  'नंबर': 'number', 'ऐप': 'app', 'वेबसाइट': 'website', 'पोर्टल': 'portal',
  'डिप्लॉय': 'deploy', 'अपडेट': 'update', 'अपग्रेड': 'upgrade', 'डाउनलोड': 'download',
  'अपलोड': 'upload', 'ब्रांच': 'branch', 'कमिट': 'commit', 'मर्ज': 'merge',
  'स्टार्ट': 'start', 'स्टॉप': 'stop', 'वेट': 'wait', 'डन': 'done', 'रेडी': 'ready',
  'क्लियर': 'clear', 'श्योर': 'sure', 'कैंसिल': 'cancel', 'कन्फर्म': 'confirm',
  'सॉल्व': 'solve', 'फिक्स': 'fix', 'सेव': 'save', 'डिलीट': 'delete', 'रिमूव': 'remove',
  'एडिट': 'edit', 'कॉपी': 'copy', 'पेस्ट': 'paste', 'सर्च': 'search', 'ओपन': 'open',
  'क्लोज': 'close', 'व्यू': 'view', 'शो': 'show', 'हाईड': 'hide', 'नेक्स्ट': 'next',
  'बैक': 'back', 'बैकस्पेस': 'backspace', 'अंडू': 'undo', 'रीडू': 'redo',
  'बॉस': 'boss', 'क्लाइंट': 'client', 'टीम': 'team', 'लीड': 'lead', 'मैनेजर': 'manager',
  'मेंबर': 'member', 'पार्टनर': 'partner', 'यूजर': 'user', 'कस्टमर': 'customer',
  'फ्रेंड': 'friend', 'फैमिली': 'family',
  'बिजी': 'busy', 'फ्री': 'free', 'लेट': 'late', 'फास्ट': 'fast', 'स्लो': 'slow',
  'इंपॉर्टेंट': 'important', 'अर्जेंट': 'urgent', 'क्रिटिकल': 'critical',
  'इजी': 'easy', 'हार्ड': 'hard', 'सिंपल': 'simple', 'कॉम्प्लेक्स': 'complex',
  'राइट': 'right', 'रॉन्ग': 'wrong', 'ट्रू': 'true', 'फॉल्स': 'false',
  'एक्चुअली': 'actually', 'बेसिकली': 'basically', 'ऑब्वियसली': 'obviously',
  'डेफिनेटली': 'definitely', 'सीरियसली': 'seriously', 'लिटरली': 'literally',
  'फाइनली': 'finally', 'पर्सनली': 'personally', 'जनरली': 'generally',
  // Family & Relationships
  'मम्मी': 'mummy', 'पापा': 'papa', 'माता': 'mata', 'पिता': 'pita',
  'भैया': 'bhaiya', 'दीदी': 'didi', 'बहन': 'behan', 'भाभी': 'bhabhi',
  'चाचा': 'chacha', 'चाची': 'chachi', 'मामा': 'mama', 'मामी': 'mami',
  'दादा': 'dada', 'दादी': 'dadi', 'नाना': 'nana', 'नानी': 'nani',
  'बेटा': 'beta', 'बेटी': 'beti', 'बच्चा': 'baccha', 'बच्ची': 'bacchi', 'बच्चे': 'bacche',
  'पति': 'pati', 'पत्नी': 'patni', 'सास': 'saas', 'ससुर': 'sasur',

  // Food, Dining & Daily Life
  'खाना': 'khaana', 'चाय': 'chai', 'कॉफ़ी': 'coffee', 'कॉफी': 'coffee',
  'दूध': 'doodh', 'रोटी': 'roti', 'चावल': 'chawal', 'दाल': 'daal', 'सब्जी': 'sabji', 'सब्ज़ी': 'sabzi',
  'नाश्ता': 'nashta', 'लंच': 'lunch', 'डिनर': 'dinner', 'भूख': 'bhookh', 'प्यास': 'pyaas',
  'मीठा': 'meetha', 'तीखा': 'teekha', 'नमक': 'namak', 'चीनी': 'cheeni',
  'होटल': 'hotel', 'रेस्टोरेंट': 'restaurant', 'ऑर्डर': 'order',

  // Places, Home & Everyday Objects
  'दुकान': 'dukaan', 'बाजार': 'bazaar', 'मार्केट': 'market', 'स्टेशन': 'station',
  'गली': 'gali', 'कमरा': 'kamra', 'दरवाजा': 'darwaza', 'दरवाज़ा': 'darwaza',
  'खिड़की': 'khidki', 'दीवार': 'deewar', 'छत': 'chhat', 'जमीन': 'zameen', 'ज़मीन': 'zameen',
  'कपड़ा': 'kapda', 'कपड़े': 'kapde', 'जूते': 'joote', 'चप्पल': 'chappal', 'बैग': 'bag',

  // Emotions, Mind & Character
  'उदास': 'udaas', 'रोना': 'rona', 'हंसना': 'hasna', 'हँसना': 'hasna', 'हंसी': 'hansi',
  'मजाक': 'mazaak', 'मज़ाक': 'mazaak', 'मस्ती': 'masti', 'मजा': 'maza', 'मज़ा': 'maza', 'मजे': 'maze', 'मज़े': 'maze',
  'डर': 'dar', 'चिंता': 'chinta', 'शांति': 'shanti', 'सुकून': 'sukoon',
  'होशियार': 'hoshiyar', 'चालाक': 'chaalaak', 'बेवकूफ': 'bewakoof', 'पागल': 'paagal',
  'सीधा': 'seedha', 'भोला': 'bhola', 'ईमानदार': 'imaandaar', 'सच्चा': 'sachha',
  'सच': 'sach', 'झूठ': 'jhooth', 'झूठा': 'jhootha', 'धोखा': 'dhokha',

  // Directions & Weather
  'ऊपर': 'upar', 'नीचे': 'neeche', 'आगे': 'aage', 'पीछे': 'peeche',
  'दाएं': 'daayein', 'दाएँ': 'daayein', 'बाएं': 'baayein', 'बाएँ': 'baayein',
  'सीधे': 'seedhe', 'अंदर': 'andar', 'बाहर': 'baahar', 'दूर': 'door', 'पास': 'paas', 'नजदीक': 'nazdeek',
  'मौसम': 'mausam', 'बारिश': 'baarish', 'सर्दी': 'sardi', 'गर्मी': 'garmi', 'ठंड': 'thand', 'तूफान': 'toofan',

  // Extended Numbers & Fractions
  'ग्यारह': 'gyarah', 'बारह': 'baarah', 'तेरह': 'terah', 'चौदह': 'chaudah',
  'पंद्रह': 'pandrah', 'सोलह': 'solah', 'सत्रह': 'satrah', 'अठारह': 'athaarah',
  'उन्नीस': 'unnees', 'बीस': 'bees', 'पच्चीस': 'pacchees', 'तीस': 'tees',
  'चालीस': 'chalees', 'पचास': 'pachaas', 'साठ': 'saath', 'सत्तर': 'sattar',
  'अस्सी': 'assi', 'नब्बे': 'nabbe', 'आधा': 'aadha', 'पौना': 'pauna',
  'सवा': 'sawa', 'डेढ़': 'dedh', 'ढाई': 'dhaai',

  // Extended Verbs (Actions)
  'सो': 'so', 'सोओ': 'so-o', 'सोना': 'sona', 'सोया': 'soya', 'सोई': 'soyi', 'सोए': 'soye',
  'जाग': 'jaag', 'जागो': 'jaago', 'जागना': 'jaagna', 'जागा': 'jaaga',
  'भाग': 'bhaag', 'भागो': 'bhaago', 'भागना': 'bhaagna', 'भागा': 'bhaaga', 'भागी': 'bhaagi', 'भागे': 'bhaage',
  'दौड़': 'daud', 'दौड़ो': 'daudo', 'दौड़ना': 'daudna', 'दौड़ा': 'dauda',
  'पकड़': 'pakad', 'पकड़ो': 'pakado', 'पकड़ना': 'pakadna', 'पकड़ा': 'pakda', 'पकड़ी': 'pakdi', 'पकड़े': 'pakde',
  'छोड़': 'chhod', 'छोड़ो': 'chhodo', 'छोड़ना': 'chhodna', 'छोड़ा': 'chhoda', 'छोड़ी': 'chhodi', 'छोड़े': 'chhode',
  'पहुंच': 'pahunch', 'पहुंचो': 'pahuncho', 'पहुंचना': 'pahunchna', 'पहुंचा': 'pahuncha', 'पहुंची': 'pahunchi', 'पहुंचे': 'pahunche',
  'दिखा': 'dikha', 'दिखाओ': 'dikhao', 'दिखाना': 'dikhaana', 'दिखाया': 'dikhaya', 'दिखाई': 'dikhaayi', 'दिखाए': 'dikhaaye',
  'सिखा': 'sikha', 'सिखाओ': 'sikhao', 'सिखाना': 'sikhaana', 'सिखाया': 'sikhaya',
  'पढ़': 'padh', 'पढ़ो': 'padho', 'पढ़ना': 'padhna', 'पढ़ा': 'padha', 'पढ़ी': 'padhi', 'पढ़े': 'padhe',
  'लिख': 'likh', 'लिखो': 'likho', 'लिखना': 'likhna', 'लिखा': 'likha', 'लिखी': 'likhi', 'लिखे': 'likhe',
  'खरीद': 'khareed', 'खरीदो': 'khareedo', 'खरीदना': 'khareedna', 'खरीदा': 'khareeda',
  'बेच': 'bech', 'बेचो': 'becho', 'बेचना': 'bechna', 'बेचा': 'becha',
  'बचा': 'bacha', 'बचाओ': 'bachao', 'बचाना': 'bachaana', 'बचाया': 'bachaya',
  'जीत': 'jeet', 'जीतो': 'jeeto', 'जीतना': 'jeetna', 'जीता': 'jeeta',
  'हार': 'haar', 'हारो': 'haaro', 'हारना': 'haarna', 'हारा': 'haara',
  'खो': 'kho', 'खोना': 'khona', 'खोया': 'khoya', 'खोई': 'khoyi', 'खोए': 'khoye',
  'पा': 'paa', 'पाना': 'paana', 'पाया': 'paaya', 'पाई': 'paayi', 'पाए': 'paaye',

  // Tech, Apps & Digital Platform Loanwords
  'ब्राउज़र': 'browser', 'ब्राउजर': 'browser', 'सॉफ्टवेयर': 'software', 'हार्डवेयर': 'hardware',
  'बटन': 'button', 'माउस': 'mouse', 'कीबोर्ड': 'keyboard', 'मॉनिटर': 'monitor',
  'कैमरा': 'camera', 'माइक': 'mic', 'स्पीकर': 'speaker', 'हेडफोन': 'headphone',
  'गूगल': 'google', 'यूट्यूब': 'youtube', 'व्हाट्सएप': 'whatsapp', 'व्हाट्सऐप': 'whatsapp',
  'इंस्टाग्राम': 'instagram', 'ट्विटर': 'twitter', 'फेसबुक': 'facebook', 'टेलीग्राम': 'telegram',
  'पीडीएफ': 'pdf', 'डॉक्यूमेंट': 'document', 'शीट': 'sheet', 'स्लाइड': 'slide',
  'क्लिप': 'clip', 'टैब': 'tab', 'विंडो': 'window', 'डेस्कटॉप': 'desktop',
  'नोटिफिकेशन': 'notification', 'सेटिंग': 'setting', 'सेटिंग्स': 'settings',
  'प्रोफाइल': 'profile', 'स्टेटस': 'status', 'कंटेंट': 'content', 'फीचर': 'feature',
  'फीचर्स': 'features', 'वर्जन': 'version', 'क्लिक': 'click', 'टैप': 'tap',
  'प्रेस': 'press', 'टाइप': 'type', 'टाइपिंग': 'typing', 'इनपुट': 'input', 'आउटपुट': 'output',
  'रिजल्ट': 'result', 'रिजल्ट्स': 'results', 'स्पीड': 'speed', 'लेवल': 'level',
  'क्वालिटी': 'quality', 'ऑप्शन': 'option', 'ऑप्शन्स': 'options',

  // Conversational Slang & Fillers
  'टाइमपास': 'timepass', 'चिल': 'chill', 'स्यापा': 'syaapa', 'तमाशा': 'tamasha',
  'नाटक': 'naatak', 'नौटंकी': 'nautanki', 'झमेला': 'jhamela', 'गोलमाल': 'golmaal',

  // Daily Life & Travel
  'कार': 'car', 'बाइक': 'bike', 'ट्रैफिक': 'traffic', 'रोड': 'road', 'बस': 'bus',
  'ट्रेन': 'train', 'फ्लाइट': 'flight', 'टिकट': 'ticket',
  'बिल': 'bill', 'कैश': 'cash', 'कार्ड': 'card', 'पेमेंट': 'payment',
  'गेम': 'game', 'म्यूजिक': 'music', 'वीडियो': 'video', 'मूवी': 'movie',
  'फोटो': 'photo', 'पिक': 'pic', 'पोस्ट': 'post', 'स्टोरी': 'story', 'चैट': 'chat',
  'ग्रुप': 'group', 'ऑडियो': 'audio', 'वॉइस': 'voice', 'नोट': 'note',

  // Keyboard Keys (lowercase base forms; uppercase shortcut combos handled in SHORTCUT_PHRASES)
  'एज': 'edge', 'विंडोज': 'windows',
  'कंट्रोल': 'control', 'ऑल्ट': 'alt', 'शिफ्ट': 'shift', 'स्पेस': 'space',
  'एंटर': 'enter', 'डिलीट': 'delete', 'एस्केप': 'esc', 'मिनी': 'mini',
  'जी': 'ji'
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
const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const PUNCT_EDGE_RE = /^([.,/#!$%^&*;:{}=\-_`~()[\]"'“”‘’।॥]+)|([.,/#!$%^&*;:{}=\-_`~()[\]"'“”‘’।॥]+)$/g;

/**
 * Phonetic Transliteration Algorithm for a single Devanagari word
 */
export function transliterateDevanagariWord(word, customDict = {}) {
  if (!word) return '';
  const normalizedWord = word.normalize('NFC');
  const trimmed = normalizedWord.trim();
  if (!trimmed) return '';

  const leadingMatch = trimmed.match(/^([.,/#!$%^&*;:{}=\-_`~()[\]"'“”‘’।॥]+)/);
  const trailingMatch = trimmed.match(/([.,/#!$%^&*;:{}=\-_`~()[\]"'“”‘’।॥]+)$/);
  const leading = leadingMatch ? leadingMatch[0] : '';
  const trailing = trailingMatch && trailingMatch[0].length < trimmed.length ? trailingMatch[0] : '';
  const coreWord = trimmed.replace(PUNCT_EDGE_RE, '').normalize('NFC');

  if (!coreWord) {
    return trimmed.replace(/॥/g, '.').replace(/।/g, '.');
  }

  const normalizedTrailing = trailing.replace(/॥/g, '.').replace(/।/g, '.');

  // Check custom vocabulary overrides first (preserving user casing!), then default dictionary
  if (customDict && hasOwn(customDict, coreWord)) {
    return leading + customDict[coreWord] + normalizedTrailing;
  }
  if (hasOwn(DEFAULT_HINGLISH_DICTIONARY, coreWord)) {
    return leading + DEFAULT_HINGLISH_DICTIONARY[coreWord] + normalizedTrailing;
  }

  let result = '';
  const len = coreWord.length;

  for (let i = 0; i < len; i++) {
    const ch = coreWord[i];
    const nextCh = i + 1 < len ? coreWord[i + 1] : null;

    // Combine base consonant/letter + nukta when input isn't precomposed
    if (nextCh === '़' && hasOwn(CONSONANTS, ch + nextCh)) {
      const c = CONSONANTS[ch + nextCh];
      const afterNukta = i + 2 < len ? coreWord[i + 2] : null;
      if (afterNukta === HALANT) {
        result += c;
        i += 2;
      } else if (afterNukta && hasOwn(MATRAS, afterNukta)) {
        result += c + MATRAS[afterNukta];
        i += 2;
      } else {
        const isEnd = (i + 1 === len - 1) || (i + 1 === len - 2 && (afterNukta === 'ं' || afterNukta === 'ँ'));
        result += isEnd ? c : c + 'a';
        i++;
      }
      continue;
    }

    // 1. Independent Vowels
    if (hasOwn(VOWELS, ch)) {
      result += VOWELS[ch];
      continue;
    }

    // 2. Consonants
    if (hasOwn(CONSONANTS, ch)) {
      const c = CONSONANTS[ch];
      // Check if followed by halant (virama)
      if (nextCh === HALANT) {
        result += c;
        i++; // skip halant
      } else if (nextCh && hasOwn(MATRAS, nextCh)) {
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
    if (hasOwn(SPECIALS, ch)) {
      result += SPECIALS[ch];
      continue;
    }

    // 4. Fallback (Punctuation, English alphanumeric characters, digits, etc.)
    result += ch === '।' || ch === '॥' ? '.' : ch;
  }

  return leading + result + normalizedTrailing;
}

const SHORTCUT_PHRASES = [
  // Multi-key keyboard shortcuts spoken in Hindi (keeps single letters out of normal Hindi sentences!)
  { pattern: /(?:विंडोज|विंडो)\s*(?:\+|\s*प्लस\s*)?\s*(?:एच|एज|h)(?=$|[\s.,!?;:।॥])/gi, replace: 'Windows+H' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*ऑल्ट\s*(?:\+|\s*प्लस\s*)?\s*(?:बी|b)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+Alt+B' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*शिफ्ट\s*(?:\+|\s*प्लस\s*)?\s*(?:टी|t)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+Shift+T' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:एच|एज|h)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+H' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:ए|a)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+A' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:सी|c)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+C' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:एफ|f)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+F' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:के|k)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+K' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:एन|n)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+N' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:पी|p)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+P' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:एस|s)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+S' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:टी|t)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+T' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:वी|v)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+V' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:डब्ल्यू|w)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+W' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:एक्स|x)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+X' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:वाई|y)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+Y' },
  { pattern: /कंट्रोल\s*(?:\+|\s*प्लस\s*)?\s*(?:जेड|z)(?=$|[\s.,!?;:।॥])/gi, replace: 'Ctrl+Z' },
  { pattern: /ऑल्ट\s*(?:\+|\s*प्लस\s*)?\s*(?:एफ\s*४|एफ\s*4|एफ\s*चार)(?=$|[\s.,!?;:।॥])/gi, replace: 'Alt+F4' },
  { pattern: /ऑल्ट\s*(?:\+|\s*प्लस\s*)?\s*(?:टैब|tab)(?=$|[\s.,!?;:।॥])/gi, replace: 'Alt+Tab' },
];

/**
 * Full Sentence Transliteration with code-switching preservation
 */
export function devanagariToHinglish(text, customDict = {}) {
  if (!text) return '';

  let normalized = text.normalize('NFC');
  for (const { pattern, replace } of SHORTCUT_PHRASES) {
    normalized = normalized.replace(pattern, replace);
  }

  // Separate Latin <-> Devanagari and digit <-> Devanagari boundaries before tokenizing
  normalized = splitScriptBoundaries(normalized);

  // Split into tokens preserving whitespaces and punctuation (including Devanagari danda)
  const tokens = normalized.split(/(\s+|[.,!?;:।॥"'()[\]{}]+)/);

  const transliterated = tokens.map(token => {
    if (!token || /^\s+$/.test(token)) {
      return token;
    }
    if (/^[.,!?;:।॥"'()[\]{}]+$/.test(token)) {
      return token.replace(/॥/g, '.').replace(/।/g, '.');
    }
    // If token has Devanagari characters
    if (/[\u0900-\u097F]/.test(token)) {
      const leadingMatch = token.match(/^([.,/#!$%^&*;:{}=\-_`~()[\]"'“”‘’।॥]+)/);
      const trailingMatch = token.match(/([.,/#!$%^&*;:{}=\-_`~()[\]"'“”‘’।॥]+)$/);
      const leading = leadingMatch ? leadingMatch[0] : '';
      const trailing = trailingMatch && trailingMatch[0].length < token.length ? trailingMatch[0] : '';
      const core = token.replace(PUNCT_EDGE_RE, '').normalize('NFC');
      if (core) {
        const splitDevanagari = splitGluedDevanagariToken(core, DEFAULT_HINGLISH_DICTIONARY, customDict);
        if (splitDevanagari.includes(' ')) {
          const normTrail = trailing.replace(/॥/g, '.').replace(/।/g, '.');
          const joined = splitDevanagari
            .split(' ')
            .map(part => transliterateDevanagariWord(part, customDict))
            .join(' ');
          return leading + joined + normTrail;
        }
      }
      return transliterateDevanagariWord(token, customDict);
    }
    // Already Latin / English word
    return token;
  }).join('');

  return separateHinglishWords(transliterated, DEFAULT_HINGLISH_DICTIONARY);
}

/**
 * Extracts word-level pairings between Devanagari tokens and their generated Hinglish representations.
 * Crucial for the Zero-Friction Automatic Learning Engine.
 */
export function getWordAlignments(devanagariText, customDict = {}) {
  if (!devanagariText) return [];
  const words = devanagariText.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  return words.map(devWord => {
    const cleanDev = devWord.replace(PUNCT_EDGE_RE, '');
    const hingWord = transliterateDevanagariWord(cleanDev, customDict);
    return {
      dev: cleanDev,
      rawDev: devWord,
      hing: hingWord
    };
  }).filter(item => item.dev.length > 0);
}

/**
 * Checks whether an utterance is a voice backspace/undo command.
 * Returns true if the spoken phrase solely requests erasing the last word.
 */
export function isVoiceBackspaceCommand(text) {
  if (!text) return false;
  const cleaned = text
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:।॥"'()[\]{}]/g, '')
    .trim();
  return [
    'backspace',
    'बैकस्पेस',
    'hatao',
    'हटाओ',
    'pichhla shabd hatao',
    'पिछला शब्द हटाओ',
    'last word hatao'
  ].includes(cleaned);
}

/**
 * Removes the last word from a text string (used in undo / backspace utilities)
 */
export function popLastWord(text) {
  if (!text || !text.trim()) return '';
  const trimmed = text.trim();
  const lastSpaceIndex = trimmed.lastIndexOf(' ');
  if (lastSpaceIndex === -1) return '';
  return trimmed.substring(0, lastSpaceIndex).trim();
}
