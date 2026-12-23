'use strict';

const fs = require('fs');
const path = require('path');
const axios = require('axios');

let XLSX;
try {
  XLSX = require('../node_modules/xlsx');
} catch {
  try {
    XLSX = require('xlsx');
  } catch (err) {
    console.warn('[HintsManager] Warning: xlsx module not found, Excel parsing disabled:', err.message);
  }
}

const HINTS_STORE_PATH = path.resolve(__dirname, 'data', 'hintsStore.json');
const TMP_HINTS_STORE_PATH = path.resolve('/tmp', 'hintsStore.json');
const TEMPLATE_PATH = path.resolve(__dirname, '../public/tests', 'hints_and_solutions_template.xlsx');

// In-memory indexed store
let hintsIndex = {};

/**
 * Normalize text helper
 */
function norm(str) {
  if (str === null || str === undefined) return '';
  return String(str).trim().toLowerCase().replace(/[\s\-_]+/g, '');
}

/**
 * Load hints from persisted JSON store on server startup
 */
function loadPersistedHints() {
  try {
    // 1. Load bundled hints file
    if (fs.existsSync(HINTS_STORE_PATH)) {
      const data = JSON.parse(fs.readFileSync(HINTS_STORE_PATH, 'utf8'));
      hintsIndex = { ...data };
      console.log(`[HintsManager] Loaded ${Object.keys(hintsIndex).length} indexed hint entries from bundled store`);
    }

    // 2. Merge runtime cached hints if running in serverless (/tmp)
    if (fs.existsSync(TMP_HINTS_STORE_PATH)) {
      try {
        const tmpData = JSON.parse(fs.readFileSync(TMP_HINTS_STORE_PATH, 'utf8'));
        hintsIndex = { ...hintsIndex, ...tmpData };
        console.log(`[HintsManager] Merged runtime hint entries from /tmp store (Total: ${Object.keys(hintsIndex).length})`);
      } catch {
        // ignore tmp parse error
      }
    }
  } catch (err) {
    console.error('[HintsManager] Failed loading persisted hints:', err.message);
  }
}

/**
 * Save index to JSON store (falls back gracefully to /tmp on serverless environments like Vercel)
 */
function persistHints() {
  const serialized = JSON.stringify(hintsIndex, null, 2);

  // Try saving to project data folder first
  try {
    const dir = path.dirname(HINTS_STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(HINTS_STORE_PATH, serialized, 'utf8');
    console.log(`[HintsManager] Successfully saved ${Object.keys(hintsIndex).length} hints to ${HINTS_STORE_PATH}`);
    return;
  } catch (err) {
    // On serverless hosts (Vercel, AWS Lambda), the deployment directory is read-only
    console.log('[HintsManager] Bundled store read-only (serverless environment), persisting to /tmp...');
  }

  // Fallback to /tmp in serverless
  try {
    fs.writeFileSync(TMP_HINTS_STORE_PATH, serialized, 'utf8');
    console.log(`[HintsManager] Successfully saved ${Object.keys(hintsIndex).length} hints to ${TMP_HINTS_STORE_PATH}`);
  } catch (tmpErr) {
    console.warn('[HintsManager] Note: Runtime disk persistence unavailable, hints cached in memory:', tmpErr.message);
  }
}

/**
 * Parse an Excel or CSV buffer and index the rows
 */
function processSpreadsheetRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return 0;

  let addedCount = 0;

  for (const row of rows) {
    // Map columns flexibly
    let paperId = '';
    let subject = '';
    let questionNumber = '';
    let questionId = '';
    let conceptHint = '';
    let setupHint = '';
    let mistakeDiagnosis = '';
    let solution = '';

    for (const [rawKey, val] of Object.entries(row)) {
      if (val === null || val === undefined) continue;
      const key = norm(rawKey);
      const strVal = String(val).trim();

      if (key === 'paperid' || key === 'testid' || key === 'paper' || key === 'test') {
        paperId = strVal;
      } else if (key === 'subject' || key === 'section') {
        subject = strVal;
      } else if (key === 'questionnumber' || key === 'questionno' || key === 'qno' || key === 'qnumber') {
        questionNumber = strVal;
      } else if (key === 'questionid' || key === 'qid') {
        questionId = strVal;
      } else if (key.includes('hint1') || key.includes('concept')) {
        conceptHint = strVal;
      } else if (key.includes('hint2') || key.includes('setup') || key.includes('formula')) {
        setupHint = strVal;
      } else if (key.includes('hint3') || key.includes('mistake') || key.includes('trap') || key.includes('diagnosis')) {
        mistakeDiagnosis = strVal;
      } else if (key.includes('solution') || key.includes('explanation') || key.includes('steps')) {
        solution = strVal;
      }
    }

    // Skip empty rows
    if (!conceptHint && !setupHint && !solution && !mistakeDiagnosis) continue;

    const hintEntry = {
      paperId: paperId || '*',
      subject: subject || 'General',
      questionNumber: questionNumber ? String(questionNumber) : '',
      questionId: questionId || '',
      conceptHint: conceptHint || 'Review core theory and standard formulas for this topic.',
      setupHint: setupHint || 'Write down the given quantities and state the starting equation.',
      mistakeDiagnosis: mistakeDiagnosis || 'Check for sign slips, unit conversions, or algebraic traps.',
      solution: solution || '',
      updatedAt: new Date().toISOString()
    };

    // Index by multiple keys for maximum retrieval accuracy
    if (paperId && subject && questionNumber) {
      const key = `${norm(paperId)}_${norm(subject)}_${norm(questionNumber)}`;
      hintsIndex[key] = hintEntry;
      addedCount++;
    }

    if (paperId && questionNumber) {
      const key = `${norm(paperId)}_${norm(questionNumber)}`;
      hintsIndex[key] = hintEntry;
    }

    if (questionId) {
      const key = norm(questionId);
      hintsIndex[key] = hintEntry;
    }

    if (subject && questionNumber && (!paperId || paperId === '*')) {
      const key = `general_${norm(subject)}_${norm(questionNumber)}`;
      hintsIndex[key] = hintEntry;
    }
  }

  persistHints();
  return addedCount;
}

/**
 * Import from a buffer (uploaded file)
 */
function importFromBuffer(buffer) {
  if (!XLSX) throw new Error('XLSX parser library not available');
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  let totalProcessed = 0;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet);
    totalProcessed += processSpreadsheetRows(rows);
  }

  return totalProcessed;
}

/**
 * Retrieve hint for a question
 */
function getHintForQuestion({ paperId, subject, questionNumber, questionId }) {
  // 1. Try paperId + subject + questionNumber
  if (paperId && subject && questionNumber) {
    const k1 = `${norm(paperId)}_${norm(subject)}_${norm(questionNumber)}`;
    if (hintsIndex[k1]) return hintsIndex[k1];
  }

  // 2. Try questionId
  if (questionId) {
    const k2 = norm(questionId);
    if (hintsIndex[k2]) return hintsIndex[k2];
  }

  // 3. Try paperId + questionNumber
  if (paperId && questionNumber) {
    const k3 = `${norm(paperId)}_${norm(questionNumber)}`;
    if (hintsIndex[k3]) return hintsIndex[k3];
  }

  // 4. Try general subject + questionNumber
  if (subject && questionNumber) {
    const k4 = `general_${norm(subject)}_${norm(questionNumber)}`;
    if (hintsIndex[k4]) return hintsIndex[k4];
  }

  return null;
}

/**
 * Save / index a hint into memory and persist to hintsStore.json
 */
function saveHintForQuestion({
  paperId,
  subject,
  questionNumber,
  questionId,
  conceptHint,
  setupHint,
  mistakeDiagnosis,
  solution,
  source = 'gemini'
}) {
  const pId = paperId || '*';
  const subj = subject || 'General';
  const qNum = questionNumber ? String(questionNumber) : '';
  const qId = questionId || '';

  const entry = {
    paperId: pId,
    subject: subj,
    questionNumber: qNum,
    questionId: qId,
    conceptHint: conceptHint || 'Review core theory and standard formulas for this topic.',
    setupHint: setupHint || 'Write down the given quantities and state the starting equation.',
    mistakeDiagnosis: mistakeDiagnosis || 'Check for sign slips, unit conversions, or algebraic traps.',
    solution: solution || '',
    source,
    updatedAt: new Date().toISOString()
  };

  if (pId && subj && qNum) {
    const k1 = `${norm(pId)}_${norm(subj)}_${norm(qNum)}`;
    hintsIndex[k1] = entry;
  }
  if (pId && qNum) {
    const k2 = `${norm(pId)}_${norm(qNum)}`;
    hintsIndex[k2] = entry;
  }
  if (qId) {
    const k3 = norm(qId);
    hintsIndex[k3] = entry;
  }
  if (subj && qNum && (!pId || pId === '*')) {
    const k4 = `general_${norm(subj)}_${norm(qNum)}`;
    hintsIndex[k4] = entry;
  }

  persistHints();
  return entry;
}

/**
 * Resolve local question image file path on disk
 */
function resolveQuestionImageFile({ paperId, subject, questionNumber, questionImage }) {
  const publicDir = path.resolve(__dirname, '../public');
  const exts = ['', '.png', '.jpg', '.jpeg', '.PNG', '.JPG', '.JPEG'];

  // 1. Direct from questionImage URL/path if provided
  if (questionImage && typeof questionImage === 'string') {
    const cleanImg = questionImage.replace(/^\/+/, '').split('?')[0];
    const candidatePath = path.resolve(publicDir, cleanImg);
    for (const ext of exts) {
      const full = candidatePath.endsWith(ext) ? candidatePath : `${candidatePath}${ext}`;
      if (fs.existsSync(full)) {
        return full;
      }
    }
  }

  // 2. From paperId + subject + questionNumber
  if (paperId && questionNumber) {
    const subjVariants = subject ? [
      subject,
      subject.toLowerCase(),
      subject.charAt(0).toUpperCase() + subject.slice(1).toLowerCase(),
      'physics', 'Physics',
      'chemistry', 'Chemistry',
      'maths', 'Maths', 'mathematics', 'Mathematics'
    ] : ['physics', 'chemistry', 'maths'];

    const paperVariants = [
      paperId,
      decodeURIComponent(paperId),
      paperId.replace(/\s+/g, '-').toLowerCase(),
      paperId.replace(/-/g, '_').toLowerCase(),
      paperId.replace(/(\d+)(?:st|nd|rd|th)/gi, '$1'),
      paperId.replace(/(\d+)(?:st|nd|rd|th)/gi, '$1').replace(/\s+/g, '-').toLowerCase()
    ];

    for (const p of paperVariants) {
      for (const s of subjVariants) {
        for (const ext of ['.png', '.jpg', '.jpeg', '.PNG', '.JPG']) {
          const testPath = path.resolve(publicDir, 'tests', p, s, `${questionNumber}${ext}`);
          if (fs.existsSync(testPath)) {
            return testPath;
          }
        }
      }
    }
  }

  return null;
}

/**
 * Clean and parse JSON response from Gemini
 */
function parseGeminiHintJson(raw) {
  if (!raw) return null;
  let cleaned = String(raw).trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/```\s*$/, '').trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch (e1) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (e2) {
        // parse fallback
      }
    }
  }
  return null;
}

/**
 * Generate hints with Google Gemini Free API and persist locally
 */
async function generateHintWithGemini({
  paperId,
  testId,
  subject,
  questionNumber,
  questionId,
  questionText,
  questionImage,
  options,
  userAnswer,
  correctAnswer,
  questionType
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[HintsManager] GEMINI_API_KEY not found in process.env. Skipping Gemini call.');
    return null;
  }

  const pId = paperId || testId || 'JEE Mock Test';
  const subj = subject || 'General';
  const qNum = questionNumber ? String(questionNumber) : '1';
  const qType = questionType || (correctAnswer && !isNaN(correctAnswer) ? 'Integer / Numerical' : 'Multiple Choice (MCQ)');

  let optionsStr = '';
  if (Array.isArray(options) && options.length > 0) {
    optionsStr = options.map(opt => {
      if (typeof opt === 'string') return opt;
      return `${opt.optionId || opt.optionKey || ''}: ${opt.optionText || opt.text || ''}`;
    }).join('\n');
  }

  const promptText = `You are an expert JEE (Joint Entrance Examination) Master Faculty and Coach.
A student attempted this question in their JEE Mock Test and clicked for problem-solving guidance.

QUESTION METADATA:
- Subject: ${subj}
- Paper / Test ID: ${pId}
- Question Number: ${qNum}
- Question Type: ${qType}
- Official Correct Answer: ${correctAnswer || 'Not specified'}
- Student's Submitted Answer: ${userAnswer && userAnswer !== 'Not Attempted' ? userAnswer : 'Not Attempted / Skipped'}
${questionText ? `- Question Text: ${questionText}\n` : ''}
${optionsStr ? `- Options:\n${optionsStr}\n` : ''}

TASK:
Write custom, highly accurate hints specifically tailored for THIS problem. Do not repeat instructions.

Return STRICTLY a JSON object with these 4 keys:
1. "conceptHint": Explain the fundamental physics/chemistry/math principle, law, or formula tested here. Provide key conceptual insight without giving away the final numerical value.
2. "setupHint": Provide the concrete mathematical formulation, governing equations, free-body diagram/reaction setup, and step 1 of the algebraic derivation.
3. "mistakeDiagnosis": Explain why choosing "${userAnswer || 'the wrong option'}" happens (e.g. algebraic sign slip, forgetting a factor, or boundary trap) or common pitfalls.
4. "solution": Provide the full step-by-step rigorous calculation and derivation arriving at the correct answer (${correctAnswer || 'the official answer'}).

IMPORTANT:
- Output valid JSON only.
- Write real, detailed scientific/mathematical explanations for each of the 4 fields.
- MATHEMATICAL & SYMBOL FORMATTING: Format formulas and variables cleanly using readable standard math notation (e.g. F_ext = 0, Δx, θ, α, β, √, ±, ², ³, →, ×, ÷) or clean inline math like $F_{ext} = 0$. Avoid broken or dangling LaTeX commands, raw backslashes, or confusing symbol errors.`;

  // Build multimodal parts if image exists
  const parts = [];
  const imageFilePath = resolveQuestionImageFile({
    paperId: pId,
    subject: subj,
    questionNumber: qNum,
    questionImage
  });

  if (imageFilePath) {
    try {
      const isJpg = imageFilePath.toLowerCase().endsWith('.jpg') || imageFilePath.toLowerCase().endsWith('.jpeg');
      const mimeType = isJpg ? 'image/jpeg' : 'image/png';
      const fileBuffer = fs.readFileSync(imageFilePath);
      parts.push({
        inlineData: {
          mimeType,
          data: fileBuffer.toString('base64')
        }
      });
      console.log(`[HintsManager] Attached question image to Gemini prompt: ${path.basename(imageFilePath)}`);
    } catch (imgErr) {
      console.warn(`[HintsManager] Failed reading question image file (${imageFilePath}):`, imgErr.message);
    }
  }

  parts.push({ text: promptText });

  const payload = {
    contents: [{ parts }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json'
    }
  };

  const MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.8-flash',
    'gemini-3.1-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-flash-latest'
  ];

  for (const model of MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    try {
      console.log(`[HintsManager] Requesting hint from Gemini (${model}) for Paper: ${pId} | Q${qNum} (${subj})...`);
      const response = await axios.post(url, payload, { timeout: 45000 });
      if (response.status === 200) {
        const rawContent = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawContent) {
          const parsed = parseGeminiHintJson(rawContent);
          if (parsed && (parsed.conceptHint || parsed.setupHint || parsed.solution)) {
            console.log(`[HintsManager] ✅ Successfully generated hint with ${model}! Caching locally...`);

            // Persist locally so future students retrieve instantly!
            const saved = saveHintForQuestion({
              paperId: pId,
              subject: subj,
              questionNumber: qNum,
              questionId,
              conceptHint: parsed.conceptHint,
              setupHint: parsed.setupHint,
              mistakeDiagnosis: parsed.mistakeDiagnosis,
              solution: parsed.solution,
              source: 'gemini'
            });

            return saved;
          }
        }
      }
    } catch (err) {
      const status = err.response?.status;
      if (status === 429) {
        console.warn(`[HintsManager] Gemini model ${model} rate-limited (429), trying next fallback model...`);
        continue;
      }
      console.warn(`[HintsManager] Gemini model ${model} error:`, err.response?.data?.error?.message || err.message);
    }
  }

  console.warn('[HintsManager] All Gemini models were unavailable or exhausted.');
  return null;
}


/**
 * Generate a clean Excel template file with instructions and sample rows
 */
function generateTemplateWorkbook() {
  if (!XLSX) return null;

  const sampleRows = [
    {
      'Paper ID': 'jee-main-2024-1st-feb-shift-1',
      'Subject': 'Physics',
      'Question Number': 1,
      'Question ID': 'physics-1',
      'Hint 1 (Concept)': 'Conservation of Linear Momentum applies when no net external horizontal force acts on the system ($F_{ext} = 0$).',
      'Hint 2 (Setup)': 'Equate total initial momentum to total final momentum: $m_1 v_1 + m_2 v_2 = (m_1 + m_2) V$. Take direction to the right as positive.',
      'Hint 3 (Common Trap)': 'Students often forget the negative sign for velocities moving in opposite directions or fail to account for kinetic energy loss in inelastic collisions.',
      'Detailed Solution': 'Step 1: System consists of block A (mass m) and block B (mass 2m).\nStep 2: Since surface is frictionless, P_initial = P_final.\nStep 3: m(v) + 2m(0) = (3m)V_f => V_f = v/3.'
    },
    {
      'Paper ID': 'jee-main-2024-1st-feb-shift-1',
      'Subject': 'Chemistry',
      'Question Number': 1,
      'Question ID': 'chemistry-1',
      'Hint 1 (Concept)': 'Recall Coordination Chemistry: Crystal Field Splitting Energy (CFSE) and spectrochemical series (strong field vs weak field ligands).',
      'Hint 2 (Setup)': 'Determine the oxidation state of the central metal atom. Count the d-electrons and write the $t_{2g}$ and $e_g$ electronic distribution.',
      'Hint 3 (Common Trap)': 'Assuming pairing occurs with weak field ligands like halides, or miscalculating the oxidation state when neutral ligands are involved.',
      'Detailed Solution': 'Step 1: Metal is Fe in +3 oxidation state (d5).\nStep 2: CN- is a strong field ligand, forcing pairing.\nStep 3: Configuration is t2g^5 eg^0 with 1 unpaired electron.'
    },
    {
      'Paper ID': 'jee-main-2024-1st-feb-shift-1',
      'Subject': 'Mathematics',
      'Question Number': 1,
      'Question ID': 'maths-1',
      'Hint 1 (Concept)': 'Use Definite Integral properties: King\'s Property $\\int_a^b f(x) dx = \\int_a^b f(a + b - x) dx$.',
      'Hint 2 (Setup)': 'Let $I = \\int_0^{\\pi/2} \\frac{\\sin^n(x)}{\\sin^n(x) + \\cos^n(x)} dx$. Apply King\'s property and add $I + I = 2I$.',
      'Hint 3 (Common Trap)': 'Attempting substitution or integration by parts directly without simplifying with definite integral symmetry.',
      'Detailed Solution': 'Step 1: $I = \\int_0^{\\pi/2} \\frac{\\sin(x)}{\\sin(x) + \\cos(x)} dx$.\nStep 2: $I = \\int_0^{\\pi/2} \\frac{\\cos(x)}{\\cos(x) + \\sin(x)} dx$.\nStep 3: $2I = \\int_0^{\\pi/2} 1 dx = \\frac{\\pi}{2} \\implies I = \\frac{\\pi}{4}$.'
    },
    {
      'Paper ID': '*',
      'Subject': 'Physics',
      'Question Number': 2,
      'Question ID': 'physics-2',
      'Hint 1 (Concept)': 'Work-Energy Theorem: Net work done by all forces equals change in kinetic energy: $W_{net} = \\Delta K$.',
      'Hint 2 (Setup)': 'Identify non-conservative work: $W_{nc} = \\Delta E_{mechanical} = (K_f + U_f) - (K_i + U_i)$.',
      'Hint 3 (Common Trap)': 'Forgetting that friction always dissipates mechanical energy ($W_{friction} < 0$).',
      'Detailed Solution': 'Step 1: $W_f = -\\mu mg d$.\nStep 2: $\\frac{1}{2}mv^2 - \\mu mg d = 0$.\nStep 3: $d = \\frac{v^2}{2\\mu g}$.'
    }
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);

  // Set column widths for comfortable editing
  ws['!cols'] = [
    { wch: 30 }, // Paper ID
    { wch: 15 }, // Subject
    { wch: 16 }, // Question Number
    { wch: 15 }, // Question ID
    { wch: 35 }, // Hint 1
    { wch: 40 }, // Hint 2
    { wch: 40 }, // Hint 3
    { wch: 50 }  // Detailed Solution
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Hints & Solutions');
  return wb;
}

/**
 * Ensure template file exists on disk in public folder
 */
function ensureTemplateOnDisk() {
  try {
    const wb = generateTemplateWorkbook();
    if (wb && XLSX) {
      const dir = path.dirname(TEMPLATE_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      XLSX.writeFile(wb, TEMPLATE_PATH);
      console.log(`[HintsManager] Excel template created at: ${TEMPLATE_PATH}`);
    }
  } catch (err) {
    console.warn('[HintsManager] Could not write template file to disk:', err.message);
  }
}

// Initial load
loadPersistedHints();
ensureTemplateOnDisk();

module.exports = {
  loadPersistedHints,
  importFromBuffer,
  getHintForQuestion,
  saveHintForQuestion,
  resolveQuestionImageFile,
  generateHintWithGemini,
  generateTemplateWorkbook,
  processSpreadsheetRows
};

