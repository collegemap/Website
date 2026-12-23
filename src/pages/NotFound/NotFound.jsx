import React from 'react';
import { Link } from 'react-router-dom';
import Seo from '../../components/Seo/Seo';

export default function NotFound() {
  return (
    <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 20px', background: '#f8fafc' }}>
      <Seo
        title="404 — Page Not Found | CollegeMap"
        description="The requested page could not be found on CollegeMap."
        noindex
      />
      <div style={{ maxWidth: '560px', width: '100%', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '36px 28px', textAlign: 'center', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.06)' }}>
        <span style={{ display: 'inline-block', padding: '4px 12px', borderRadius: '999px', background: '#ecfeff', color: '#005d63', fontWeight: 700, fontSize: '13px', marginBottom: '14px' }}>
          404 · Page Not Found
        </span>
        <h1 style={{ margin: '0 0 10px', fontSize: '28px', color: '#0f172a' }}>Page Not Found</h1>
        <p style={{ margin: '0 0 24px', color: '#475569', lineHeight: 1.6 }}>
          We couldn&apos;t find the page you were looking for. Explore JEE preparation tools, JoSAA cutoffs, and IITian mentorship below.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center' }}>
          <Link to="/" style={{ padding: '10px 18px', borderRadius: '10px', background: '#005d63', color: '#ffffff', fontWeight: 600, textDecoration: 'none', fontSize: '14px' }}>
            Go to Homepage
          </Link>
          <Link to="/colleges" style={{ padding: '10px 18px', borderRadius: '10px', background: '#f1f5f9', color: '#0f172a', fontWeight: 600, textDecoration: 'none', fontSize: '14px' }}>
            IIT &amp; NIT Cutoffs
          </Link>
          <Link to="/college-predictor" style={{ padding: '10px 18px', borderRadius: '10px', background: '#f1f5f9', color: '#0f172a', fontWeight: 600, textDecoration: 'none', fontSize: '14px' }}>
            College Predictor
          </Link>
          <Link to="/jee-mock-tests" style={{ padding: '10px 18px', borderRadius: '10px', background: '#f1f5f9', color: '#0f172a', fontWeight: 600, textDecoration: 'none', fontSize: '14px' }}>
            JEE Mock Tests
          </Link>
        </div>
      </div>
    </div>
  );
}
