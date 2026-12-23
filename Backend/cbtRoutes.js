'use strict';

const fs = require('fs');
const path = require('path');
const {
  getHintForQuestion,
  importFromBuffer,
  generateTemplateWorkbook,
  processSpreadsheetRows,
  generateHintWithGemini
} = require('./hintsManager');

let XLSX;
try {
  XLSX = require('../node_modules/xlsx');
} catch {
  try {
    XLSX = require('xlsx');
  } catch (err) {
    // xlsx optional
  }
}

/**
 * Generate fallback guidance if neither Excel nor AI has a custom entry
 */
function getSmartFallbackHint(subject, questionType, userAnswer, correctAnswer) {
  const subj = (subject || 'General').toLowerCase();
  let concept = '';
  let setup = '';

  if (subj.includes('physic')) {
    concept = 'Review the governing physical laws (e.g. conservation of energy/momentum, Newton\'s laws, or Gauss\'s theorem) for this system.';
    setup = 'Draw a free body or circuit diagram. Write down the boundary conditions and express unknown quantities in terms of the given parameters.';
  } else if (subj.includes('chem')) {
    concept = 'Recall the underlying chemical principles (e.g. reaction mechanisms, electronic configuration, thermodynamic stability, or equilibrium conditions).';
    setup = 'Identify the active functional groups or reaction centers. Check oxidation states, steric hindrance, or Le Chatelier shift direction.';
  } else if (subj.includes('math')) {
    concept = 'Identify standard identities, standard substitution forms, or geometrical interpretations applicable to this equation/function.';
    setup = 'Simplify the expression: test symmetry, factorize, or substitute a variable before computing.';
  } else {
    concept = 'Focus on the core concept and formula tested by this question.';
    setup = 'Isolate the given parameters and set up the step-by-step relation before evaluating numerical values.';
  }

  const mistake = (userAnswer && userAnswer !== 'Not Attempted')
    ? `Selecting "${userAnswer}" is frequently caused by a sign/unit error, missing an edge constraint, or confusing two similar formulas.`
    : 'Reviewing the fundamental formula and setting up the variables step-by-step will help solve this.';

  return {
    conceptHint: concept,
    setupHint: setup,
    mistakeDiagnosis: mistake,
    solution: '',
    source: 'fallback'
  };
}

function registerCBTRoutes(app) {
  /**
   * GET /api/cbt/download-template
   * Downloads the Excel template with formatted columns and examples
   */
  app.get('/api/cbt/download-template', (req, res) => {
    try {
      const templatePath = path.resolve(__dirname, '../public/tests', 'hints_and_solutions_template.xlsx');
      if (fs.existsSync(templatePath)) {
        res.setHeader('Content-Disposition', 'attachment; filename="hints_and_solutions_template.xlsx"');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        return res.sendFile(templatePath);
      }

      if (XLSX) {
        const wb = generateTemplateWorkbook();
        const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
        res.setHeader('Content-Disposition', 'attachment; filename="hints_and_solutions_template.xlsx"');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        return res.send(buffer);
      }

      return res.status(404).json({ error: 'Template not available' });
    } catch (err) {
      console.error('[CBT Routes] Error sending template:', err);
      return res.status(500).json({ error: 'Failed to download template' });
    }
  });

  /**
   * POST /api/cbt/upload-hints
   * Upload an Excel sheet (.xlsx, .xls) or JSON rows with hints and solutions
   */
  app.post('/api/cbt/upload-hints', async (req, res) => {
    try {
      const { fileBase64, rows } = req.body;

      if (rows && Array.isArray(rows)) {
        const count = processSpreadsheetRows(rows);
        return res.json({
          success: true,
          count,
          message: `Successfully indexed ${count} question hints & solutions from rows.`
        });
      }

      if (fileBase64) {
        const buffer = Buffer.from(fileBase64, 'base64');
        const count = importFromBuffer(buffer);
        return res.json({
          success: true,
          count,
          message: `Successfully imported ${count} hints & solutions from the uploaded spreadsheet!`
        });
      }

      return res.status(400).json({
        success: false,
        error: 'Please provide fileBase64 (base64 string of .xlsx) or rows (array of records)'
      });
    } catch (err) {
      console.error('[CBT Routes] Error importing hints:', err);
      return res.status(500).json({
        success: false,
        error: `Import failed: ${err.message}`
      });
    }
  });

  /**
   * POST /api/cbt/generate-hint
   * Checks the local store (curated Excel / previously saved AI hints) first!
   * If found: returns instantly with 0 latency & 0 API cost.
   * If miss: calls Gemini Free API, generates 4-tier pedagogical hints, stores locally, and returns!
   * Fallback: if Gemini key is missing or quota exhausted, serves structured pedagogical guidance.
   */
  app.post('/api/cbt/generate-hint', async (req, res) => {
    try {
      const {
        paperId,
        testId,
        questionId,
        questionNumber,
        questionText,
        questionImage,
        subject,
        options,
        userAnswer,
        correctAnswer,
        questionType
      } = req.body;

      const pId = paperId || testId || '';
      console.log(`[CBT Hint] Querying hints for: Paper: ${pId} | Q${questionNumber} (${subject || 'General'})`);

      // 1. Check local persistent store first!
      const cached = getHintForQuestion({
        paperId: pId,
        subject,
        questionNumber,
        questionId
      });

      if (cached) {
        console.log(`[CBT Hint] ✅ Cache HIT from local store for Q${questionNumber} (Source: ${cached.source || 'local_store'})!`);
        return res.json({
          success: true,
          hints: {
            conceptHint: cached.conceptHint,
            setupHint: cached.setupHint,
            mistakeDiagnosis: cached.mistakeDiagnosis,
            solution: cached.solution || ''
          },
          source: cached.source || 'cache'
        });
      }

      // 2. Cache MISS: Generate with Gemini Free API and persist to local store
      console.log(`[CBT Hint] Cache MISS for Q${questionNumber}. Invoking Gemini Free API...`);
      const aiHint = await generateHintWithGemini({
        paperId: pId,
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
      });

      if (aiHint) {
        console.log(`[CBT Hint] ✅ Gemini generated and saved hints for Q${questionNumber} to local disk store!`);
        return res.json({
          success: true,
          hints: {
            conceptHint: aiHint.conceptHint,
            setupHint: aiHint.setupHint,
            mistakeDiagnosis: aiHint.mistakeDiagnosis,
            solution: aiHint.solution || ''
          },
          source: 'gemini'
        });
      }

      // 3. Graceful fallback if Gemini API key is missing or unavailable
      console.log(`[CBT Hint] Question Q${questionNumber} using structured fallback guidance.`);
      const fallback = getSmartFallbackHint(subject, questionType, userAnswer, correctAnswer);

      return res.json({
        success: true,
        hints: fallback,
        source: 'fallback'
      });

    } catch (error) {
      console.error('[CBT Hint] Error handling hint request:', error);
      const fallback = getSmartFallbackHint(req.body?.subject, req.body?.questionType, req.body?.userAnswer, req.body?.correctAnswer);
      return res.json({
        success: true,
        hints: fallback,
        source: 'fallback'
      });
    }
  });

  console.log('✅ Registered CBT routes (/api/cbt/generate-hint, /api/cbt/upload-hints, /api/cbt/download-template)');
}

module.exports = { registerCBTRoutes };
