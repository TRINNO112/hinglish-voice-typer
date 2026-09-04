import { devanagariToHinglish, getWordAlignments, popLastWord } from './src/utils/transliterate.js';

const testCases = [
  {
    input: 'भाई कल मिलते हैं',
    expectedKeywords: ['bhai', 'kal', 'milte', 'hain']
  },
  {
    input: 'क्या हाल है यार',
    expectedKeywords: ['kya', 'haal', 'hai', 'yaar']
  },
  {
    input: 'मैं ठीक हूँ',
    expectedKeywords: ['main', 'theek', 'hoon']
  },
  {
    input: 'काम खत्म हो गया',
    expectedKeywords: ['kaam', 'khatam', 'ho', 'gaya']
  },
  // Expanded Colloquial Words (including user's filhal case)
  {
    input: 'फिलहाल मुझे जाना है बिल्कुल ज़रूर कोशिश करेंगे',
    expectedKeywords: ['filhal', 'mujhe', 'jaana', 'hai', 'bilkul', 'zaroor', 'koshish', 'karenge']
  },
  // English Loanwords in conversational Hinglish
  {
    input: 'ओके भाई कल ऑफिस में मीटिंग है कॉल पर बात करते हैं',
    expectedKeywords: ['ok', 'bhai', 'kal', 'office', 'mein', 'meeting', 'hai', 'call', 'par', 'baat', 'karte', 'hain']
  },
  {
    input: 'स्क्रीन शेयर करो और लिंक चेक करलो प्लीज',
    expectedKeywords: ['screen', 'share', 'karo', 'aur', 'link', 'check', 'karlo', 'please']
  },
  {
    input: 'प्रॉब्लम सॉल्व हो गई प्रोजेक्ट अपडेट कर दिया',
    expectedKeywords: ['problem', 'solve', 'ho', 'gayi', 'project', 'update', 'kar', 'diya']
  },
  {
    input: 'उम्मीद करता हूँ इस बार यह ढंग से काम करेगा और कुछ इंग्लिश शब्द भी ट्राई करने चाहिए वेल मैं जानता था ऐसा ही कुछ होगा और देख सकते हैं आपकी क्या हो रहा है इसके साथ हवा बन चुका है',
    expectedKeywords: ['ummeed', 'karta', 'hoon', 'english', 'bhi', 'try', 'karne', 'chahiye', 'well', 'jaanta', 'hi', 'dekh', 'sakte', 'aapki', 'iske', 'hawa']
  },
  {
    input: 'मम्मी पापा भैया दीदी चाय खाना पानी खुश व्हाट्सएप गूगल ब्राउज़र',
    expectedKeywords: ['mummy', 'papa', 'bhaiya', 'didi', 'chai', 'khaana', 'paani', 'khush', 'whatsapp', 'google', 'browser']
  },
  {
    input: 'विंडोज एच दबाओ और कंट्रोल ऑल्ट बी से बोलो मिनी बार खोलो',
    expectedKeywords: ['windows+h', 'dabao', 'aur', 'ctrl+alt+b', 'se', 'bolo', 'mini', 'kholo']
  },
  {
    input: 'खाना बनाओ और वह दरवाजा खोलेगी',
    expectedKeywords: ['khaana', 'banao', 'darwaza', 'kholegi']
  }
];

console.log('--- Testing Devanagari to Hinglish Transliteration & Colloquial Words ---');
let passed = 0;

for (const { input, expectedKeywords } of testCases) {
  const result = devanagariToHinglish(input);
  console.log(`Input:  "${input}"`);
  console.log(`Output: "${result}"`);

  const allFound = expectedKeywords.every(kw => result.toLowerCase().includes(kw));
  if (allFound) {
    console.log('✅ PASS');
    passed++;
  } else {
    console.log(`❌ FAIL (Missing one of: ${expectedKeywords.join(', ')})`);
  }
  console.log('---');
}

// Test Word Alignments for Automatic Learning Engine
console.log('Testing Word Alignments for Auto-Learner...');
const alignments = getWordAlignments('फिलहाल मैं व्यस्त हूँ');
const hasFilhal = alignments.some(a => a.dev === 'फिलहाल' && a.hing === 'filhal');
if (hasFilhal && alignments.length === 4) {
  console.log('✅ PASS (Word alignments accurately mapped)');
  passed++;
} else {
  console.log('❌ FAIL (Word alignments failed)');
}

// Test popLastWord
console.log('Testing popLastWord...');
const textBefore = 'bhai kal office me milte hain';
const textAfter = popLastWord(textBefore);
if (textAfter === 'bhai kal office me milte') {
  console.log(`✅ PASS ("${textBefore}" -> "${textAfter}")`);
  passed++;
} else {
  console.log(`❌ FAIL ("${textBefore}" -> "${textAfter}")`);
}

console.log(`\nFinal Test Results: ${passed}/${testCases.length + 2} passed`);
if (passed === testCases.length + 2) {
  process.exit(0);
} else {
  process.exit(1);
}

