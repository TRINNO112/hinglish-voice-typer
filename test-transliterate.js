import assert from 'node:assert/strict';
import {
  devanagariToHinglish,
  getWordAlignments,
  isVoiceBackspaceCommand,
  popLastWord,
  transliterateDevanagariWord
} from './src/utils/transliterate.js';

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

console.log(`\nFinal Test Results: ${passed}/${exactCases.length + 5} passed`);
