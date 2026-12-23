'use strict';

/**
 * Automated Verification Script for Gemini Hints & Local Storage Caching
 * Run using: node scripts/verify_hints.js
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { generateHintWithGemini, getHintForQuestion } = require('../hintsManager');

async function verify() {
  console.log('\n======================================================');
  console.log('🧪 Verifying Gemini Hints & Local Cache Integration');
  console.log('======================================================\n');

  // 1. Check API Key
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    console.error('❌ GEMINI_API_KEY is not set or still has a placeholder value in Backend/.env.');
    process.exit(1);
  }
  console.log('✅ 1. GEMINI_API_KEY detected (Length: ' + apiKey.length + ')');

  // 2. Sample Question to test Gemini generation
  const sampleQuestion = {
    paperId: 'jee-main-verification-test',
    subject: 'Physics',
    questionNumber: 'verification-1',
    questionText: 'A particle of mass m executes SHM with amplitude A. What is its kinetic energy when its displacement is x = A/2?',
    questionType: 'MCQ',
    correctAnswer: '3/8 k A^2',
    userAnswer: '1/4 k A^2'
  };

  console.log('\n📡 2. Requesting Gemini AI Hints (Level 1 to 4)...');
  const startTime = Date.now();
  const hint = await generateHintWithGemini(sampleQuestion);

  if (!hint) {
    console.error('❌ Failed to generate hint via Gemini API.');
    process.exit(1);
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`✅ 3. Gemini returned hints in ${duration}s!`);
  console.log('------------------------------------------------------');
  console.log('💡 Step 1 (Core Concept):\n' + hint.conceptHint);
  console.log('\n📐 Step 2 (Setup & Formulas):\n' + hint.setupHint);
  console.log('\n⚠️  Step 3 (Trap / Mistake Diagnosis):\n' + hint.mistakeDiagnosis);
  console.log('\n📖 Step 4 (Full Derivation):\n' + hint.solution);
  console.log('------------------------------------------------------');

  // 3. Verify Local Storage Retrieval (Cache Hit)
  console.log('\n💾 4. Testing Local Cache Retrieval (Zero API Calls)...');
  const cached = getHintForQuestion({
    paperId: sampleQuestion.paperId,
    subject: sampleQuestion.subject,
    questionNumber: sampleQuestion.questionNumber
  });

  if (cached && cached.conceptHint) {
    console.log('✅ 5. CACHE HIT! Retrieved instantly from local hintsStore.json');
    console.log('     Source:', cached.source);
    console.log('     Updated At:', cached.updatedAt);
  } else {
    console.error('❌ Failed to retrieve from local cache.');
    process.exit(1);
  }

  console.log('\n🎉 ALL CHECKS PASSED: Your Gemini Hint & Local Caching system is 100% operational!\n');
}

verify().catch((err) => {
  console.error('\n❌ Verification encountered an error:', err.message);
  process.exit(1);
});

