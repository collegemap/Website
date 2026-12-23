import React from 'react';

/**
 * Cleanly formats a LaTeX math string into safe readable HTML
 * when KaTeX is not loaded or for mixed expressions.
 */
export const formatMathFallback = (mathStr) => {
  if (!mathStr) return '';
  let s = String(mathStr).trim();

  // Remove surrounding $, $$, \(, \)
  s = s.replace(/^\$\$([\s\S]*)\$\$$/, '$1')
       .replace(/^\$([\s\S]*)\$$/, '$1')
       .replace(/^\\\(([\s\S]*)\\\)$/, '$1')
       .replace(/^\\\[([\s\S]*)\\\]$/, '$1');

  // Fractions: \frac{a}{b} -> (a / b)
  s = s.replace(/\\frac\s*\{([^}]+)\}\s*\{([^}]+)\}/g, '($1 / $2)');

  // Square roots: \sqrt{x} -> √(x)
  s = s.replace(/\\sqrt\s*\{([^}]+)\}/g, '√($1)');

  // Vectors: \vec{v} -> v⃗
  s = s.replace(/\\vec\s*\{([^}]+)\}/g, '$1\u20D7');

  // Text/mathrm/mathbf
  s = s.replace(/\\text\s*\{([^}]+)\}/g, '$1');
  s = s.replace(/\\mathrm\s*\{([^}]+)\}/g, '$1');
  s = s.replace(/\\mathbf\s*\{([^}]+)\}/g, '<b>$1</b>');
  s = s.replace(/\\mathit\s*\{([^}]+)\}/g, '<i>$1</i>');

  // Common Greek letters
  const greek = {
    '\\alpha': 'α', '\\beta': 'β', '\\gamma': 'γ', '\\Gamma': 'Γ',
    '\\delta': 'δ', '\\Delta': 'Δ', '\\epsilon': 'ε', '\\varepsilon': 'ε',
    '\\zeta': 'ζ', '\\eta': 'η', '\\theta': 'θ', '\\Theta': 'Θ',
    '\\lambda': 'λ', '\\Lambda': 'Λ', '\\mu': 'μ', '\\nu': 'ν',
    '\\xi': 'ξ', '\\pi': 'π', '\\Pi': 'Π', '\\rho': 'ρ',
    '\\sigma': 'σ', '\\Sigma': 'Σ', '\\tau': 'τ', '\\phi': 'φ',
    '\\Phi': 'Φ', '\\chi': 'χ', '\\psi': 'ψ', '\\omega': 'ω', '\\Omega': 'Ω'
  };
  Object.entries(greek).forEach(([cmd, sym]) => {
    s = s.replaceAll(cmd, sym);
  });

  // Common math symbols & operators
  const symbols = {
    '\\times': '×', '\\cdot': '·', '\\div': '÷', '\\pm': '±', '\\mp': '∓',
    '\\leq': '≤', '\\le': '≤', '\\geq': '≥', '\\ge': '≥', '\\neq': '≠',
    '\\approx': '≈', '\\propto': '∝', '\\infty': '∞', '\\to': '→',
    '\\rightarrow': '→', '\\leftarrow': '←', '\\sum': '∑', '\\prod': '∏',
    '\\int': '∫', '\\partial': '∂', '\\nabla': '∇', '\\circ': '°',
    '\\degree': '°', '\\parallel': '∥', '\\perp': '⊥', '\\angle': '∠'
  };
  Object.entries(symbols).forEach(([cmd, sym]) => {
    s = s.replaceAll(cmd, sym);
  });

  // Subscripts: _{ext} or _ext or _1
  s = s.replace(/_\{([^}]+)\}/g, '<sub>$1</sub>');
  s = s.replace(/_([a-zA-Z0-9]+)/g, '<sub>$1</sub>');

  // Superscripts: ^{2} or ^2 or ^{-1}
  s = s.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>');
  s = s.replace(/\^([0-9a-zA-Z+-]+)/g, '<sup>$1</sup>');

  // Variables like F or m followed by subscript e.g. F<sub>ext</sub>: make base italic if single letter
  s = s.replace(/\b([A-Za-z])(?=<sub>|<sup>)/g, '<i>$1</i>');

  // Remove any remaining raw backslashes and stray braces
  s = s.replace(/\\([a-zA-Z]+)/g, '$1');
  s = s.replace(/[{}]/g, '');

  return s;
};

/**
 * Renders a single math token using window.katex if available,
 * otherwise falls back to formatMathFallback.
 */
export const renderMathToken = (expr, isDisplay = false) => {
  if (typeof window !== 'undefined' && window.katex && typeof window.katex.renderToString === 'function') {
    try {
      // Clean up common issues before passing to katex
      let clean = expr.trim()
        .replace(/^\$\$([\s\S]*)\$\$$/, '$1')
        .replace(/^\$([\s\S]*)\$$/, '$1')
        .replace(/^\\\(([\s\S]*)\\\)$/, '$1')
        .replace(/^\\\[([\s\S]*)\\\]$/, '$1');

      // Common auto-fixes for Gemini math output
      // e.g. F_{ext} -> if ext is multiple letters, KaTeX might want F_{\text{ext}}
      clean = clean.replace(/_\{([a-zA-Z]{2,})\}/g, '_{\\text{$1}}');

      const html = window.katex.renderToString(clean, {
        displayMode: isDisplay,
        throwOnError: false
      });
      return <span className={isDisplay ? "cbt-math-block" : "cbt-math-inline"} dangerouslySetInnerHTML={{ __html: html }} />;
    } catch (e) {
      // fallback on error
    }
  }

  // Fallback rendering
  const fallbackHtml = formatMathFallback(expr);
  return (
    <span
      className={isDisplay ? "cbt-math-block fallback" : "cbt-math-inline fallback"}
      dangerouslySetInnerHTML={{ __html: fallbackHtml }}
    />
  );
};

/**
 * Parses a paragraph of text containing embedded math ($...$ or $$...$$)
 * and returns React elements.
 */
export const renderMixedMathText = (text) => {
  if (!text) return null;
  const str = String(text);

  // Split by $$...$$ (block math) and $...$ (inline math)
  // Regex matches:
  // 1. $$([\s\S]+?)$$
  // 2. \$([^\$\n]+?)\$
  // 3. \\\[([\s\S]+?)\\\]
  // 4. \\\(([\s\S]+?)\\\)
  const mathRegex = /(\$\$[\s\S]+?\$\$|\$[^\$\n]+?\$|\\\[[\s\S]+?\\\]|\\\([^\(\n]+?\\\))/g;
  const parts = str.split(mathRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('$$') && part.endsWith('$$')) {
      const math = part.slice(2, -2);
      return <span key={idx}>{renderMathToken(math, true)}</span>;
    }
    if (part.startsWith('\\[') && part.endsWith('\\]')) {
      const math = part.slice(2, -2);
      return <span key={idx}>{renderMathToken(math, true)}</span>;
    }
    if (part.startsWith('$') && part.endsWith('$')) {
      const math = part.slice(1, -1);
      return <span key={idx}>{renderMathToken(math, false)}</span>;
    }
    if (part.startsWith('\\(') && part.endsWith('\\)')) {
      const math = part.slice(2, -2);
      return <span key={idx}>{renderMathToken(math, false)}</span>;
    }

    // Check if plain text itself has loose subscripts/superscripts or LaTeX like \Delta or F_{ext}
    if (/\\(Delta|alpha|beta|theta|pi|times|pm|le|ge|neq|frac|vec|sqrt)|_[a-zA-Z0-9{}]|\^[0-9{}]/.test(part)) {
      // Clean loose formula symbols in text
      const cleaned = formatMathFallback(part);
      return <span key={idx} dangerouslySetInnerHTML={{ __html: cleaned }} />;
    }

    return <span key={idx}>{part}</span>;
  });
};

/**
 * Main MathRenderer component:
 * Formats multiple lines, bolding, bullet points, and math notation.
 */
const MathRenderer = ({ text, className = '' }) => {
  if (!text) return null;

  const lines = String(text).split('\n');

  return (
    <div className={`cbt-math-renderer ${className}`}>
      {lines.map((line, lIdx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={lIdx} style={{ height: '8px' }} />;
        }

        // Check if line is a bullet or step
        const isBullet = /^[•\-\*]\s+/.test(trimmed);
        const isNumbered = /^\d+[\.\)]\s+/.test(trimmed);
        const lineContent = isBullet ? trimmed.replace(/^[•\-\*]\s+/, '') :
                            isNumbered ? trimmed.replace(/^\d+[\.\)]\s+/, '') : trimmed;

        return (
          <div
            key={lIdx}
            className={`math-line ${isBullet ? 'is-bullet' : ''} ${isNumbered ? 'is-numbered' : ''}`}
            style={{
              marginBottom: '6px',
              lineHeight: '1.6',
              paddingLeft: isBullet || isNumbered ? '16px' : '0'
            }}
          >
            {isBullet && <span style={{ marginRight: '6px', color: '#059669' }}>•</span>}
            {isNumbered && (
              <span style={{ marginRight: '6px', fontWeight: 600, color: '#059669' }}>
                {trimmed.match(/^\d+[\.\)]/)[0]}
              </span>
            )}
            {renderMixedMathText(lineContent)}
          </div>
        );
      })}
    </div>
  );
};

export default MathRenderer;

