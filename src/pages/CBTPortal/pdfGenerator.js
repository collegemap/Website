/**
 * CollegeMap Official PDF Generator for Test Analysis Reports
 * Features:
 * - Industry-leading deep performance diagnostics
 * - Official CollegeMap branding, header emblems & colors
 * - Comprehensive time distribution & pace diagnostics
 * - Subject-wise accuracy & score breakdown
 * - Question-by-question analysis with auto-scaled images & pedagogical insights
 * - Zero text overlap and clean pagination
 */

import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { generateTestAnalysisDOCX } from './docxGenerator';
import { formatCleanAnswer, TEST_FOLDER_ALIASES } from './testLoader';
import { COLLEGEMAP_PIN_LOGO } from '../../assets/logo/collegemap_pin_logo_b64';

/**
 * Format time in seconds to human-readable string
 * @param {number} seconds - Time in seconds
 * @returns {string} Formatted time string
 */
export const formatTime = (seconds) => {
  if (!seconds || seconds <= 0) return '0s';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`;
  } else if (mins > 0) {
    return `${mins}m ${secs}s`;
  } else {
    return `${secs}s`;
  }
};

/**
 * Convert image URL to base64 data URL
 * @param {string} imageUrl - URL of the image
 * @returns {Promise<string|null>} Base64 data URL
 */
const imageToBase64 = async (rawImageUrl) => {
  if (!rawImageUrl) return null;
  if (rawImageUrl.startsWith('data:')) return rawImageUrl;

  // Normalize aliases if URL contains un-normalized folder name
  let cleanUrl = rawImageUrl;
  if (TEST_FOLDER_ALIASES) {
    for (const [alias, real] of Object.entries(TEST_FOLDER_ALIASES)) {
      if (cleanUrl.includes(alias)) {
        cleanUrl = cleanUrl.replace(alias, real);
        break;
      }
    }
  }

  // Build candidate URLs with extensions if missing
  const urlsToTry = [];
  if (cleanUrl.match(/\.(png|jpe?g)$/i)) {
    urlsToTry.push(cleanUrl);
  } else {
    const basePath = cleanUrl.replace(/\.(png|jpe?g)$/i, '');
    urlsToTry.push(`${basePath}.png`, `${basePath}.jpg`, `${basePath}.jpeg`);
  }

  const tryFetchBase64 = (url) => new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 3000);

    fetch(url)
      .then(res => {
        if (!res.ok) throw new Error('Fetch failed');
        return res.blob();
      })
      .then(blob => {
        clearTimeout(timer);
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      })
      .catch(() => {
        // Fallback to Image element + Canvas
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          clearTimeout(timer);
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width || 400;
            canvas.height = img.naturalHeight || img.height || 200;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/jpeg', 0.85));
          } catch (e) {
            resolve(null);
          }
        };
        img.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        img.src = url;
      });
  });

  for (const url of urlsToTry) {
    const res = await tryFetchBase64(url);
    if (res) return res;
  }
  return null;
};

/**
 * Estimate JEE Main percentile based on score out of 300
 */
const estimateJEEPercentile = (score, maxMarks = 300) => {
  const normalized = maxMarks > 0 ? (score / maxMarks) * 300 : score;
  if (normalized >= 260) return '99.90 - 99.99 %ile (Top 1000 Rank)';
  if (normalized >= 230) return '99.60 - 99.89 %ile (NIT Trichy/Surathkal CSE Zone)';
  if (normalized >= 200) return '99.10 - 99.59 %ile (Top NITs CSE/ECE)';
  if (normalized >= 170) return '98.00 - 99.09 %ile (Top NITs Circuit Branches)';
  if (normalized >= 140) return '96.00 - 97.99 %ile (Good NITs Core / IIITs)';
  if (normalized >= 115) return '92.50 - 95.99 %ile (Qualifying Adv. / Tier-2 NITs)';
  if (normalized >= 90) return '87.00 - 92.49 %ile (Borderline Qualifying)';
  if (normalized >= 60) return '75.00 - 86.99 %ile (Foundation Building)';
  if (normalized >= 30) return '55.00 - 74.99 %ile (Needs Revision & Practice)';
  return '< 50.00 %ile (Focus on Fundamentals)';
};

/**
 * Strips raw LaTeX or unescaped markers for clean PDF printing
 * Converts symbols to pure ASCII to prevent %E or corrupted glyphs in standard jsPDF fonts
 */
const sanitizeForPDF = (str) => {
  if (!str) return '';
  return String(str)
    .replace(/^\$\$([\s\S]*)\$\$$/, '$1')
    .replace(/^\$([\s\S]*)\$$/, '$1')
    .replace(/\\frac\s*\{([^}]+)\}\s*\{([^}]+)\}/g, '($1/$2)')
    .replace(/\\sqrt\s*\{([^}]+)\}/g, 'sqrt($1)')
    .replace(/\\vec\s*\{([^}]+)\}/g, '$1')
    .replace(/\\text\s*\{([^}]+)\}/g, '$1')
    .replace(/\\mathrm\s*\{([^}]+)\}/g, '$1')
    .replace(/\\Delta/g, 'Delta')
    .replace(/\\times/g, 'x')
    .replace(/\\cdot/g, '*')
    .replace(/\\pm/g, '+/-')
    .replace(/\\mp/g, '-/+')
    .replace(/\\leq?/g, '<=')
    .replace(/\\geq?/g, '>=')
    .replace(/\\neq/g, '!=')
    .replace(/\\approx/g, '~=')
    .replace(/\\theta/g, 'theta')
    .replace(/\\alpha/g, 'alpha')
    .replace(/\\beta/g, 'beta')
    .replace(/\\lambda/g, 'lambda')
    .replace(/\\mu/g, 'mu')
    .replace(/\\pi/g, 'pi')
    .replace(/\\to/g, '->')
    .replace(/\\degree/g, ' deg')
    .replace(/_\{([^}]+)\}/g, '_$1')
    .replace(/\^\{([^}]+)\}/g, '^$1')
    .replace(/[{}]/g, '')
    .replace(/\$/g, '')
    // Clean unicode punctuation/symbols that corrupt into %E in standard jsPDF fonts
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2022]/g, '-')
    .replace(/[^\x20-\x7E\r\n\t]/g, '')
    .trim();
};

/**
 * Generate PDF report for test results
 * @param {Object} results - Test results object
 * @param {Object} testData - Test data object
 * @param {Object} imageUrls - Map of questionId to resolved image URLs
 * @param {Object} userProfile - User profile information
 * @returns {Promise<jsPDF>} Generated PDF document
 */
export const generateTestAnalysisPDF = async (results, testData, imageUrls = {}, userProfile = {}) => {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - (margin * 2);
  let yPosition = margin;

  // Primary Theme Colors (CollegeMap Official Palette)
  const COLOR_NAVY = [10, 34, 36];       // #0a2224 - Dark Teal / Navy
  const COLOR_TEAL = [16, 195, 188];     // #10c3bc - Bright Teal Accent
  const COLOR_DEEP_TEAL = [15, 118, 110];// #0f766e - Primary Brand Teal
  const COLOR_SUCCESS = [16, 185, 129];  // #10b981 - Green
  const COLOR_ERROR = [239, 68, 68];     // #ef4444 - Red
  const COLOR_WARN = [245, 158, 11];     // #f59e0b - Amber
  const COLOR_CARD_BG = [248, 250, 252]; // #f8fafc - Light slate card bg
  const COLOR_BORDER = [226, 232, 240];  // #e2e8f0 - Subtle card border
  const COLOR_TEXT = [15, 23, 42];       // #0f172a - Dark Slate Text
  const COLOR_MUTED = [100, 116, 139];   // #64748b - Muted text

  // Helper function to check and add new page
  const checkNewPage = (requiredHeight) => {
    if (yPosition + requiredHeight > pageHeight - margin - 12) {
      doc.addPage();
      yPosition = margin + 12; // Leave room for running header
      drawRunningHeader();
      return true;
    }
    return false;
  };

  // Helper function to draw running header on pages 2+
  const drawRunningHeader = () => {
    doc.setFillColor(...COLOR_NAVY);
    doc.rect(0, 0, pageWidth, 8, 'F');
    doc.setFillColor(...COLOR_TEAL);
    doc.rect(0, 8, pageWidth, 0.8, 'F');

    try {
      doc.addImage(COLLEGEMAP_PIN_LOGO, 'PNG', margin, 1.2, 4.6, 5.3);
    } catch (e) {
      // Continue if logo fails
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('COLLEGEMAP  |  JEE CBT PERFORMANCE & DIAGNOSTIC REPORT', margin + 6.2, 5.5);

    const paperTruncated = (testData.paperTitle || 'JEE Mock Test').slice(0, 45);
    doc.setFont('helvetica', 'normal');
    doc.text(paperTruncated, pageWidth - margin, 5.5, { align: 'right' });
  };

  // Helper function to add wrapped text and return exact consumed vertical height
  const addWrappedText = (text, x, y, maxWidth, fontSize = 9.5, align = 'left') => {
    const lines = doc.splitTextToSize(String(text), maxWidth);
    doc.setFontSize(fontSize);
    doc.text(lines, x, y, { align });
    return lines.length * (fontSize * 0.38); // mm consumed
  };

  // ==========================================
  // 1. DATA PREPARATION & CALCULATIONS
  // ==========================================
  const totalQuestions = results.totalQuestions || 75;
  const correctAnswers = results.correctAnswers || 0;
  const incorrectAnswers = results.incorrectAnswers || 0;
  const unattempted = results.unattempted ?? Math.max(0, totalQuestions - (correctAnswers + incorrectAnswers));
  const attemptedCount = correctAnswers + incorrectAnswers;
  const totalMarks = results.totalMarks || 0;
  const maxPossibleMarks = totalQuestions * 4;
  const accuracy = attemptedCount > 0 ? ((correctAnswers / attemptedCount) * 100).toFixed(1) : '0.0';
  const attemptRate = totalQuestions > 0 ? ((attemptedCount / totalQuestions) * 100).toFixed(1) : '0.0';
  const totalDuration = results.totalTestDuration || 0;
  const negativeMarksLost = incorrectAnswers * 1;
  const potentialScore = totalMarks + negativeMarksLost;
  const percentileEstimate = estimateJEEPercentile(totalMarks, maxPossibleMarks);

  // Time metrics calculations
  const questionDetails = results.questionDetails || [];
  let timeOnCorrect = 0;
  let timeOnIncorrect = 0;
  let timeOnUnattempted = 0;
  let rapidAttemptsCount = 0;   // < 45s
  let optimalAttemptsCount = 0; // 45s - 150s
  let overtimeAttemptsCount = 0; // > 150s

  questionDetails.forEach(q => {
    const t = q.timeSpent || 0;
    if (q.isCorrect) {
      timeOnCorrect += t;
    } else if (q.userAnswer && q.userAnswer !== 'Not Attempted') {
      timeOnIncorrect += t;
    } else {
      timeOnUnattempted += t;
    }

    if (q.userAnswer && q.userAnswer !== 'Not Attempted') {
      if (t < 45) rapidAttemptsCount++;
      else if (t <= 150) optimalAttemptsCount++;
      else overtimeAttemptsCount++;
    }
  });

  const avgTimePerCorrect = correctAnswers > 0 ? Math.round(timeOnCorrect / correctAnswers) : 0;
  const avgTimePerIncorrect = incorrectAnswers > 0 ? Math.round(timeOnIncorrect / incorrectAnswers) : 0;
  const avgTimePerQuestion = totalQuestions > 0 ? Math.round(totalDuration / totalQuestions) : 0;

  // Identify Best and Weakest Subject
  let strongestSubject = 'None';
  let weakestSubject = 'None';
  let highestAcc = -1;
  let lowestAcc = 999;

  if (results.sectionWiseResults) {
    Object.values(results.sectionWiseResults).forEach(sec => {
      const secAttempted = sec.correct + sec.incorrect;
      const secAcc = secAttempted > 0 ? (sec.correct / secAttempted) * 100 : 0;
      if (secAcc > highestAcc && sec.correct > 0) {
        highestAcc = secAcc;
        strongestSubject = `${sec.name} (${secAcc.toFixed(0)}% Acc)`;
      }
      if (secAcc < lowestAcc && secAttempted > 0) {
        lowestAcc = secAcc;
        weakestSubject = `${sec.name} (${secAcc.toFixed(0)}% Acc)`;
      }
    });
  }

  // ==========================================
  // 2. PAGE 1: COLLEGEMAP OFFICIAL HEADER
  // ==========================================
  // Top Header Banner
  doc.setFillColor(...COLOR_NAVY);
  doc.rect(0, 0, pageWidth, 42, 'F');

  // Turquoise Accent Stripe
  doc.setFillColor(...COLOR_TEAL);
  doc.rect(0, 42, pageWidth, 2.5, 'F');

  // Official CollegeMap Pin Logo
  const logoX = margin + 1;
  const logoY = 9.5;
  const logoW = 18;
  const logoH = 20.8; // Preserves exact 70x81 aspect ratio

  try {
    doc.addImage(COLLEGEMAP_PIN_LOGO, 'PNG', logoX, logoY, logoW, logoH);
  } catch (logoErr) {
    // Fallback if image rendering fails
    doc.setFillColor(...COLOR_DEEP_TEAL);
    doc.roundedRect(logoX, logoY, logoW, logoH, 3, 3, 'F');
    doc.setDrawColor(...COLOR_TEAL);
    doc.setLineWidth(0.6);
    doc.roundedRect(logoX, logoY, logoW, logoH, 3, 3, 'D');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('C', logoX + (logoW / 2), logoY + 14, { align: 'center' });
  }

  // Brand Name & Tagline
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('COLLEGEMAP', margin + 23, 17);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_TEAL);
  doc.text('BY IITIANS FOR FUTURE IITIANS  |  JEE CBT DIAGNOSTIC', margin + 23, 22);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(220, 230, 240);
  const paperTitleHeader = (testData.paperTitle || 'JEE Main Mock Test').length > 50 
    ? (testData.paperTitle || 'JEE Main Mock Test').slice(0, 50) + '...'
    : (testData.paperTitle || 'JEE Main Mock Test');
  doc.text(paperTitleHeader, margin + 23, 29);

  // Report Verification Badge (Top Right)
  const reportCode = `CM-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  doc.setFillColor(...COLOR_DEEP_TEAL);
  doc.roundedRect(pageWidth - margin - 42, 10, 42, 16, 2, 2, 'F');
  doc.setFontSize(7);
  doc.setTextColor(200, 230, 240);
  doc.text('REPORT ID', pageWidth - margin - 21, 14.5, { align: 'center' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(reportCode, pageWidth - margin - 21, 20.5, { align: 'center' });
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLOR_TEAL);
  doc.text('VERIFIED JEE DIAGNOSTIC', pageWidth - margin - 21, 24.5, { align: 'center' });

  yPosition = 50;

  // ==========================================
  // 3. CANDIDATE & TEST INFORMATION CARD
  // (Fixes text overlap with distinct columns!)
  // ==========================================
  const cardHeight = 26;
  doc.setFillColor(...COLOR_CARD_BG);
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, yPosition, contentWidth, cardHeight, 3, 3, 'FD');

  // Candidate Col 1
  const col1X = margin + 5;
  const col2X = margin + 95;
  let cardTextY = yPosition + 6;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_MUTED);
  doc.text('CANDIDATE INFORMATION', col1X, cardTextY);
  doc.text('TEST ADMINISTRATION', col2X, cardTextY);

  cardTextY += 5.5;

  // Row 1
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_TEXT);
  doc.text('Name:', col1X, cardTextY);
  doc.setFont('helvetica', 'normal');
  doc.text(userProfile.name || 'Student Candidate', col1X + 22, cardTextY);

  doc.setFont('helvetica', 'bold');
  doc.text('Test Date:', col2X, cardTextY);
  doc.setFont('helvetica', 'normal');
  doc.text(new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), col2X + 26, cardTextY);

  cardTextY += 4.8;

  // Row 2
  doc.setFont('helvetica', 'bold');
  doc.text('Email:', col1X, cardTextY);
  doc.setFont('helvetica', 'normal');
  const emailText = (userProfile.email || 'Not Provided').length > 32 
    ? (userProfile.email || 'Not Provided').slice(0, 30) + '...'
    : (userProfile.email || 'Not Provided');
  doc.text(emailText, col1X + 22, cardTextY);

  doc.setFont('helvetica', 'bold');
  doc.text('Total Time:', col2X, cardTextY);
  doc.setFont('helvetica', 'normal');
  doc.text(`${formatTime(totalDuration)} / 180m`, col2X + 26, cardTextY);

  cardTextY += 4.8;

  // Row 3
  doc.setFont('helvetica', 'bold');
  doc.text('Paper Type:', col1X, cardTextY);
  doc.setFont('helvetica', 'normal');
  doc.text('JEE Main CBT Pattern (75 Qs / 300 Marks)', col1X + 22, cardTextY);

  doc.setFont('helvetica', 'bold');
  doc.text('Fullscreen Exits:', col2X, cardTextY);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(results.fullscreenExitCount > 0 ? COLOR_ERROR[0] : COLOR_SUCCESS[0], results.fullscreenExitCount > 0 ? COLOR_ERROR[1] : COLOR_SUCCESS[1], results.fullscreenExitCount > 0 ? COLOR_ERROR[2] : COLOR_SUCCESS[2]);
  doc.text(String(results.fullscreenExitCount || 0), col2X + 26, cardTextY);

  yPosition += cardHeight + 8;

  // ==========================================
  // 4. EXECUTIVE SCORECARD
  // (4 KPI Cards in a Row)
  // ==========================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLOR_NAVY);
  doc.text('Overall Performance Summary & Key Metrics', margin, yPosition);
  yPosition += 5;

  const kpiCardWidth = (contentWidth - 9) / 4;
  const kpiCardHeight = 24;

  const kpis = [
    {
      title: 'NET SCORE',
      value: `${totalMarks}`,
      sub: `out of ${maxPossibleMarks}`,
      accent: COLOR_DEEP_TEAL
    },
    {
      title: 'ACCURACY',
      value: `${accuracy}%`,
      sub: `${correctAnswers} / ${attemptedCount} attempted`,
      accent: accuracy >= 75 ? COLOR_SUCCESS : accuracy >= 50 ? COLOR_WARN : COLOR_ERROR
    },
    {
      title: 'ATTEMPT RATE',
      value: `${attemptRate}%`,
      sub: `${attemptedCount} / ${totalQuestions} questions`,
      accent: COLOR_DEEP_TEAL
    },
    {
      title: 'MARKS LOST IN NEGATIVES',
      value: `-${negativeMarksLost}`,
      sub: `Potential Score: ${potentialScore}`,
      accent: negativeMarksLost > 0 ? COLOR_ERROR : COLOR_SUCCESS
    }
  ];

  kpis.forEach((kpi, idx) => {
    const kpiX = margin + idx * (kpiCardWidth + 3);
    doc.setFillColor(...COLOR_CARD_BG);
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.4);
    doc.roundedRect(kpiX, yPosition, kpiCardWidth, kpiCardHeight, 2.5, 2.5, 'FD');

    // Colored top border stripe
    doc.setFillColor(...kpi.accent);
    doc.rect(kpiX, yPosition, kpiCardWidth, 1.8, 'F');

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_MUTED);
    doc.text(kpi.title, kpiX + (kpiCardWidth / 2), yPosition + 6.5, { align: 'center' });

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...kpi.accent);
    doc.text(kpi.value, kpiX + (kpiCardWidth / 2), yPosition + 14, { align: 'center' });

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLOR_MUTED);
    doc.text(kpi.sub, kpiX + (kpiCardWidth / 2), yPosition + 20, { align: 'center' });
  });

  yPosition += kpiCardHeight + 7;

  // Percentile Banner
  doc.setFillColor(...COLOR_NAVY);
  doc.roundedRect(margin, yPosition, contentWidth, 10, 2, 2, 'F');
  doc.setTextColor(...COLOR_TEAL);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('PROJECTED JEE PERCENTILE BRACKET:', margin + 4, yPosition + 6.5);
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(percentileEstimate, margin + 70, yPosition + 6.5);

  yPosition += 15;

  // ==========================================
  // 5. SECTION-WISE PERFORMANCE MATRIX
  // ==========================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLOR_NAVY);
  doc.text('Subject-Wise Detailed Breakdown', margin, yPosition);
  yPosition += 4;

  const sectionTableData = [];
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalUnatt = 0;
  let totalSecMarks = 0;
  let totalSecTime = 0;

  if (results.sectionWiseResults) {
    Object.entries(results.sectionWiseResults).forEach(([secId, sec]) => {
      const secAttempted = (sec.correct || 0) + (sec.incorrect || 0);
      const secAcc = secAttempted > 0 ? `${((sec.correct / secAttempted) * 100).toFixed(0)}%` : '0%';
      const secMaxMarks = (sec.total || 25) * 4;
      const secTime = sec.timeSpent || 0;
      const secAvgQ = sec.total > 0 ? formatTime(Math.round(secTime / sec.total)) : '0s';

      totalCorrect += sec.correct || 0;
      totalIncorrect += sec.incorrect || 0;
      totalUnatt += sec.unattempted || 0;
      totalSecMarks += sec.marks || 0;
      totalSecTime += secTime;

      sectionTableData.push([
        sec.name || secId,
        String(sec.total || 0),
        String(secAttempted),
        String(sec.correct || 0),
        String(sec.incorrect || 0),
        String(sec.unattempted || 0),
        secAcc,
        `${sec.marks || 0} / ${secMaxMarks}`,
        formatTime(secTime),
        secAvgQ
      ]);
    });
  }

  // Summary Row
  sectionTableData.push([
    'TOTAL / OVERALL',
    String(totalQuestions),
    String(attemptedCount),
    String(totalCorrect),
    String(totalIncorrect),
    String(totalUnatt),
    `${accuracy}%`,
    `${totalMarks} / ${maxPossibleMarks}`,
    formatTime(totalSecTime || totalDuration),
    formatTime(avgTimePerQuestion)
  ]);

  autoTable(doc, {
    startY: yPosition,
    head: [['Subject', 'Total Qs', 'Att.', 'Correct', 'Incorrect', 'Unatt.', 'Accuracy', 'Score / Max', 'Time Spent', 'Avg/Q']],
    body: sectionTableData,
    theme: 'grid',
    headStyles: {
      fillColor: COLOR_NAVY,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center'
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
      1: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'center', textColor: COLOR_SUCCESS },
      4: { halign: 'center', textColor: COLOR_ERROR },
      5: { halign: 'center', textColor: COLOR_MUTED },
      6: { halign: 'center', fontStyle: 'bold' },
      7: { halign: 'center', fontStyle: 'bold' },
      8: { halign: 'center' },
      9: { halign: 'center' }
    },
    bodyStyles: {
      fontSize: 8,
      cellPadding: 2.2
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    margin: { left: margin, right: margin }
  });

  yPosition = doc.lastAutoTable.finalY + 8;

  // ==========================================
  // 6. DEEP DIAGNOSTIC INSIGHTS & TAKEAWAYS
  // (Coaching Analysis)
  // ==========================================
  checkNewPage(42);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLOR_NAVY);
  doc.text('Key Diagnostic Insights & Action Plan', margin, yPosition);
  yPosition += 5;

  const insightsBoxHeight = 32;
  doc.setFillColor(...COLOR_CARD_BG);
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, yPosition, contentWidth, insightsBoxHeight, 2.5, 2.5, 'FD');

  let insY = yPosition + 5;

  // Insight 1: Negative Marks Bleed
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_ERROR);
  doc.text('- Negative Marks Impact:', margin + 4, insY);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLOR_TEXT);
  const negInsight = negativeMarksLost > 0 
    ? `You incurred -${negativeMarksLost} negative marks from ${incorrectAnswers} wrong attempts. With 100% precision on attempted questions, your score would be ${potentialScore}. Eliminating wild guesses is your highest ROI lever.`
    : `Zero negative marks incurred! Excellent negative control. Your accuracy on attempted questions was clean.`;
  addWrappedText(negInsight, margin + 45, insY, contentWidth - 48, 8.5);
  insY += 7.5;

  // Insight 2: Subject Focus
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_DEEP_TEAL);
  doc.text('- Subject Balance:', margin + 4, insY);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLOR_TEXT);
  const subjInsight = `Strongest performance: ${strongestSubject}. Highest focus needed: ${weakestSubject}. In JEE Main, balanced scoring across all 3 subjects prevents percentile bottlenecks.`;
  addWrappedText(subjInsight, margin + 45, insY, contentWidth - 48, 8.5);
  insY += 7.5;

  // Insight 3: Speed / Pacing Warning (specifically addresses Image 2 where total time was 9s!)
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(totalDuration < 300 ? COLOR_WARN[0] : COLOR_DEEP_TEAL[0], totalDuration < 300 ? COLOR_WARN[1] : COLOR_DEEP_TEAL[1], totalDuration < 300 ? COLOR_WARN[2] : COLOR_DEEP_TEAL[2]);
  doc.text('- Test Pacing Analysis:', margin + 4, insY);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLOR_TEXT);
  const pacingInsight = totalDuration < 300
    ? `[Notice] Rapid Submission (${formatTime(totalDuration)}). In authentic JEE Main, 180 minutes should be utilized for question selection, step-by-step solving, and verification. Avoid rushing to build exam stamina.`
    : `Total test time spent: ${formatTime(totalDuration)}. Average of ${avgTimePerQuestion}s per question across the paper. Aim for 2m/Q in Physics, 1.5m/Q in Chemistry, and 2.5m/Q in Mathematics.`;
  addWrappedText(pacingInsight, margin + 45, insY, contentWidth - 48, 8.5);

  yPosition += insightsBoxHeight + 8;

  // ==========================================
  // 7. TIME DISTRIBUTION ANALYSIS
  // ==========================================
  checkNewPage(65);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLOR_NAVY);
  doc.text('In-Depth Time Distribution & Efficiency Matrix', margin, yPosition);
  yPosition += 5;

  // 3-Column Time Cards: Productive Time, Wasted Time, Unattempted Time
  const timeCardW = (contentWidth - 6) / 3;
  const timeCardH = 22;

  const timeCards = [
    {
      title: 'PRODUCTIVE TIME (CORRECT)',
      val: formatTime(timeOnCorrect),
      sub: `Avg: ${formatTime(avgTimePerCorrect)} / Correct Q`,
      accent: COLOR_SUCCESS
    },
    {
      title: 'WASTED TIME (INCORRECT)',
      val: formatTime(timeOnIncorrect),
      sub: `Avg: ${formatTime(avgTimePerIncorrect)} / Wrong Q (Trapped)`,
      accent: COLOR_ERROR
    },
    {
      title: 'UNATTEMPTED TIME',
      val: formatTime(timeOnUnattempted),
      sub: `${unattempted} Questions Skipped`,
      accent: COLOR_MUTED
    }
  ];

  timeCards.forEach((tc, i) => {
    const tcX = margin + i * (timeCardW + 3);
    doc.setFillColor(...COLOR_CARD_BG);
    doc.setDrawColor(...COLOR_BORDER);
    doc.roundedRect(tcX, yPosition, timeCardW, timeCardH, 2, 2, 'FD');

    doc.setFillColor(...tc.accent);
    doc.rect(tcX, yPosition, timeCardW, 1.5, 'F');

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_MUTED);
    doc.text(tc.title, tcX + (timeCardW / 2), yPosition + 5.5, { align: 'center' });

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...tc.accent);
    doc.text(tc.val, tcX + (timeCardW / 2), yPosition + 12.5, { align: 'center' });

    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLOR_MUTED);
    doc.text(tc.sub, tcX + (timeCardW / 2), yPosition + 18, { align: 'center' });
  });

  yPosition += timeCardH + 6;

  // Question Pace Diagnostic Table
  const paceTableData = [
    ['Rapid Attempts (< 45s)', String(rapidAttemptsCount), 'High probability of impulsive guessing or misreading questions.'],
    ['Optimal Pacing (45s - 150s)', String(optimalAttemptsCount), 'Ideal sweet-spot for calculation and conceptual verification.'],
    ['Overtime / Trapped (> 150s)', String(overtimeAttemptsCount), 'High time investment. Ensure questions yield positive returns.']
  ];

  autoTable(doc, {
    startY: yPosition,
    head: [['Pacing Category', 'Questions', 'Exam Strategy Takeaway']],
    body: paceTableData,
    theme: 'striped',
    headStyles: {
      fillColor: COLOR_DEEP_TEAL,
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8
    },
    columnStyles: {
      0: { fontStyle: 'bold', halign: 'left', cellWidth: 45 },
      1: { halign: 'center', cellWidth: 25, fontStyle: 'bold' },
      2: { halign: 'left' }
    },
    bodyStyles: {
      fontSize: 7.8,
      cellPadding: 2
    },
    margin: { left: margin, right: margin }
  });

  yPosition = doc.lastAutoTable.finalY + 10;

  // ==========================================
  // 8. QUESTION-BY-QUESTION DEEP ANALYSIS
  // (Fixes text overlap, perfectly scales images, clean bounds)
  // ==========================================
  checkNewPage(40);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_NAVY);
  doc.text('Question-Wise Performance & Solution Analysis', margin, yPosition);
  yPosition += 6;

  for (let i = 0; i < questionDetails.length; i++) {
    const question = questionDetails[i];
    const isCorrect = Boolean(question.isCorrect);
    const isUnattempted = !question.userAnswer || question.userAnswer === 'Not Attempted';
    const isIncorrect = !isCorrect && !isUnattempted;

    // Filter meaningful options (avoid redundant "A. A, B. B, C. C, D. D")
    const hasMeaningfulOptions = question.questionType !== 'integer' &&
      Array.isArray(question.options) &&
      question.options.length > 0 &&
      question.options.some(opt => {
        const txt = (opt.optionText || opt.text || '').trim();
        const id = (opt.optionId || opt.optionKey || '').trim();
        return txt && txt.toLowerCase() !== id.toLowerCase() && txt.toLowerCase() !== 'undefined' && txt.toLowerCase() !== 'null';
      });

    // Estimate question height to keep question + answer box together as an atomic card
    const cleanQText = question.questionText ? sanitizeForPDF(question.questionText) : '';
    const textLinesCount = cleanQText ? doc.splitTextToSize(cleanQText, contentWidth - 8).length : 0;
    const estTextH = textLinesCount * 3.8;
    const estOptionsH = hasMeaningfulOptions ? (question.options.length * 4.5 + 6) : 0;
    const estImgH = question.questionImage ? 45 : 0;
    const estTotalCardH = 12 + estImgH + estTextH + estOptionsH + 24 + 8;

    // If whole card fits on a single page, keep it together!
    if (yPosition + estTotalCardH > pageHeight - margin - 12) {
      if (estTotalCardH < pageHeight - margin - 20) {
        checkNewPage(9999); // Advance to fresh page
      } else {
        checkNewPage(45);
      }
    }

    // Question Header Bar
    const headerHeight = 7.5;
    doc.setFillColor(...COLOR_CARD_BG);
    doc.setDrawColor(...COLOR_BORDER);
    doc.roundedRect(margin, yPosition, contentWidth, headerHeight, 2, 2, 'FD');

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_TEXT);
    const secName = sanitizeForPDF(question.sectionName || 'General');
    const qTitle = `Q${question.questionNumber}  |  ${secName}${question.questionType ? ` (${question.questionType.toUpperCase()})` : ''}`;
    doc.text(qTitle, margin + 4, yPosition + 5);

    // Status Badge - Pure ASCII to prevent %E or corrupted glyphs in standard jsPDF fonts
    let badgeText = '';
    let badgeColor = COLOR_MUTED;
    if (isCorrect) {
      badgeText = 'CORRECT (+4)';
      badgeColor = COLOR_SUCCESS;
    } else if (isIncorrect) {
      badgeText = 'INCORRECT (-1)';
      badgeColor = COLOR_ERROR;
    } else {
      badgeText = 'UNATTEMPTED (0)';
      badgeColor = [100, 116, 139]; // Slate Gray
    }

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    const badgeTextWidth = doc.getTextWidth(badgeText);
    const badgeWidth = badgeTextWidth + 8; // 4mm padding on each side
    const badgeX = pageWidth - margin - badgeWidth - 2;

    doc.setFillColor(...badgeColor);
    doc.roundedRect(badgeX, yPosition + 1.2, badgeWidth, 5.2, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.text(badgeText, badgeX + (badgeWidth / 2), yPosition + 4.8, { align: 'center' });

    yPosition += headerHeight + 4;

    // Optional Question Image
    if (question.questionImage) {
      const imgKey = question.questionId;
      const imageUrl = imageUrls[imgKey] || question.questionImage;

      try {
        const base64Data = await imageToBase64(imageUrl);
        if (base64Data) {
          const maxImgWidth = contentWidth - 10;
          const maxImgHeight = 55; // mm

          // Probe dimensions
          const tempImg = new Image();
          await new Promise((resolve) => {
            tempImg.onload = resolve;
            tempImg.onerror = resolve;
            tempImg.src = base64Data;
          });

          const naturalW = tempImg.naturalWidth || tempImg.width || 400;
          const naturalH = tempImg.naturalHeight || tempImg.height || 150;
          const aspect = naturalW / naturalH;

          let renderW = maxImgWidth;
          let renderH = renderW / aspect;
          if (renderH > maxImgHeight) {
            renderH = maxImgHeight;
            renderW = renderH * aspect;
          }

          checkNewPage(renderH + 30);

          const imgX = margin + ((contentWidth - renderW) / 2);
          doc.addImage(base64Data, 'JPEG', imgX, yPosition, renderW, renderH);
          yPosition += renderH + 4;
        }
      } catch (err) {
        // Continue if image fails
      }
    }

    // Optional Question Text (sanitized of raw LaTeX symbols)
    if (cleanQText) {
      checkNewPage(12);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLOR_TEXT);
      const textH = addWrappedText(cleanQText, margin + 4, yPosition + 3, contentWidth - 8, 8.5);
      yPosition += textH + 4;
    }

    // Optional MCQ Options (only displayed if options contain meaningful text)
    if (hasMeaningfulOptions) {
      checkNewPage(15);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLOR_MUTED);
      doc.text('Options:', margin + 4, yPosition + 2);
      yPosition += 4.5;

      question.options.forEach(opt => {
        const optText = `${opt.optionId || opt.optionKey || ''}. ${sanitizeForPDF(opt.optionText || opt.text || '')}`;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...COLOR_TEXT);
        const optH = addWrappedText(optText, margin + 6, yPosition, contentWidth - 12, 7.8);
        yPosition += optH + 2;
      });
    }

    // Answer Details & Pedagogical Recommendation Box
    checkNewPage(24);
    const ansBoxY = yPosition;
    const ansBoxH = 22;

    doc.setFillColor(...COLOR_CARD_BG);
    doc.setDrawColor(...COLOR_BORDER);
    doc.roundedRect(margin, ansBoxY, contentWidth, ansBoxH, 2, 2, 'FD');

    const cleanUserAns = sanitizeForPDF(formatCleanAnswer(question.userAnswer || 'Not Attempted', question.questionType));
    const rawCorrect = question.questionType === 'integer'
      ? (question.correctIntegerAnswer ?? question.correctAnswer)
      : (question.correctAnswer || question.correctAnswerKeys);
    const cleanCorrectAns = sanitizeForPDF(formatCleanAnswer(rawCorrect, question.questionType));

    // Left Column: Candidate Answer & Correct Answer
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Your Answer:', margin + 4, ansBoxY + 5.2);

    doc.setFont('helvetica', 'bold');
    if (isCorrect) {
      doc.setTextColor(...COLOR_SUCCESS);
    } else if (isIncorrect) {
      doc.setTextColor(...COLOR_ERROR);
    } else {
      doc.setTextColor(...COLOR_MUTED);
    }
    const displayedUserAns = isUnattempted ? 'Not Attempted' : cleanUserAns;
    doc.text(displayedUserAns, margin + 28, ansBoxY + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Correct Answer:', margin + 4, ansBoxY + 11.2);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_SUCCESS);
    doc.text(cleanCorrectAns, margin + 28, ansBoxY + 11.2);

    // Middle Column: Time Spent & Marks Awarded
    const midColX = margin + 85;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Time Spent:', midColX, ansBoxY + 5.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLOR_TEXT);
    doc.text(formatTime(question.timeSpent || 0), midColX + 22, ansBoxY + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Marks Awarded:', midColX, ansBoxY + 11.2);
    doc.setFont('helvetica', 'bold');
    if (isCorrect) {
      doc.setTextColor(...COLOR_SUCCESS);
      doc.text('+4', midColX + 26, ansBoxY + 11.2);
    } else if (isIncorrect) {
      doc.setTextColor(...COLOR_ERROR);
      doc.text('-1', midColX + 26, ansBoxY + 11.2);
    } else {
      doc.setTextColor(...COLOR_MUTED);
      doc.text('0', midColX + 26, ansBoxY + 11.2);
    }

    // Performance Note Bottom Line
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_DEEP_TEAL);
    doc.text('Takeaway:', margin + 4, ansBoxY + 17.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLOR_TEXT);

    const qInsight = isCorrect
      ? 'Correct attempt (+4). Core concept understood and executed accurately.'
      : isIncorrect
      ? 'Incorrect attempt (-1). Review core formulas, verify algebraic signs, and avoid guessing.'
      : 'Unattempted (0). Review step-by-step solution in the CBT portal to convert this into a scoring topic.';
    doc.text(qInsight, margin + 22, ansBoxY + 17.5);

    yPosition = ansBoxY + ansBoxH + 6;

    // Separator line between questions
    if (i < questionDetails.length - 1) {
      doc.setDrawColor(...COLOR_BORDER);
      doc.setLineWidth(0.3);
      doc.line(margin, yPosition, pageWidth - margin, yPosition);
      yPosition += 4;
    }
  }

  // ==========================================
  // 9. RUNNING FOOTER ON ALL PAGES
  // ==========================================
  const pageCount = doc.internal.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);

    // Footer divider line
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.4);
    doc.line(margin, pageHeight - 9, pageWidth - margin, pageHeight - 9);

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLOR_MUTED);
    doc.text('CollegeMap Education  |  www.collegemap.in  |  By IITians for Future IITians', margin, pageHeight - 5);

    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - margin, pageHeight - 5, { align: 'right' });
  }

  return doc;
};

/**
 * Download or view PDF report in browser tab
 * @param {Object} results - Test results object
 * @param {Object} testData - Test data object
 * @param {Object} imageUrls - Map of questionId to resolved image URLs
 * @param {Object} userProfile - User profile information
 */
export const downloadTestAnalysisPDF = async (results, testData, imageUrls = {}, userProfile = {}) => {
  let loadingMsg = null;
  try {
    console.log('📄 Starting CollegeMap Test Diagnostic PDF generation...');

    // Show stylish loading message
    loadingMsg = document.createElement('div');
    loadingMsg.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#0a2224;border:2px solid #10c3bc;color:white;padding:18px 36px;border-radius:12px;z-index:99999;font-size:16px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,0.5);display:flex;align-items:center;gap:12px;font-family:sans-serif;';
    loadingMsg.innerHTML = '<span style="font-size:20px;">📊</span> Generating CollegeMap Test Diagnostic PDF...';
    document.body.appendChild(loadingMsg);

    const doc = await generateTestAnalysisPDF(results, testData, imageUrls, userProfile);
    const pdfBlob = doc.output('blob');
    const pdfUrl = URL.createObjectURL(pdfBlob);

    // Open PDF in new tab
    const newWindow = window.open(pdfUrl, '_blank');
    const cleanFileName = `CollegeMap_Test_Analysis_${(testData.paperTitle || 'JEE_Mock_Test').replace(/[^a-z0-9]/gi, '_')}.pdf`;

    if (newWindow) {
      setTimeout(() => URL.revokeObjectURL(pdfUrl), 3000);
    } else {
      // If popup blocked, download directly
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = cleanFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(pdfUrl), 2000);
    }

    if (loadingMsg && document.body.contains(loadingMsg)) {
      document.body.removeChild(loadingMsg);
    }
  } catch (pdfError) {
    console.error('❌ PDF generation error, trying DOCX fallback:', pdfError);
    if (loadingMsg && document.body.contains(loadingMsg)) {
      document.body.removeChild(loadingMsg);
    }
    // DOCX fallback
    await generateTestAnalysisDOCX(results, testData, imageUrls, userProfile);
  }
};
