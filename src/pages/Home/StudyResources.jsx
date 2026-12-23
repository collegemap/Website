import React from 'react';
import { Link } from 'react-router-dom';

const StudyResources = () => {
  return (
    <section className="study-resources">
      <div className="container">
        <h2 className="section-title">Study Resources</h2>
        <p className="section-subtitle">Top quality resources for <strong>free</strong>, curated by <strong>IITians</strong></p>
        <div className="batches-grid">
          
          <div className="batch-card resource-card-1">
            <div className="batch-year resource-header-1">JEE Busters</div>
            <div className="batch-content">
              <h3 className="batch-title">Game of Strategy</h3>
              <p className="batch-description">Exclusive support resources to help you ACE in the game of JEE- only from the best IITians</p>
              <ul className="batch-features">
                <li>✓ JEE Mains syllabus tracker</li>
                <li>✓ Formula sheets</li>
                <li>✓ Strategic guidance resources</li>
                <li>✓ and much more...</li>
              </ul>
              <Link className="batch-btn primary" style={{ display: 'inline-block', textAlign: 'center', textDecoration: 'none' }} to="/resources">Get TOP material</Link>
            </div>
          </div>

          <div className="batch-card resource-card-2">
            <div className="batch-year resource-header-2">Short notes</div>
            <div className="batch-content">
              <h3 className="batch-title">Chapter-wise overview</h3>
              <p className="batch-description">Quick summary of all chapters for last minute revision</p>
              <ul className="batch-features">
                <li>✓ Chapter-wise coverage</li>
                <li>✓ Important formulas and diagrams</li>
                <li>✓ Mains to advanced level</li>
              </ul>
              <Link className="batch-btn primary" style={{ display: 'inline-block', textAlign: 'center', textDecoration: 'none' }} to="/resources">FREE Short Notes</Link>
            </div>
          </div>

          <div className="batch-card resource-card-3">
            <div className="batch-year resource-header-3">Practice Sheets</div>
            <div className="batch-content">
              <h3 className="batch-title">Chapter-wise worksheets</h3>
              <p className="batch-description">Exclusive worksheets with progressive difficulty, for TOP tier preparation</p>
              <ul className="batch-features">
                <li>✓ 150+ questions per chapter</li>
                <li>✓ Full coverage of every chapter</li>
                <li>✓ Regular updates</li>
              </ul>
              <Link className="batch-btn primary" style={{ display: 'inline-block', textAlign: 'center', textDecoration: 'none' }} to="/resources">Start Practicing</Link>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};

export default StudyResources;