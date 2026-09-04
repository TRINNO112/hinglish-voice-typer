import { devanagariToHinglish, DEFAULT_HINGLISH_DICTIONARY } from './src/utils/transliterate.js';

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
  }
];

console.log('--- Testing Devanagari to Hinglish Transliteration ---');
let passed = 0;

for (const { input, expectedKeywords } of testCases) {
  const result = devanagariToHinglish(input);
  console.log(`Input: "${input}"`);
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

// Test Custom Vocabulary Override
console.log('Testing Custom Dictionary Override...');
const customDict = { 'अमित': 'Amit', 'बॉस': 'boss' };
const customOutput = devanagariToHinglish('अमित भाई बॉस आ गए', customDict);
console.log(`Custom input: "अमित भाई बॉस आ गए"`);
console.log(`Custom output: "${customOutput}"`);

if (customOutput.includes('Amit') && customOutput.includes('boss')) {
  console.log('✅ PASS (Custom dictionary override worked)');
  passed++;
} else {
  console.log('❌ FAIL (Custom dictionary override failed)');
}

console.log(`\nResults: ${passed}/${testCases.length + 1} passed`);
if (passed === testCases.length + 1) {
  process.exit(0);
} else {
  process.exit(1);
}
