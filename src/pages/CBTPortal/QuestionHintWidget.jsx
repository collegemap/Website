import React, { useState, useEffect } from 'react';
import './QuestionHintWidget.scss';
import { formatCleanAnswer } from './testLoader';
import MathRenderer from './MathRenderer';

const getApiBaseUrl = () => {
  if (process.env.REACT_APP_COLLEGEMAP_API_URL) return process.env.REACT_APP_COLLEGEMAP_API_URL;
  if (process.env.REACT_APP_API_URL) return process.env.REACT_APP_API_URL;
  if (process.env.REACT_APP_URL) return process.env.REACT_APP_URL;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:4000';
  }
  return 'https://backend-college-map.vercel.app';
};

const QuestionHintWidget = ({ question, testId }) => {
  const [hints, setHints] = useState(null);
  const [level, setLevel] = useState(0); // 0 = closed, 1 = concept, 2 = setup, 3 = mistake, 4 = full solution
  const [loading, setLoading] = useState(false);

  const pId = question?.paperId || question?.testId || testId || '';
  const qNum = question?.questionNumber || '';
  const storageKey = pId && qNum 
    ? `cbt_hint_${pId}_${question?.sectionName || question?.subject || ''}_${qNum}`
    : (question?.questionId ? `cbt_hint_${question.questionId}` : null);

  const maxLevels = hints?.solution ? 4 : 3;

  // Check cached hint in browser localStorage / sessionStorage first
  useEffect(() => {
    if (!storageKey) return;
    try {
      const cached = localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey);
      if (cached) {
        setHints(JSON.parse(cached));
      }
    } catch {
      // Ignore storage read error
    }
  }, [storageKey]);

  const handleRequestHint = async () => {
    // If hints already loaded, reveal next level
    if (hints) {
      setLevel(prev => Math.min(prev + 1, maxLevels));
      return;
    }

    setLoading(true);

    try {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/cbt/generate-hint`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          paperId: pId,
          testId: testId || pId,
          questionId: question.questionId,
          questionNumber: question.questionNumber,
          questionText: question.questionText || '',
          questionImage: question.questionImage || question.imagePath || '',
          subject: question.sectionName || question.subject || '',
          options: question.options || [],
          userAnswer: formatCleanAnswer(question.userAnswer || '', question.questionType),
          correctAnswer: formatCleanAnswer(
            question.questionType === 'integer'
              ? (question.correctIntegerAnswer ?? question.correctAnswer)
              : (question.correctAnswer || question.correctAnswerKeys),
            question.questionType
          ),
          questionType: question.questionType || ''
        })
      });

      const data = await res.json();
      if (data && data.success && data.hints) {
        setHints(data.hints);
        setLevel(1);
        if (storageKey) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(data.hints));
            sessionStorage.setItem(storageKey, JSON.stringify(data.hints));
          } catch {
            // Ignore storage quota
          }
        }
      } else {
        throw new Error(data?.error || 'Unable to fetch hint');
      }
    } catch (err) {
      console.warn('[QuestionHintWidget] Hint request failed, using fallback:', err.message);
      const fallback = {
        conceptHint: `Review fundamental ${question.sectionName || question.subject || 'JEE'} definitions and formulas related to this question.`,
        setupHint: 'Identify all given parameters and write down the governing formula. Pay close attention to signs, SI units, and boundary conditions.',
        mistakeDiagnosis: `Choosing "${question.userAnswer || 'this option'}" often results from an algebraic sign slip or misinterpreting the question statement.`,
        solution: ''
      };
      setHints(fallback);
      setLevel(1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="question-hint-widget">
      {level === 0 ? (
        <button
          className="hint-trigger-btn"
          onClick={handleRequestHint}
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="hint-spinner" />
              <span>Loading Hints...</span>
            </>
          ) : (
            <>
              <span>💡</span>
              <span>{question?.isCorrect ? 'View Solution & Concepts' : 'Need a Hint to Solve?'}</span>
            </>
          )}
        </button>
      ) : (
        <div className="hints-container">
          <div className="hint-header">
            <span className="hint-title">
              <span>💡</span>
              <span>Problem Solving Guide</span>
              {hints?.solution && <span className="solution-available-tag">Includes Solution</span>}
            </span>
            <span className="hint-progress-tag">Level {level} of {maxLevels}</span>
          </div>

          {/* Level 1: Concept */}
          {level >= 1 && hints?.conceptHint && (
            <div className="hint-box concept">
              <span className="hint-label">Step 1: Core Concept</span>
              <div className="hint-content">
                <MathRenderer text={hints.conceptHint} />
              </div>
            </div>
          )}

          {/* Level 2: Setup / Formula */}
          {level >= 2 && hints?.setupHint && (
            <div className="hint-box setup">
              <span className="hint-label">Step 2: Mathematical Setup</span>
              <div className="hint-content">
                <MathRenderer text={hints.setupHint} />
              </div>
            </div>
          )}

          {/* Level 3: Mistake Diagnosis */}
          {level >= 3 && hints?.mistakeDiagnosis && (
            <div className="hint-box diagnosis">
              <span className="hint-label">Step 3: Why Your Answer Was Off</span>
              <div className="hint-content">
                <MathRenderer text={hints.mistakeDiagnosis} />
              </div>
            </div>
          )}

          {/* Level 4: Detailed Solution */}
          {level >= 4 && hints?.solution && (
            <div className="hint-box solution">
              <span className="hint-label">Step 4: Detailed Step-by-Step Solution</span>
              <div className="hint-content solution-content">
                <MathRenderer text={hints.solution} />
              </div>
            </div>
          )}

          <div className="hint-actions">
            {level < maxLevels ? (
              <button
                className="next-hint-btn"
                onClick={() => setLevel(prev => prev + 1)}
              >
                {level === 1 && 'Still stuck? Reveal Mathematical Setup →'}
                {level === 2 && 'Why did my answer fail? Reveal Trap Analysis →'}
                {level === 3 && hints?.solution && '📖 View Detailed Step-by-Step Solution →'}
              </button>
            ) : (
              <span className="all-unlocked-badge">✓ All hints & solutions unlocked. Try re-solving!</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default QuestionHintWidget;
