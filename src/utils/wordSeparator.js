/**
 * Automatic English / Hindi Word Separation Intelligence Engine.
 * Detects script boundaries, fused Hindi verb/postposition compounds, and
 * glued English+Hindi code-switched tokens so words stay cleanly separated
 * without breaking valid single English or Hindi words.
 */

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

// Explicit Devanagari fused-compound splits (common ASR merges)
const DEVANAGARI_FUSED_MAP = {
  'होसकता': 'हो सकता', 'होसकती': 'हो सकती', 'होसकते': 'हो सकते', 'होसके': 'हो सके',
  'होगया': 'हो गया', 'होगई': 'हो गई', 'होगए': 'हो गए',
  'होचुका': 'हो चुका', 'होचुकी': 'हो चुकी', 'होचुके': 'हो चुके',
  'होरहा': 'हो रहा', 'होरही': 'हो रही', 'होरहे': 'हो रहे',
  'कररहा': 'कर रहा', 'कररही': 'कर रही', 'कररहे': 'कर रहे',
  'जारहा': 'जा रहा', 'जारही': 'जा रही', 'जारहे': 'जा रहे',
  'आरहा': 'आ रहा', 'आरही': 'आ रही', 'आरहे': 'आ रहे',
  'करसकता': 'कर सकता', 'करसकती': 'कर सकती', 'करसकते': 'कर सकते',
  'करपाया': 'कर पाया', 'करपाई': 'कर पाई', 'करपाए': 'कर पाए',
  'करचुका': 'कर चुका', 'करचुकी': 'कर चुकी', 'करचुके': 'कर चुके',
  'करदिया': 'कर दिया', 'करदो': 'कर दो', 'करदेना': 'कर देना',
  'मिलगया': 'मिल गया', 'मिलगई': 'मिल गई', 'मिलगए': 'मिल गए',
  'मिलजाए': 'मिल जाए', 'मिलजाएगा': 'मिल जाएगा', 'मिलजाएंगे': 'मिल जाएंगे',
  'चलागया': 'चला गया', 'चलीगई': 'चली गई', 'चलेगए': 'चले गए', 'चलेजाओ': 'चले जाओ',
  'बनगया': 'बन गया', 'बनगई': 'बन गई', 'बनगए': 'बन गए', 'बनजाएगा': 'बन जाएगा',
  'देदिया': 'दे दिया', 'देदो': 'दे दो', 'देदी': 'दे दी', 'देदिए': 'दे दिए', 'देदेना': 'दे देना',
  'लेलिया': 'ले लिया', 'लेलो': 'ले लो', 'लेली': 'ले ली', 'लेलिए': 'ले लिए', 'लेलेना': 'ले लेना',
  'खालिया': 'खा लिया', 'खालो': 'खा लो', 'पीलिया': 'पी लिया', 'पीलो': 'पी लो',
  'देखलिया': 'देख लिया', 'देखलो': 'देख लो', 'सुनलिया': 'सुन लिया', 'सुनलो': 'सुन लो',
  'समझगया': 'समझ गया', 'समझगई': 'समझ गई', 'समझगए': 'समझ गए',
  'समझआया': 'समझ आया', 'समझआई': 'समझ आई', 'समझआए': 'समझ आए',
  'भूलगया': 'भूल गया', 'भूलगई': 'भूल गई', 'भूलगए': 'भूल गए',
  'कहदिया': 'कह दिया', 'कहदो': 'कह दो', 'रखदिया': 'रख दिया', 'रखदो': 'रख दो',
  'भेजदिया': 'भेज दिया', 'भेजदो': 'भेज दो', 'छोड़दिया': 'छोड़ दिया', 'छोड़दो': 'छोड़ दो',
  'खोलदिया': 'खोल दिया', 'खोलदो': 'खोल दो', 'तोड़दिया': 'तोड़ दिया',
  'बनादिया': 'बना दिया', 'बचादिया': 'बचा दिया',
  'पढ़लिया': 'पढ़ लिया', 'लिखलिया': 'लिख लिया', 'सोचलिया': 'सोच लिया',
  'मानलिया': 'मान लिया', 'जानलिया': 'जान लिया',
  'रुकजाओ': 'रुक जाओ', 'बैठजाओ': 'बैठ जाओ', 'उठजाओ': 'उठ जाओ', 'सोजाओ': 'सो जाओ',
  'आजाएगा': 'आ जाएगा', 'आजाएगी': 'आ जाएगी', 'आजाएंगे': 'आ जाएंगे',
  'जानेदो': 'जाने दो', 'रहनेदो': 'रहने दो', 'होनेदो': 'होने दो', 'आनेदो': 'आने दो',
  'करनेदो': 'करने दो', 'बोलनेदो': 'बोलने दो', 'खानेदो': 'खाने दो', 'पीनेदो': 'पीने दो',
  'पताचला': 'पता चला', 'चलपड़ा': 'चल पड़ा', 'गिरपड़ा': 'गिर पड़ा',
  'आगया': 'आ गया', 'आगई': 'आ गई', 'आगए': 'आ गए',
  'जाचुका': 'जा चुका', 'जाचुकी': 'जा चुकी', 'जाचुके': 'जा चुके',
  'सबकुछ': 'सब कुछ', 'कुछनहीं': 'कुछ नहीं', 'क्योंनहीं': 'क्यों नहीं',
  'मुझेभी': 'मुझे भी', 'तुझेभी': 'तुझे भी', 'उसेभी': 'उसे भी', 'हमेंभी': 'हमें भी',
  'तुम्हेंभी': 'तुम्हें भी', 'उनकोभी': 'उनको भी', 'इसकोभी': 'इसको भी',
  'तुम्हेंतो': 'तुम्हें तो', 'मुझेतो': 'मुझे तो', 'वहीतो': 'वही तो', 'यहीतो': 'यही तो',
  'ओकेभाई': 'ओके भाई', 'सॉरीयार': 'सॉरी यार', 'थैंक्सभाई': 'थैंक्स भाई',
  'ब्रोमैं': 'ब्रो मैं', 'ब्रोतुम': 'ब्रो तुम'
};

// High-frequency Devanagari trailing glue tokens (postpositions, auxiliaries, verbs, vocatives)
const DEV_GLUE_SUFFIXES = [
  'सकता', 'सकती', 'सकते', 'चुका', 'चुकी', 'चुके', 'करना', 'करते', 'करती', 'करता',
  'करो', 'करके', 'करदो', 'दिया', 'लिया', 'गया', 'गई', 'गए', 'रहा', 'रही', 'रहे',
  'नहीं', 'भेजो', 'भेज', 'बताओ', 'बोलो', 'देखो', 'सुनो', 'रुको', 'वाला', 'वाली', 'वाले',
  'भाई', 'यार', 'ब्रो', 'में', 'पर', 'पे', 'को', 'का', 'की', 'के', 'से', 'ने',
  'भी', 'ही', 'तो', 'है', 'हैं', 'था', 'थी', 'थे', 'हो', 'कर', 'दो', 'लो', 'जा',
  'मत', 'जी', 'ना'
];

// Explicit Romanized fused Hinglish compounds
const ROMAN_FUSED_MAP = {
  hosakta: 'ho sakta', hosakti: 'ho sakti', hosakte: 'ho sakte', hosake: 'ho sake',
  hogaya: 'ho gaya', hogayi: 'ho gayi', hogaye: 'ho gaye',
  hochuka: 'ho chuka', hochuki: 'ho chuki', hochuke: 'ho chuke',
  horaha: 'ho raha', horahi: 'ho rahi', horahe: 'ho rahe',
  karraha: 'kar raha', karrha: 'kar raha', karrahi: 'kar rahi', karrahe: 'kar rahe',
  jaaraha: 'jaa raha', jaarahi: 'jaa rahi', jaarahe: 'jaa rahe',
  aaraha: 'aa raha', aarahi: 'aa rahi', aarahe: 'aa rahe',
  karsakta: 'kar sakta', karsakti: 'kar sakti', karsakte: 'kar sakte',
  karpaaya: 'kar paaya', karpaayi: 'kar paayi', karpaaye: 'kar paaye',
  karchuka: 'kar chuka', karchuki: 'kar chuki', karchuke: 'kar chuke',
  kardiya: 'kar diya', kardo: 'kar do', kardena: 'kar dena',
  milgaya: 'mil gaya', milgayi: 'mil gayi', milgaye: 'mil gaye',
  dediya: 'de diya', dedo: 'de do', dedena: 'de dena',
  leliya: 'le liya', lelo: 'le lo', lelena: 'le lena',
  dekhliya: 'dekh liya', dekhlo: 'dekh lo', sunliya: 'sun liya', sunlo: 'sun lo',
  samajhgaya: 'samajh gaya', samajhgayi: 'samajh gayi', samajhgaye: 'samajh gaye',
  samjhgaya: 'samajh gaya', bhoolgaya: 'bhool gaya', bhoolgayi: 'bhool gayi',
  bhejdiya: 'bhej diya', bhejdo: 'bhej do', rakhdiya: 'rakh diya', rakhdo: 'rakh do',
  chhoddiya: 'chhod diya', chhoddo: 'chhod do', kholdiya: 'khol diya', kholdo: 'khol do',
  jaanedo: 'jaane do', rahnedo: 'rahne do', honedo: 'hone do', aanedo: 'aane do',
  karnedo: 'karne do', bolnedo: 'bolne do',
  patachala: 'pata chala', aagaya: 'aa gaya', aagayi: 'aa gayi', aagaye: 'aa gaye',
  chalagaya: 'chala gaya', chaligayi: 'chali gayi', chalegaye: 'chale gaye',
  bangaya: 'ban gaya', bangayi: 'ban gayi', bangaye: 'ban gaye',
  rukjaao: 'ruk jaao', baithjaao: 'baith jaao', uthjaao: 'uth jaao', sojaao: 'so jaao',
  sabkuch: 'sab kuch', kuchnahi: 'kuch nahi', kyunnahi: 'kyun nahi', kyunahi: 'kyun nahi',
  meranaam: 'mera naam', merabhai: 'mera bhai', meraghar: 'mera ghar',
  tumharanaam: 'tumhara naam', bahutaccha: 'bahut achha', bahutachha: 'bahut achha',
  mujhebhi: 'mujhe bhi', tumhebhi: 'tumhe bhi', mujheto: 'mujhe to', tumheto: 'tumhe to',
  usebhi: 'use bhi', humebhi: 'hume bhi', unkobhi: 'unko bhi',
  okbhai: 'ok bhai', okbro: 'ok bro', okyaar: 'ok yaar', sorryyaar: 'sorry yaar',
  sorrybhai: 'sorry bhai', thanksbhai: 'thanks bhai', thanksyaar: 'thanks yaar',
  thankyoubhai: 'thankyou bhai', videocall: 'video call', voicenote: 'voice note',
  voiceover: 'voiceover', screenplay: 'screenplay', storytelling: 'storytelling'
};

// Everyday English words commonly mixed with Hindi (used ONLY when splitting unknown glued tokens)
const ENGLISH_ANCHORS = new Set([
  'office', 'meeting', 'call', 'calling', 'phone', 'mobile', 'smartphone', 'laptop', 'computer',
  'desktop', 'screen', 'camera', 'mic', 'audio', 'video', 'voice', 'message', 'msg', 'chat',
  'whatsapp', 'instagram', 'insta', 'youtube', 'google', 'chrome', 'safari', 'firefox',
  'browser', 'netlify', 'gemini', 'gemma', 'app', 'apps', 'website', 'link', 'file', 'files',
  'folder', 'photo', 'pic', 'pics', 'image', 'pdf', 'doc', 'docs', 'email', 'mail', 'gmail',
  'wifi', 'internet', 'network', 'signal', 'data', 'server', 'cloud', 'code', 'coding', 'bug',
  'error', 'fix', 'test', 'deploy', 'update', 'upload', 'download', 'backup', 'login', 'logout',
  'signup', 'password', 'account', 'profile', 'status', 'post', 'reel', 'reels', 'story',
  'script', 'scene', 'dialogue', 'character', 'author', 'writer', 'narrator', 'actor', 'role',
  'emotion', 'tone', 'mood', 'drama', 'plot', 'twist', 'action', 'check', 'send', 'reply',
  'share', 'save', 'copy', 'paste', 'edit', 'delete', 'open', 'close', 'start', 'stop', 'play',
  'pause', 'record', 'listen', 'read', 'write', 'type', 'search', 'click', 'tap', 'scroll',
  'wait', 'hold', 'join', 'leave', 'help', 'try', 'use', 'work', 'working', 'ready', 'busy',
  'free', 'late', 'early', 'fast', 'slow', 'good', 'bad', 'nice', 'cool', 'great', 'best',
  'fine', 'ok', 'okay', 'bro', 'dude', 'guys', 'sorry', 'please', 'thanks', 'thank', 'welcome',
  'hello', 'hi', 'hey', 'bye', 'boss', 'client', 'team', 'manager', 'sir', 'madam', 'maam',
  'friend', 'friends', 'family', 'office', 'home', 'room', 'school', 'college', 'class', 'exam',
  'project', 'task', 'plan', 'idea', 'problem', 'issue', 'solution', 'time', 'today', 'tomorrow',
  'week', 'month', 'year', 'minute', 'minutes', 'second', 'seconds', 'hour', 'hours', 'morning',
  'night', 'lunch', 'dinner', 'coffee', 'order', 'payment', 'bill', 'bank', 'card', 'upi',
  'money', 'salary', 'budget', 'loan', 'ticket', 'train', 'flight', 'bus', 'car', 'bike',
  'cab', 'uber', 'auto', 'hotel', 'trip', 'market', 'shop', 'store', 'price', 'movie', 'song',
  'music', 'game', 'games', 'match', 'score', 'live', 'online', 'offline', 'real', 'fake',
  'true', 'false', 'right', 'wrong', 'next', 'last', 'first', 'new', 'old', 'full', 'half',
  'extra', 'normal', 'special', 'simple', 'easy', 'hard', 'important', 'urgent', 'serious',
  'seriously', 'actually', 'basically', 'definitely', 'honestly', 'literally', 'exactly',
  'number', 'name', 'address', 'detail', 'details', 'note', 'notes', 'page', 'group', 'setting',
  'settings', 'button', 'icon', 'mode', 'theme', 'color', 'sound', 'volume', 'battery',
  'charger', 'charge', 'headphone', 'speaker', 'bluetooth', 'hotspot', 'sim', 'recharge',
  'doctor', 'hospital', 'medicine', 'health', 'gym', 'workout', 'diet', 'water', 'bottle',
  'bag', 'book', 'pen', 'paper', 'table', 'chair', 'door', 'window', 'light', 'fan', 'tv',
  'fridge', 'gate', 'road', 'street', 'station', 'airport', 'city', 'india', 'news', 'video'
]);

// Hindi words that commonly get glued immediately after/before English words in Hinglish
const HINDI_GLUE_WORDS = [
  'mein', 'me', 'par', 'pe', 'ko', 'ka', 'ki', 'ke', 'se', 'ne',
  'hai', 'hain', 'tha', 'thi', 'the', 'ho', 'hoga', 'hogi', 'honge',
  'kar', 'karo', 'karna', 'karta', 'karti', 'karte', 'kiya', 'karenge',
  'de', 'do', 'dedo', 'dena', 'diya', 'dijiye',
  'le', 'lo', 'lelo', 'lena', 'liya', 'lijiye',
  'ja', 'jao', 'jaao', 'jaana', 'gaya', 'gayi', 'gaye',
  'aa', 'aao', 'aana', 'aaya', 'aayi', 'aaye',
  'raha', 'rahi', 'rahe', 'sakta', 'sakti', 'sakte',
  'bhej', 'bhejo', 'bheja', 'bhejna', 'bata', 'batao', 'bataya',
  'bol', 'bolo', 'bola', 'sun', 'suno', 'suna', 'dekh', 'dekho', 'dekha',
  'ruk', 'ruko', 'mil', 'milo', 'mila', 'milte', 'rakh', 'rakho',
  'nahi', 'mat', 'bhi', 'hi', 'to', 'yaar', 'bhai', 'didi', 'bhaiya', 'ji',
  'kya', 'kyun', 'kab', 'kahan', 'kaise', 'kaun', 'kitna', 'kitne', 'wala', 'wali', 'wale',
  'bahut', 'thoda', 'sab', 'kuch', 'mera', 'meri', 'mere', 'tera', 'teri', 'tere',
  'tum', 'tumhara', 'hum', 'hamara', 'aap', 'aapka', 'woh', 'yeh', 'main', 'mujhe', 'tumhe',
  'ab', 'abhi', 'kal', 'aaj', 'phir', 'fir', 'aur', 'lekin', 'par'
];
const HINDI_GLUE_SET = new Set(HINDI_GLUE_WORDS);

// Common pure English words that must NEVER be split by Hindi suffix matching
const PROTECTED_ENGLISH_WORDS = new Set([
  'videocall', 'someone', 'anyone', 'everyone', 'nobody', 'something', 'anything', 'nothing',
  'welcome', 'awesome', 'handsome', 'become', 'income', 'outcome', 'overcome', 'meanwhile',
  'however', 'whatever', 'whenever', 'wherever', 'therefore', 'forever', 'together', 'another',
  'because', 'between', 'behind', 'beyond', 'before', 'without', 'outside', 'inside', 'online',
  'offline', 'alone', 'phone', 'smartphone', 'headphone', 'microphone', 'telephone', 'tone',
  'zone', 'done', 'gone', 'bone', 'cone', 'none', 'one', 'nine', 'fine', 'line', 'mine', 'wine',
  'scene', 'shine', 'spine', 'spine', 'profile', 'mobile', 'automobile', 'file', 'mile', 'role',
  'rule', 'smile', 'while', 'style', 'table', 'title', 'google', 'people', 'apple', 'couple',
  'simple', 'single', 'double', 'sample', 'middle', 'little', 'battle', 'bottle', 'handle',
  'candle', 'bundle', 'jungle', 'uncle', 'circle', 'whole', 'cable', 'able', 'possible',
  'impossible', 'available', 'comfortable', 'home', 'home', 'game', 'same', 'name', 'time',
  'come', 'some', 'theme', 'frame', 'blame', 'flame', 'claim', 'prime', 'crime', 'scheme',
  'please', 'pause', 'close', 'house', 'mouse', 'choose', 'those', 'these', 'phase', 'cause',
  'sense', 'course', 'source', 'noise', 'voice', 'choice', 'force', 'horse', 'nurse', 'purse',
  'case', 'base', 'wise', 'rise', 'size', 'rose', 'pose', 'lose', 'hose', 'nose', 'else',
  'false', 'pulse', 'guide', 'slide', 'mode', 'code', 'side', 'ride', 'wide', 'hide', 'tide',
  'decide', 'inside', 'outside', 'beside', 'aside', 'pride', 'bride', 'divide', 'provide',
  'include', 'exclude', 'upgrade', 'download', 'upload', 'preload', 'payload', 'photo', 'auto',
  'into', 'onto', 'hello', 'solo', 'logo', 'zero', 'hero', 'type', 'hope', 'scope', 'shape',
  'tape', 'pipe', 'wipe', 'escape', 'super', 'paper', 'power', 'server', 'browser', 'speaker',
  'writer', 'player', 'user', 'meter', 'water', 'later', 'better', 'matter', 'letter', 'butter',
  'sister', 'master', 'poster', 'filter', 'folder', 'router', 'charger', 'recorder', 'manager',
  'character', 'chapter', 'number', 'member', 'remember', 'summer', 'winter', 'dinner', 'winner',
  'danger', 'finger', 'singer', 'longer', 'stronger', 'anger', 'hunger', 'order', 'border',
  'mother', 'father', 'brother', 'other', 'either', 'neither', 'rather', 'weather', 'leather',
  'together', 'whether', 'however', 'never', 'ever', 'over', 'under', 'after', 'enter', 'center',
  'note', 'notes', 'vote', 'date', 'gate', 'late', 'rate', 'mate', 'state', 'plate', 'update',
  'create', 'delete', 'debate', 'relate', 'private', 'minute', 'quote', 'site', 'bite', 'kite',
  'white', 'write', 'quite', 'invite', 'excite', 'website', 'remote', 'storyline', 'timeline',
  'deadline', 'headline', 'guideline', 'notebook', 'bookmark', 'homework', 'network', 'feedback',
  'checkout', 'sidebar', 'backend', 'frontend', 'database', 'username', 'password', 'whatsapp',
  'instagram', 'facebook', 'youtube', 'linkedin', 'telegram', 'snapchat', 'lifetime', 'tonight',
  'today', 'tomorrow', 'yesterday', 'everyday', 'everyone', 'everything', 'everywhere', 'anywhere',
  'already', 'always', 'almost', 'also', 'although', 'morning', 'evening', 'nothing', 'feeling',
  'meeting', 'setting', 'settings', 'testing', 'typing', 'calling', 'loading', 'warning', 'reading',
  'writing', 'editing', 'sharing', 'playing', 'working', 'looking', 'talking', 'walking', 'coming',
  'going', 'doing', 'being', 'having', 'making', 'taking', 'giving', 'getting', 'finding', 'saying',
  'telling', 'asking', 'knowing', 'thinking', 'waiting', 'running', 'sitting', 'standing', 'opening',
  'closing', 'sending', 'saving', 'using', 'buying', 'paying', 'trying', 'helping', 'keeping',
  'moving', 'turning', 'putting', 'holding', 'bringing', 'leaving', 'starting', 'stopping', 'missing',
  'calling', 'recording', 'listening', 'watching', 'learning', 'showing', 'leading', 'laughing',
  'crying', 'screaming', 'shouting', 'whispering', 'car', 'bar', 'far', 'jar', 'star', 'scar',
  'war', 'are', 'our', 'her', 'per', 'for', 'nor', 'too', 'two', 'who', 'yes', 'you', 'your',
  'his', 'him', 'its', 'she', 'the', 'and', 'but', 'not', 'all', 'any', 'can', 'day', 'get',
  'has', 'how', 'man', 'new', 'now', 'old', 'out', 'own', 'run', 'say', 'see', 'try', 'use', 'way',
  'office', 'message', 'college', 'village', 'manage', 'damage', 'image', 'stage', 'page', 'age',
  'change', 'range', 'charge', 'large', 'orange', 'strange', 'average', 'package', 'storage',
  'language', 'challenge', 'exchange', 'continue', 'value', 'issue', 'argue', 'queue', 'rescue',
  'normal', 'formal', 'social', 'local', 'final', 'total', 'metal', 'mental', 'manual', 'casual',
  'visual', 'actual', 'global', 'portal', 'signal', 'channel', 'panel', 'hotel', 'model', 'level',
  'novel', 'label', 'travel', 'serial', 'special', 'digital', 'hospital', 'capital', 'natural',
  'personal', 'national', 'general', 'original', 'official', 'material', 'tutorial', 'approval',
  'survival', 'festival', 'arrival', 'criminal', 'chemical', 'physical', 'medical', 'critical',
  'tropical', 'typical', 'classic', 'basic', 'magic', 'logic', 'music', 'topic', 'panic', 'public',
  'picnic', 'clinic', 'static', 'plastic', 'traffic', 'graphic', 'romantic', 'dramatic', 'sarcastic',
  'automatic', 'specific', 'comic', 'dynamic', 'camera', 'cinema', 'banana', 'drama', 'mama', 'papa',
  'data', 'beta', 'meta', 'visa', 'area', 'idea', 'extra', 'ultra', 'infra', 'opera', 'cobra',
  'zebra', 'india', 'media', 'mania', 'sofa', 'yoga', 'cola', 'soda', 'menu', 'mini', 'midi',
  'taxi', 'kiwi', 'wifi', 'copy', 'body', 'lady', 'baby', 'city', 'pity', 'duty', 'busy', 'easy',
  'lazy', 'cozy', 'ugly', 'only', 'holy', 'ugly', 'army', 'navy', 'envy', 'vary', 'very', 'tiny',
  'sony', 'pony', 'tony', 'deny', 'rely', 'july', 'fury', 'jury', 'bury', 'many', 'okay', 'away',
  'stay', 'play', 'pray', 'clay', 'gray', 'tray', 'plan', 'span', 'scan', 'clan', 'loan', 'mean',
  'lean', 'bean', 'clean', 'earn', 'warn', 'turn', 'burn', 'born', 'corn', 'horn', 'worn', 'torn',
  'form', 'norm', 'warm', 'farm', 'harm', 'term', 'firm', 'room', 'boom', 'zoom', 'doom', 'team',
  'beam', 'seem', 'spam', 'exam', 'gram', 'tram', 'slam', 'from', 'whom', 'item', 'atom', 'them',
  'film', 'calm', 'palm', 'drum', 'plum', 'glum', 'slum', 'sum', 'hum', 'rum', 'gum', 'gun', 'sun',
  'fun', 'nun', 'run', 'bun', 'pin', 'win', 'sin', 'bin', 'tin', 'fin', 'kin', 'den', 'hen', 'men',
  'pen', 'ten', 'zen', 'fan', 'man', 'pan', 'ran', 'tan', 'van', 'can', 'ban', 'pad', 'bad', 'dad',
  'had', 'lad', 'mad', 'sad', 'bed', 'fed', 'led', 'red', 'wed', 'bid', 'did', 'hid', 'kid', 'lid',
  'rid', 'god', 'nod', 'pod', 'rod', 'cod', 'bud', 'mud', 'hug', 'bug', 'dig', 'fig', 'gig', 'jig',
  'pig', 'rig', 'wig', 'bag', 'gag', 'hag', 'jag', 'lag', 'nag', 'rag', 'sag', 'tag', 'wag', 'dog',
  'fog', 'hog', 'jog', 'log', 'cog', 'bog', 'box', 'fox', 'mix', 'fix', 'six', 'tax', 'wax', 'max',
  'pay', 'say', 'day', 'may', 'way', 'bay', 'gay', 'hay', 'jay', 'lay', 'ray', 'buy', 'guy', 'try',
  'cry', 'dry', 'fly', 'fry', 'ply', 'pry', 'shy', 'sky', 'spy', 'sty', 'why', 'key', 'hey', 'toy',
  'boy', 'joy', 'soy', 'cut', 'but', 'gut', 'hut', 'jut', 'nut', 'out', 'put', 'rut', 'bit', 'fit',
  'hit', 'kit', 'lit', 'pit', 'sit', 'wit', 'bet', 'get', 'jet', 'let', 'met', 'net', 'pet', 'set',
  'vet', 'wet', 'yet', 'bat', 'cat', 'fat', 'hat', 'mat', 'pat', 'rat', 'sat', 'tat', 'vat', 'dot',
  'got', 'hot', 'jot', 'lot', 'not', 'pot', 'rot', 'tot', 'cup', 'pup', 'sup', 'dip', 'hip', 'lip',
  'nip', 'pip', 'rip', 'sip', 'tip', 'zip', 'cap', 'gap', 'lap', 'map', 'nap', 'pap', 'rap', 'sap',
  'tap', 'zap', 'top', 'hop', 'mop', 'pop', 'sop', 'fop', 'cop', 'web', 'job', 'mob', 'rob', 'sob',
  'cob', 'bob', 'cab', 'dab', 'fab', 'gab', 'jab', 'lab', 'nab', 'tab', 'bib', 'fib', 'nib', 'rib',
  'rub', 'sub', 'tub', 'hub', 'pub', 'cub', 'add', 'odd', 'egg', 'off', 'all', 'ill', 'app', 'inn',
  'see', 'fee', 'bee', 'tee', 'lee', 'wee', 'die', 'lie', 'pie', 'tie', 'vie', 'due', 'hue', 'sue',
  'cue', 'toe', 'foe', 'hoe', 'woe', 'ago', 'ego', 'two', 'who', 'bio', 'pro', 'bro', 'too', 'zoo',
  'boo', 'coo', 'foo', 'goo', 'moo', 'woo', 'air', 'ear', 'for', 'fur', 'jar', 'mar', 'oar', 'par',
  'sir', 'tar', 'war', 'raw', 'law', 'jaw', 'paw', 'saw', 'dew', 'few', 'hew', 'jew', 'new', 'pew',
  'sew', 'bow', 'cow', 'how', 'low', 'mow', 'now', 'pow', 'row', 'sow', 'tow', 'vow', 'wow'
]);

const KNOWN_SINGLE_ROMAN_CACHE = new WeakMap();

function getKnownRomanSet(dict) {
  if (!dict || typeof dict !== 'object') return PROTECTED_ENGLISH_WORDS;
  let cached = KNOWN_SINGLE_ROMAN_CACHE.get(dict);
  if (!cached) {
    cached = new Set(PROTECTED_ENGLISH_WORDS);
    for (const val of Object.values(dict)) {
      if (typeof val === 'string' && val.length >= 2) {
        cached.add(val.toLowerCase());
      }
    }
    KNOWN_SINGLE_ROMAN_CACHE.set(dict, cached);
  }
  return cached;
}

/**
 * Inserts clean spaces at Latin <-> Devanagari and digit <-> Devanagari boundaries.
 * Preserves tokens like `4G`, `mp3`, `v2`, `24x7`, `Ctrl+Alt+B`, and `author1`.
 */
export function splitScriptBoundaries(text) {
  if (!text) return '';
  return text
    .replace(/([A-Za-z])([\u0900-\u097F])/g, '$1 $2')
    .replace(/([\u0900-\u097F])([A-Za-z])/g, '$1 $2')
    .replace(/(\d)([\u0900-\u097F])/g, '$1 $2')
    .replace(/([\u0900-\u097F])(\d)/g, '$1 $2');
}

/**
 * Splits a single unknown or fused Devanagari token into separate valid words
 * when it is clearly a compound of an English loanword + Hindi word or fused Hindi verbs.
 */
export function splitGluedDevanagariToken(word, dict = {}, customDict = {}) {
  if (!word) return word;
  const clean = word.normalize('NFC');

  // 1. Explicit fused Hindi/Hinglish compound map
  if (hasOwn(DEVANAGARI_FUSED_MAP, clean)) {
    return DEVANAGARI_FUSED_MAP[clean];
  }

  // 2. Never split short words or already-valid dictionary / user custom words
  if (clean.length < 4) return clean;
  if (customDict && hasOwn(customDict, clean)) return clean;
  if (dict && hasOwn(dict, clean)) return clean;

  // 3. Check longest known trailing Hindi glue suffix first (e.g. व्हाट्सएपपर -> व्हाट्सएप + पर)
  for (const suffix of DEV_GLUE_SUFFIXES) {
    if (clean.endsWith(suffix) && clean.length > suffix.length + 1) {
      const prefix = clean.slice(0, clean.length - suffix.length);
      if (prefix.length >= 2 && (hasOwn(dict, prefix) || (customDict && hasOwn(customDict, prefix)))) {
        return `${prefix} ${suffix}`;
      }
      // Allow recursive 3-part split for e.g. कॉलकरदो -> कॉल कर दो
      if (prefix.length >= 4 && !hasOwn(dict, prefix)) {
        const innerSplit = splitGluedDevanagariToken(prefix, dict, customDict);
        if (innerSplit !== prefix) {
          return `${innerSplit} ${suffix}`;
        }
      }
    }
  }

  // 4. General 2-way split when BOTH parts are exact dictionary words (prefer longer prefix)
  for (let cut = clean.length - 2; cut >= 2; cut--) {
    const left = clean.slice(0, cut);
    const right = clean.slice(cut);
    const leftKnown = hasOwn(dict, left) || (customDict && hasOwn(customDict, left));
    const rightKnown = hasOwn(dict, right) || (customDict && hasOwn(customDict, right));
    if (leftKnown && rightKnown) {
      const leftHing = hasOwn(dict, left) ? dict[left] : '';
      const rightHing = hasOwn(dict, right) ? dict[right] : '';
      // Split aggressively when crossing English <-> Hindi boundary or >= 3 char halves
      const crossesLang = ENGLISH_ANCHORS.has(leftHing) || ENGLISH_ANCHORS.has(rightHing);
      if (crossesLang || (left.length >= 3 && right.length >= 3)) {
        return `${left} ${right}`;
      }
    }
  }

  return clean;
}

/**
 * Separates a single glued Romanized Hinglish token into English + Hindi words
 * while strictly protecting real single English and Hindi dictionary words.
 */
function splitRomanToken(token, knownRomanSet) {
  const lower = token.toLowerCase();
  if (lower.length < 4 || !/^[a-z]+$/i.test(lower)) return token;

  // 1. Explicit fused Hinglish verbs/compounds (always split!)
  if (hasOwn(ROMAN_FUSED_MAP, lower)) {
    const split = ROMAN_FUSED_MAP[lower];
    return /^[A-Z]/.test(token) ? split[0].toUpperCase() + split.slice(1) : split;
  }

  // 2. Never split valid single words from our lexicon or protected English list
  if (knownRomanSet.has(lower)) return token;

  // 3. Try splitting English anchor + Hindi glue suffix (and recursive 3-part e.g. sendkardo -> send kar do)
  const tryMatchEnglishThenHindi = (word) => {
    for (const suffix of HINDI_GLUE_WORDS) {
      if (suffix.length < 2) continue;
      if (word.endsWith(suffix) && word.length > suffix.length + 1) {
        const prefix = word.slice(0, word.length - suffix.length);
        if (ENGLISH_ANCHORS.has(prefix)) {
          return `${prefix} ${suffix}`;
        }
        if (prefix.length >= 4 && !knownRomanSet.has(prefix)) {
          const inner = tryMatchEnglishThenHindi(prefix);
          if (inner) return `${inner} ${suffix}`;
        }
      }
    }
    return null;
  };

  let result = tryMatchEnglishThenHindi(lower);

  // 4. Try Hindi glue prefix + English anchor (e.g. brocall -> bro call, meraphone -> mera phone)
  if (!result) {
    for (const prefix of HINDI_GLUE_WORDS) {
      if (prefix.length < 2) continue;
      if (lower.startsWith(prefix) && lower.length > prefix.length + 2) {
        const suffix = lower.slice(prefix.length);
        if (ENGLISH_ANCHORS.has(suffix) && HINDI_GLUE_SET.has(prefix)) {
          result = `${prefix} ${suffix}`;
          break;
        }
      }
    }
  }

  if (!result) return token;
  return /^[A-Z]/.test(token) ? result[0].toUpperCase() + result.slice(1) : result;
}

/**
 * Separates glued English and Hindi words in Romanized Hinglish text
 * while preserving original punctuation, spacing, and capitalization.
 */
export function separateHinglishWords(text, baseDict = null) {
  if (!text) return '';
  const knownRomanSet = getKnownRomanSet(baseDict);
  const parts = splitScriptBoundaries(text).split(/(\s+|[.,!?;:।॥"'()[\]{}]+)/);
  return parts
    .map((part) => {
      if (!part || /^\s+$/.test(part) || /^[.,!?;:।॥"'()[\]{}]+$/.test(part)) return part;
      if (/^[A-Za-z]+$/.test(part)) {
        return splitRomanToken(part, knownRomanSet);
      }
      return part;
    })
    .join('');
}
