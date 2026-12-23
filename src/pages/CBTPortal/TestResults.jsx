import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import './TestResults.scss';
import { downloadTestAnalysisPDF } from './pdfGenerator';
import { resolveImageUrl, formatCleanAnswer } from './testLoader';
import QuestionHintWidget from './QuestionHintWidget';
import MathRenderer from './MathRenderer';

const TestResults = ({ results, testData, imageUrls = {}, userProfile = {} }) => {
  const navigate = useNavigate();
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [resolvedImageUrls, setResolvedImageUrls] = useState({});
  const [googleSheetsUrl, setGoogleSheetsUrl] = useState(null);

  const formatTime = (seconds) => {
    if (!seconds) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}h ${mins}m ${secs}s`;
    } else if (mins > 0) {
      return `${mins}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  const getAverageTimePerQuestion = () => {
    if (!results.questionDetails || results.questionDetails.length === 0) return 0;
    const totalTime = results.questionDetails.reduce((sum, q) => sum + (q.timeSpent || 0), 0);
    return Math.floor(totalTime / results.questionDetails.length);
  };

  // Get Google Sheets URL from localStorage
  React.useEffect(() => {
    const sheetUrl = localStorage.getItem('lastTestSheetUrl');
    if (sheetUrl) {
      setGoogleSheetsUrl(sheetUrl);
    }
  }, []);

  // Resolve image URLs for display
  React.useEffect(() => {
    const resolveImages = async () => {
      const resolved = {};
      for (const question of results.questionDetails || []) {
        if (question.questionImage) {
          // Try to get from imageUrls first, then resolve
          let resolvedUrl = imageUrls[question.questionId];
          if (!resolvedUrl) {
            resolvedUrl = await resolveImageUrl(question.questionImage);
          }
          if (resolvedUrl) {
            resolved[question.questionId] = resolvedUrl;
          } else {
            // Fallback to original path with extensions
            const basePath = question.questionImage.replace(/\.(png|jpe?g)$/i, '');
            const extensions = ['.png', '.jpg', '.jpeg'];
            for (const ext of extensions) {
              const testUrl = `${basePath}${ext}`;
              try {
                const response = await fetch(testUrl, { method: 'GET' });
                if (response.ok) {
                  resolved[question.questionId] = testUrl;
                  break;
                }
              } catch (e) {
                // Continue to next extension
              }
            }
          }
        }
      }
      setResolvedImageUrls(resolved);
    };
    resolveImages();
  }, [results.questionDetails, imageUrls]);

  const handleDownloadPDF = async () => {
    try {
      console.log('📄 Generating PDF...');
      const allImageUrls = { ...imageUrls, ...resolvedImageUrls };
      await downloadTestAnalysisPDF(results, testData, allImageUrls, userProfile);
      console.log('✅ PDF downloaded successfully');
    } catch (error) {
      console.error('❌ Error downloading PDF:', error);
      alert('Failed to download PDF. Please check the console for details.');
    }
  };

  return (
    <div className="test-results">
      <motion.div
        className="results-container"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="results-header">
          <h1>Test Results</h1>
          <p>{testData.paperTitle}</p>
          {googleSheetsUrl && (
            <div className="google-sheets-link">
              <a 
                href={googleSheetsUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="sheets-link-button"
              >
                📊 View Results in Google Sheets
              </a>
            </div>
          )}
        </div>

        <div className="results-summary">
          <motion.div
            className="summary-card total-marks"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2 }}
          >
            <div className="card-icon">📊</div>
            <div className="card-content">
              <h3>Total Marks</h3>
              <p className="big-number">{results.totalMarks}</p>
              <p className="sub-text">out of {results.totalQuestions * 4}</p>
            </div>
          </motion.div>

          <motion.div
            className="summary-card correct"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3 }}
          >
            <div className="card-icon">✅</div>
            <div className="card-content">
              <h3>Correct</h3>
              <p className="big-number">{results.correctAnswers}</p>
              <p className="sub-text">out of {results.totalQuestions}</p>
            </div>
          </motion.div>

          <motion.div
            className="summary-card incorrect"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.4 }}
          >
            <div className="card-icon">❌</div>
            <div className="card-content">
              <h3>Incorrect</h3>
              <p className="big-number">{results.incorrectAnswers}</p>
              <p className="sub-text">out of {results.totalQuestions}</p>
            </div>
          </motion.div>

          <motion.div
            className="summary-card unattempted"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.5 }}
          >
            <div className="card-icon">🚪</div>
            <div className="card-content">
              <h3>Fullscreen Exits</h3>
              <p className="big-number">{results.fullscreenExitCount || 0}</p>
              <p className="sub-text">times exited</p>
            </div>
          </motion.div>

          <motion.div
            className="summary-card time-taken"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.6 }}
          >
            <div className="card-icon">⏱️</div>
            <div className="card-content">
              <h3>Total Time</h3>
              <p className="big-number">{formatTime(results.totalTestDuration)}</p>
              <p className="sub-text">Avg: {formatTime(getAverageTimePerQuestion())} per question</p>
            </div>
          </motion.div>
        </div>

        <div className="section-wise-results">
          <h2>Section-wise Performance</h2>
          <div className="sections-grid">
            {Object.entries(results.sectionWiseResults).map(([sectionId, sectionResult], index) => (
              <motion.div
                key={sectionId}
                className="section-result-card"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + index * 0.1 }}
              >
                <h3>{sectionResult.name}</h3>
                <div className="section-stats">
                  <div className="stat-item">
                    <span className="stat-label">Marks:</span>
                    <span className="stat-value">{sectionResult.marks}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">Correct:</span>
                    <span className="stat-value correct">{sectionResult.correct}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">Incorrect:</span>
                    <span className="stat-value incorrect">{sectionResult.incorrect}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">Unattempted:</span>
                    <span className="stat-value unattempted">{sectionResult.unattempted}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">Time Taken:</span>
                    <span className="stat-value time">{formatTime(sectionResult.timeSpent || 0)}</span>
                  </div>
                  <div className="stat-item">
                    <span className="stat-label">Avg Time/Question:</span>
                    <span className="stat-value time">
                      {formatTime(Math.floor((sectionResult.timeSpent || 0) / sectionResult.total))}
                    </span>
                  </div>
                </div>
                <div className="section-progress">
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${(sectionResult.correct / sectionResult.total) * 100}%`,
                        background: '#10c3bc'
                      }}
                    />
                  </div>
                  <span className="progress-text">
                    {sectionResult.correct}/{sectionResult.total} correct
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* AI Hints Callout Banner */}
        <div 
          className="hints-callout-banner" 
          onClick={() => setShowBreakdown(true)} 
          style={{ 
            cursor: 'pointer', 
            background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)', 
            border: '1.5px solid #10b981', 
            borderRadius: '12px', 
            padding: '16px 20px', 
            margin: '24px 0', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between', 
            flexWrap: 'wrap',
            gap: '12px' 
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '1.8rem' }}>💡</span>
            <div>
              <strong style={{ color: '#065f46', fontSize: '1.05rem', display: 'block' }}>
                AI powered Test Analysis
              </strong>
              <span style={{ color: '#047857', fontSize: '0.9rem' }}>
                Click below to view question-by-question concepts, formulas, and full step-by-step solutions.
              </span>
            </div>
          </div>
          <button 
            className="action-button breakdown" 
            style={{ margin: 0, whiteSpace: 'nowrap', backgroundColor: '#059669', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
            onClick={(e) => { e.stopPropagation(); setShowBreakdown(true); }}
          >
            Review Questions with Hints →
          </button>
        </div>

        <div className="results-actions">
          <button
            className="action-button download-pdf"
            onClick={handleDownloadPDF}
          >
            📥 Download Test Analysis PDF
          </button>
          <button
            className="action-button breakdown"
            onClick={() => setShowBreakdown(true)}
          >
            💡 View Question Breakdown &amp; AI Hints
          </button>
          <button
            className="action-button dashboard"
            onClick={() => navigate('/exams/dashboard')}
          >
            View Dashboard
          </button>
          <button
            className="action-button primary"
            onClick={() => navigate('/jee-mock-tests')}
          >
            Take Another Test
          </button>
          <button
            className="action-button secondary"
            onClick={() => navigate('/')}
          >
            Go to Home
          </button>
        </div>
      </motion.div>

      {/* Question Breakdown Modal */}
      <AnimatePresence>
        {showBreakdown && (
          <motion.div
            className="breakdown-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowBreakdown(false)}
          >
            <motion.div
              className="breakdown-modal"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="breakdown-header">
                <h2>Question Breakdown</h2>
                <button className="close-button" onClick={() => setShowBreakdown(false)}>✕</button>
              </div>
              <div className="breakdown-content">
                {results.questionDetails && results.questionDetails.map((question, index) => (
                  <div key={question.questionId} className="breakdown-question">
                    <div className="question-header-breakdown">
                      <span className="section-badge">{question.sectionName}</span>
                      <span className="question-number-badge">Question {question.questionNumber}</span>
                      <span className={`status-badge ${question.isCorrect ? 'correct' : question.userAnswer !== 'Not Attempted' ? 'incorrect' : 'unattempted'}`}>
                        {question.isCorrect ? '✓ Correct' : question.userAnswer !== 'Not Attempted' ? '✗ Incorrect' : '○ Unattempted'}
                      </span>
                      <span className="time-badge">⏱️ {formatTime(question.timeSpent)}</span>
                    </div>

                    {question.questionImage && (
                      <div className="question-image-container">
                        <img 
                          src={resolvedImageUrls[question.questionId] || imageUrls[question.questionId] || 
                               (question.questionImage.match(/\.(png|jpe?g)$/i) ? question.questionImage : `${question.questionImage}.png`)} 
                          alt={`Question ${question.questionNumber}`} 
                          className="question-image"
                          onError={(e) => {
                            // Try different extensions if current fails
                            const basePath = question.questionImage.replace(/\.(png|jpe?g)$/i, '');
                            const extensions = ['.png', '.jpg', '.jpeg'];
                            let currentExt = 0;
                            
                            const tryNextExtension = () => {
                              if (currentExt < extensions.length) {
                                const testUrl = `${basePath}${extensions[currentExt]}`;
                                const testImg = new Image();
                                testImg.onload = () => {
                                  e.target.src = testUrl;
                                  setResolvedImageUrls(prev => ({
                                    ...prev,
                                    [question.questionId]: testUrl
                                  }));
                                };
                                testImg.onerror = () => {
                                  currentExt++;
                                  tryNextExtension();
                                };
                                testImg.src = testUrl;
                              } else {
                                // Try resolveImageUrl as last resort
                                resolveImageUrl(question.questionImage).then(url => {
                                  if (url) {
                                    e.target.src = url;
                                    setResolvedImageUrls(prev => ({
                                      ...prev,
                                      [question.questionId]: url
                                    }));
                                  }
                                });
                              }
                            };
                            
                            tryNextExtension();
                          }}
                        />
                      </div>
                    )}

                    <div className="question-text-breakdown">
                      <MathRenderer text={question.questionText} />
                    </div>

                    {/* Display options breakdown only when options contain meaningful distinct text */}
                    {question.questionType !== 'integer' && question.options && question.options.some(opt => 
                      opt.optionText && 
                      opt.optionText.trim() !== '' && 
                      opt.optionText.trim().toLowerCase() !== 'undefined' && 
                      opt.optionText.trim().toLowerCase() !== (opt.optionId || '').toLowerCase()
                    ) && (
                      <div className="options-breakdown">
                        {question.options.map((option) => (
                          <div key={option.optionKey || option.optionId} className="option-item">
                            <strong>{option.optionId}.</strong> {option.optionText}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="answer-comparison">
                      <div className="answer-row">
                        <span className="answer-label">Your Answer:</span>
                        <span className={`answer-value ${question.isCorrect ? 'correct' : question.userAnswer !== 'Not Attempted' ? 'incorrect' : 'unattempted'}`}>
                          {formatCleanAnswer(question.userAnswer, question.questionType)}
                        </span>
                      </div>
                      <div className="answer-row">
                        <span className="answer-label">Correct Answer:</span>
                        <span className="answer-value correct-answer">
                          {formatCleanAnswer(
                            question.questionType === 'integer'
                              ? (question.correctIntegerAnswer ?? question.correctAnswer)
                              : (question.correctAnswer || question.correctAnswerKeys),
                            question.questionType
                          )}
                        </span>
                      </div>
                      <div className="answer-row">
                        <span className="answer-label">Marks Obtained:</span>
                        <span className={`answer-value ${question.marks >= 0 ? 'positive' : 'negative'}`}>
                          {question.marks > 0 ? `+${question.marks}` : question.marks}
                        </span>
                      </div>
                    </div>

                    <QuestionHintWidget question={question} testId={testData?.paperId || results?.testId} />
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TestResults;
