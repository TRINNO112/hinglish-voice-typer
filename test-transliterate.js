import assert from 'node:assert/strict';
import {
  devanagariToHinglish,
  getWordAlignments,
  isVoiceBackspaceCommand,
  popLastWord,
  separateHinglishWords,
  transliterateDevanagariWord
} from './src/utils/transliterate.js';
import { detectEmotion } from './src/utils/emotionDetector.js';

const exactCases = [
  {
    name: 'Basic greeting',
    input: 'भाई कल मिलते हैं',
    expected: 'bhai kal milte hain'
  },
  {
    name: 'Casual question',
    input: 'क्या हाल है यार',
    expected: 'kya haal hai yaar'
  },
  {
    name: 'First person',
    input: 'मैं ठीक हूँ',
    expected: 'main theek hoon'
  },
  {
    name: 'Work done',
    input: 'काम खत्म हो गया',
    expected: 'kaam khatam ho gaya'
  },
  {
    name: 'Colloquial Urdu loanwords',
    input: 'फिलहाल मुझे जाना है बिल्कुल ज़रूर कोशिश करेंगे',
    expected: 'filhal mujhe jaana hai bilkul zaroor koshish karenge'
  },
  {
    name: 'Regression: standalone के stays ke (not K)',
    input: 'राम के घर',
    expected: 'ram ke ghar'
  },
  {
    name: 'Regression: standalone आई stays aayi (not I)',
    input: 'वो कल आई थी',
    expected: 'woh kal aayi thi'
  },
  {
    name: 'Regression: standalone जी stays ji (not G)',
    input: 'हाँ जी भाई',
    expected: 'haan ji bhai'
  },
  {
    name: 'Regression: multiple के in sentence',
    input: 'उनके काम के लिए',
    expected: 'unke kaam ke liye'
  },
  {
    name: 'Regression: danda and schwa deletion before punctuation',
    input: 'मैं ठीक हूँ। अमित।',
    expected: 'main theek hoon. amit.'
  },
  {
    name: 'English loanwords code-switching',
    input: 'ओके भाई कल ऑफिस में मीटिंग है कॉल पर बात करते हैं',
    expected: 'ok bhai kal office mein meeting hai call par baat karte hain'
  },
  {
    name: 'Shortcut phrases remain uppercase only in combo context',
    input: 'विंडोज एच दबाओ और कंट्रोल ऑल्ट बी से बोलो कंट्रोल के भी चेक करो',
    expected: 'Windows+H dabao aur Ctrl+Alt+B se bolo Ctrl+K bhi check karo'
  },
  {
    name: 'Family and tech loanwords',
    input: 'मम्मी पापा भैया दीदी चाय खाना पानी खुश व्हाट्सएप गूगल ब्राउज़र',
    expected: 'mummy papa bhaiya didi chai khaana paani khush whatsapp google browser'
  },
  {
    name: 'Verb morphology',
    input: 'खाना बनाओ और वह दरवाजा खोलेगी',
    expected: 'khaana banao aur woh darwaza kholegi'
  },
  {
    name: 'Preserves non-Devanagari character names and casing',
    input: 'Elena ने कहा, Marcus तुम ready हो?',
    expected: 'Elena ne kaha, Marcus tum ready ho?'
  }
];

console.log('--- Running BoloHinglish Exact Transliteration Tests ---');
let passed = 0;

for (const { name, input, expected } of exactCases) {
  const actual = devanagariToHinglish(input);
  assert.equal(actual, expected, `${name}: expected "${expected}", got "${actual}"`);
  console.log(`✅ PASS: ${name}`);
  passed++;
}

// Custom dictionary preserves casing & ignores prototype keys
const customResult = devanagariToHinglish('अमित और ओपी आए', { 'अमित': 'Amit', 'ओपी': 'OP' });
assert.equal(customResult, 'Amit aur OP aaye', `Custom casing failed: ${customResult}`);
console.log('✅ PASS: Custom vocab casing preserved');
passed++;

assert.equal(transliterateDevanagariWord('constructor'), 'constructor');
console.log('✅ PASS: Prototype-safe dictionary lookup');
passed++;

// Word Alignments
const alignments = getWordAlignments('फिलहाल मैं व्यस्त हूँ।');
assert.equal(alignments.length, 4);
assert.deepEqual(alignments[0], { dev: 'फिलहाल', rawDev: 'फिलहाल', hing: 'filhal' });
assert.deepEqual(alignments[3], { dev: 'हूँ', rawDev: 'हूँ।', hing: 'hoon' });
console.log('✅ PASS: Word alignments strip edge punctuation cleanly');
passed++;

// Voice backspace command detection
assert.equal(isVoiceBackspaceCommand('हटाओ'), true);
assert.equal(isVoiceBackspaceCommand('Backspace.'), true);
assert.equal(isVoiceBackspaceCommand('पिछला शब्द हटाओ'), true);
assert.equal(isVoiceBackspaceCommand('तुम मत हटाओ'), false);
console.log('✅ PASS: Voice backspace detection');
passed++;

// popLastWord
assert.equal(popLastWord('bhai kal office me milte hain'), 'bhai kal office me milte');
assert.equal(popLastWord('single'), '');
assert.equal(popLastWord('   '), '');
console.log('✅ PASS: popLastWord edge cases');
passed++;

// Storytelling loanwords (author regression) + ergative pronouns
const storyWords = devanagariToHinglish('ऑथर आथर अथर कैरेक्टर स्क्रिप्ट डायलॉग सीन इमोशन नरेटर राइटर चैप्टर एक्टर रोल');
assert.equal(
  storyWords,
  'author author author character script dialogue scene emotion narrator writer chapter actor role',
  `Story words mismatch: ${storyWords}`
);
const pronouns = devanagariToHinglish('मैंने तुमने आपने हमने उसने इसने उन्होंने इन्होंने');
assert.equal(pronouns, 'maine tumne aapne humne usne isne unhone inhone', `Pronouns mismatch: ${pronouns}`);
console.log('✅ PASS: Author, storytelling loanwords & ergative pronouns');
passed++;

// Auto-emotion detection (text cues + auto-punctuation)
const angryRes = detectEmotion('tumne mujhe pehle kyun nahi bataya');
assert.equal(angryRes.emotion, 'angry');
assert.equal(angryRes.polishedText, 'tumne mujhe pehle kyun nahi bataya?!');
console.log('✅ PASS: Auto-emotion angry + ?! punctuation');
passed++;

const whisperRes = detectEmotion('dheere bolo koi sun lega');
assert.equal(whisperRes.emotion, 'whisper');
assert.equal(whisperRes.polishedText, 'dheere bolo koi sun lega...');
console.log('✅ PASS: Auto-emotion whisper + ... punctuation');
passed++;

const laughRes = detectEmotion('hahaha mazaak kar raha hoon');
assert.equal(laughRes.emotion, 'laughing');
console.log('✅ PASS: Auto-emotion laughing');
passed++;

const sadRes = detectEmotion('dil toot gaya, main akela hoon');
assert.equal(sadRes.emotion, 'sad');
console.log('✅ PASS: Auto-emotion sad');
passed++;

const shockRes = detectEmotion('arre baap re, sach mein?');
assert.equal(shockRes.emotion, 'shocked');
console.log('✅ PASS: Auto-emotion shocked');
passed++;

// Auto-emotion detection with live voice prosody (quiet -> whisper, loud -> angry)
const quietProsody = detectEmotion('main baahar ja raha hoon', '', {
  energyRatio: 0.42,
  zcr: 0.06,
  wordsPerSec: 2.1,
  sampleCount: 18
});
assert.equal(quietProsody.emotion, 'whisper');
assert.equal(quietProsody.source, 'voice tone');
console.log('✅ PASS: Auto-emotion quiet voice prosody -> whisper');
passed++;

const loudProsody = detectEmotion('bahar aao abhi', '', {
  energyRatio: 1.85,
  zcr: 0.16,
  wordsPerSec: 3.4,
  sampleCount: 18
});
assert.equal(loudProsody.emotion, 'angry');
assert.equal(loudProsody.source, 'voice tone');
assert.equal(loudProsody.polishedText, 'bahar aao abhi!');
console.log('✅ PASS: Auto-emotion loud voice prosody -> angry!');
passed++;

const actionBeatText = devanagariToHinglish('दोनों एक पल के लिए चुप हो जाते हैं');
assert.equal(actionBeatText, 'dono ek pal ke liye chup ho jaate hain');
const actionBeat = detectEmotion(actionBeatText, 'दोनों एक पल के लिए चुप हो जाते हैं');
assert.equal(actionBeat.emotion, 'action');
console.log('✅ PASS: Narrative action beat (dono chup ho jaate hain -> action, not angry)');
passed++;

// Automatic English / Hindi word separation
const mixedScript = devanagariToHinglish('callकरो meetingमें 10बजे broतुम');
assert.equal(mixedScript, 'call karo meeting mein 10 baje bro tum', `Mixed script failed: ${mixedScript}`);
console.log('✅ PASS: Mixed Latin/Digit/Devanagari boundaries separated');
passed++;

const gluedDevanagari = devanagariToHinglish('व्हाट्सएपपर ऑफिसमें कॉलकरो होगया कररहा देदिया समझगया पताचला');
assert.equal(
  gluedDevanagari,
  'whatsapp par office mein call karo ho gaya kar raha de diya samajh gaya pata chala',
  `Glued Devanagari failed: ${gluedDevanagari}`
);
console.log('✅ PASS: Glued Devanagari English+Hindi and fused verbs separated');
passed++;

const gluedRoman = separateHinglishWords('officemein callkaro whatsapppar sendkardo sorryyaar hogaya karraha');
assert.equal(
  gluedRoman,
  'office mein call karo whatsapp par send kar do sorry yaar ho gaya kar raha',
  `Glued Roman failed: ${gluedRoman}`
);
console.log('✅ PASS: Glued Romanized English+Hindi separated');
passed++;

const protectedEnglish = separateHinglishWords('phone online welcome someone profile screenplay storytelling morning home close please');
assert.equal(
  protectedEnglish,
  'phone online welcome someone profile screenplay storytelling morning home close please',
  `Protected words wrongly split: ${protectedEnglish}`
);
console.log('✅ PASS: Valid English words preserved without false splits');
passed++;

console.log(`\nFinal Test Results: ${passed}/${exactCases.length + 18} passed`);
