import React, { useState, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ChevronRight,
  Award,
  Search,
  BookOpen,
  TrendingUp,
  ArrowLeft,
  AlertCircle,
  ExternalLink,
  HelpCircle,
  CheckCircle2,
  ArrowUpDown,
  Calendar,
  FileText,
} from 'lucide-react';
import Seo from '../../components/Seo/Seo';
import PromoSidebar from '../../components/PromoSidebar/PromoSidebar';
import {
  resolveInstituteFromSlug,
  LATEST_CUTOFF_YEAR,
  LATEST_CUTOFF_ROUND,
  CUTOFF_LAST_UPDATED,
} from '../../utils/collegeSlugUtils';
import { getRelatedBlogGuides } from '../../utils/relatedBlogUtils';
import './InstituteHubPage.css';

function formatRank(val) {
  return val ? val.toLocaleString() : '—';
}

export default function InstituteHubPage() {
  const { institute: instituteSlug } = useParams();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState({ key: 'openClosingRank', dir: 'asc' });

  const institute = useMemo(
    () => resolveInstituteFromSlug(instituteSlug),
    [instituteSlug]
  );

  const filteredAndSortedBranches = useMemo(() => {
    if (!institute) return [];
    const term = searchTerm.toLowerCase().trim();
    const list = term
      ? institute.branches.filter((b) => b.branchName.toLowerCase().includes(term))
      : [...institute.branches];

    list.sort((a, b) => {
      if (sortBy.key === 'branchName') {
        const cmp = a.branchName.localeCompare(b.branchName);
        return sortBy.dir === 'asc' ? cmp : -cmp;
      }
      const valA = a[sortBy.key];
      const valB = b[sortBy.key];
      if (valA == null && valB == null) return a.branchName.localeCompare(b.branchName);
      if (valA == null) return 1;
      if (valB == null) return -1;
      return sortBy.dir === 'asc' ? valA - valB : valB - valA;
    });

    return list;
  }, [institute, searchTerm, sortBy]);

  const relatedGuides = useMemo(() => {
    if (!institute) return [];
    return getRelatedBlogGuides(institute.institutionType, institute.slug, 4);
  }, [institute]);

  const handleSort = (key) => {
    setSortBy((prev) => ({
      key,
      dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc',
    }));
  };

  if (!institute) {
    return (
      <div className="ihp-root">
        <Seo
          title="Institute Not Found"
          description="We couldn't find cutoff data for this college or university."
          path={`/colleges/${instituteSlug || ''}`}
          noindex
        />
        <div className="ihp-not-found">
          <AlertCircle size={48} color="#475569" />
          <h1>Institute Not Found</h1>
          <p>We couldn't find cutoff data for this college or university.</p>
          <Link to="/colleges" className="ihp-btn-primary">
            <ArrowLeft size={16} /> Browse All Colleges
          </Link>
        </div>
      </div>
    );
  }

  const {
    fullName,
    shortName,
    institutionType,
    branches,
    totalBranches,
    topClosingRank,
    cseClosingRank,
    cseObcClosingRank,
  } = institute;
  const currentYear = LATEST_CUTOFF_YEAR;
  const examName = institute.exam === 'JEE_ADVANCED' ? 'JEE Advanced' : 'JEE Main';
  const typeClass = institutionType.toLowerCase();
  const isNitOrIiit = institutionType === 'NIT' || institutionType === 'IIIT' || institutionType === 'GFTI';

  const pagePath = `/colleges/${institute.slug}`;
  const canonicalUrl = `https://collegemap.in${pagePath}`;
  const pageTitle = `${shortName} Cutoff ${currentYear}: Branch-wise JoSAA Opening & Closing Ranks | CollegeMap`;
  const cseSnippet = cseClosingRank
    ? `CSE closed at ${cseClosingRank.toLocaleString()} (OPEN). `
    : '';
  const metaDescription = `${shortName} (${fullName}) JoSAA ${currentYear} closing ranks for all ${totalBranches} branches. ${cseSnippet}Category-wise cutoffs for OPEN, EWS, OBC-NCL, SC, and ST seats.`;

  const topBranch = branches[0]?.branchName || 'Computer Science and Engineering';
  const mostRelaxedBranch = [...branches].reverse().find((b) => b.openClosingRank);

  const faqs = [
    {
      q: `What is the cutoff for ${shortName} in ${currentYear}?`,
      a: `${shortName} cutoffs vary by branch and category. The most competitive branch is ${topBranch} with an OPEN closing rank of ${topClosingRank ? topClosingRank.toLocaleString() : 'top percentile'}. Browse all ${totalBranches} branches in the sortable table above.`,
    },
    {
      q: `What is the ${shortName} OBC-NCL cutoff for Computer Science?`,
      a: cseObcClosingRank
        ? `For ${shortName} Computer Science and Engineering, the OBC-NCL Gender-Neutral closing rank is ${cseObcClosingRank.toLocaleString()}. Click the branch link to view Female-only and Home State/Other State seats.`
        : `Click any branch at ${shortName} to inspect full category-wise closing ranks across OPEN, EWS, OBC-NCL, SC, and ST quotas.`,
    },
    {
      q: `Which entrance exam is required for admission to ${shortName}?`,
      a: `Admission to undergraduate B.Tech programmes at ${shortName} requires qualifying ${examName} and participating in JoSAA counselling${isNitOrIiit ? ' (and CSAB special rounds)' : ''}.`,
    },
    {
      q: `How many engineering branches are offered at ${shortName}?`,
      a: `${shortName} offers ${totalBranches} B.Tech and Dual Degree branches covered in JoSAA seat allotment.`,
    },
  ];

  const jsonLdFaq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  const jsonLdBreadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://collegemap.in/' },
      { '@type': 'ListItem', position: 2, name: 'Colleges', item: 'https://collegemap.in/colleges' },
      { '@type': 'ListItem', position: 3, name: shortName, item: canonicalUrl },
    ],
  };

  return (
    <div className="ihp-root">
      <Seo title={pageTitle} description={metaDescription} path={pagePath} ogType="article">
        <script type="application/ld+json">{JSON.stringify(jsonLdFaq)}</script>
        <script type="application/ld+json">{JSON.stringify(jsonLdBreadcrumb)}</script>
      </Seo>

      {/* ── Hero Banner ── */}
      <header className="ihp-hero">
        <div className="ihp-hero-inner">
          <nav className="ihp-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={13} />
            <Link to="/colleges">Colleges</Link>
            <ChevronRight size={13} />
            <span>{shortName}</span>
          </nav>

          <div className="ihp-badge-row">
            <span className={`ihp-type-badge ${typeClass}`}>
              <Award size={12} /> {institutionType}
            </span>
            <span className="ihp-year-badge">JoSAA {currentYear} · Round {LATEST_CUTOFF_ROUND}</span>
            <span className="ihp-status-badge">
              <Calendar size={11} style={{ marginRight: 5 }} /> Updated {CUTOFF_LAST_UPDATED}
            </span>
          </div>

          <h1 className="ihp-title">{shortName} Cutoff {currentYear}</h1>
          <p className="ihp-subtitle">{fullName} · Branch-wise JoSAA Opening &amp; Closing Ranks</p>

          <div className="ihp-stats-row">
            <div className="ihp-stat-card">
              <span className="ihp-stat-label">Total Branches</span>
              <span className="ihp-stat-value">{totalBranches}</span>
            </div>
            {topClosingRank && (
              <div className="ihp-stat-card">
                <span className="ihp-stat-label">Top Closing Rank (OPEN)</span>
                <span className="ihp-stat-value highlight">{topClosingRank.toLocaleString()}</span>
              </div>
            )}
            <div className="ihp-stat-card">
              <span className="ihp-stat-label">Admission Exam</span>
              <span className="ihp-stat-value">{examName}</span>
            </div>
            <div className="ihp-stat-card">
              <span className="ihp-stat-label">Counselling</span>
              <span className="ihp-stat-value">{isNitOrIiit ? 'JoSAA & CSAB' : 'JoSAA'}</span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Main Content + Right Promo Sidebar ── */}
      <div className="ihp-shell">
        <main className="ihp-main">
        {/* Quota Note for NITs and IIITs (Fix 6) */}
        {isNitOrIiit && (
          <div className="ihp-quota-note">
            <strong>
              {institutionType === 'NIT'
                ? 'Home State vs. Other State Quota Note:'
                : 'All India Seat Pool Note:'}
            </strong>{' '}
            {institutionType === 'NIT'
              ? 'NIT seats are divided equally between Home State (HS — 50%) and Other State (OS — 50%) candidates. Summary ranks below show Other State / Open Gender-Neutral closing ranks; click any branch to compare Home State and Female-only cutoffs.'
              : 'IIIT admissions through JoSAA follow the All India (AI) quota pool without Home State reservations. Click any branch below to inspect category-wise and Female-only cutoffs.'}
          </div>
        )}

        {/* Branch Cutoff Table Section */}
        <section className="ihp-table-section">
          <div className="ihp-section-header">
            <div>
              <h2 className="ihp-section-heading">All Branches &amp; Category Closing Ranks at {shortName}</h2>
              <p className="ihp-section-subheading">
                Click column headers to sort. Click any branch to view Female-only, PwD, and full category ranks.
              </p>
            </div>
            <div className="ihp-search-box">
              <Search size={16} className="ihp-search-icon" />
              <input
                type="text"
                placeholder="Search branch (e.g. Computer Science)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="ihp-search-input"
              />
            </div>
          </div>

          <div className="ihp-table-card">
            <div className="ihp-table-scroll">
              <table className="ihp-table">
                <thead>
                  <tr>
                    <th>
                      <button type="button" className="ihp-sort-btn" onClick={() => handleSort('branchName')}>
                        Branch / Programme <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="ihp-th-right">
                      <button type="button" className="ihp-sort-btn right" onClick={() => handleSort('openClosingRank')}>
                        OPEN <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="ihp-th-right ihp-col-cat">
                      <button type="button" className="ihp-sort-btn right" onClick={() => handleSort('ewsClosingRank')}>
                        EWS <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="ihp-th-right ihp-col-cat">
                      <button type="button" className="ihp-sort-btn right" onClick={() => handleSort('obcClosingRank')}>
                        OBC-NCL <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="ihp-th-right ihp-col-cat-lg">
                      <button type="button" className="ihp-sort-btn right" onClick={() => handleSort('scClosingRank')}>
                        SC <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="ihp-th-right ihp-col-cat-lg">
                      <button type="button" className="ihp-sort-btn right" onClick={() => handleSort('stClosingRank')}>
                        ST <ArrowUpDown size={12} />
                      </button>
                    </th>
                    <th className="ihp-th-center">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedBranches.length > 0 ? (
                    filteredAndSortedBranches.map((b) => (
                      <tr key={b.branchSlug}>
                        <td className="ihp-branch-cell">
                          <Link
                            to={`/colleges/${institute.slug}/${b.branchSlug}/cutoff`}
                            className="ihp-branch-link"
                          >
                            {b.branchName}
                          </Link>
                        </td>
                        <td className="ihp-td-rank">{formatRank(b.openClosingRank)}</td>
                        <td className="ihp-td-rank ihp-col-cat">{formatRank(b.ewsClosingRank)}</td>
                        <td className="ihp-td-rank ihp-col-cat">{formatRank(b.obcClosingRank)}</td>
                        <td className="ihp-td-rank ihp-col-cat-lg">{formatRank(b.scClosingRank)}</td>
                        <td className="ihp-td-rank ihp-col-cat-lg">{formatRank(b.stClosingRank)}</td>
                        <td className="ihp-td-action">
                          <Link
                            to={`/colleges/${institute.slug}/${b.branchSlug}/cutoff`}
                            className="ihp-view-btn"
                          >
                            View <ExternalLink size={12} />
                          </Link>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="7" className="ihp-no-data">
                        No branches match your search term "{searchTerm}".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── Data Summary & Informational SEO Content ── */}
        <section className="ihp-info-card">
          <h2>{shortName} Cutoff {currentYear} Summary</h2>
          <p>
            The <strong>{fullName} ({shortName})</strong> offers{' '}
            <strong>{totalBranches} programmes</strong> through JoSAA counselling.{' '}
            {topClosingRank && (
              <>
                Admission competition spans from{' '}
                <strong>{topBranch}</strong> (closing at rank{' '}
                <strong>{topClosingRank.toLocaleString()}</strong>)
                {mostRelaxedBranch && mostRelaxedBranch.branchName !== topBranch
                  ? ` up to ${mostRelaxedBranch.branchName} (closing at rank ${mostRelaxedBranch.openClosingRank.toLocaleString()})`
                  : ''}{' '}
                for OPEN Gender-Neutral seats.
              </>
            )}
          </p>
          <div className="ihp-info-grid">
            <div className="ihp-info-item">
              <CheckCircle2 size={18} color="#005d63" />
              <div>
                <strong>JoSAA {isNitOrIiit ? '& CSAB ' : ''}Counselling:</strong>
                <span>Seats are allotted centrally across counselling rounds based on All India Rank and choice preferences.</span>
              </div>
            </div>
            <div className="ihp-info-item">
              <CheckCircle2 size={18} color="#005d63" />
              <div>
                <strong>Reservation &amp; Female Pool:</strong>
                <span>Covers OPEN, EWS, OBC-NCL, SC, ST, and PwD categories with Female-only supernumerary seats.</span>
              </div>
            </div>
            <div className="ihp-info-item">
              <CheckCircle2 size={18} color="#005d63" />
              <div>
                <strong>Last Updated:</strong>
                <span>Verified JoSAA allotment data as of {CUTOFF_LAST_UPDATED}.</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ Section ── */}
        <section className="ihp-faq-section">
          <div className="ihp-faq-header">
            <HelpCircle size={22} color="#005d63" />
            <h2>Frequently Asked Questions about {shortName} Cutoffs</h2>
          </div>
          <div className="ihp-faq-grid">
            {faqs.map((faq, idx) => (
              <div key={idx} className="ihp-faq-item">
                <h3 className="ihp-faq-question">{faq.q}</h3>
                <p className="ihp-faq-answer">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Matched Related Blog Guides (Fix 7) ── */}
        {relatedGuides.length > 0 && (
          <section className="ihp-guides-section">
            <h2>Related Guides for {shortName} Aspirants</h2>
            <p>
              Recommended {isNitOrIiit ? 'CSAB counselling & JEE Main' : 'JoSAA & JEE Advanced'} articles matched to {shortName}:
            </p>
            <div className="ihp-guides-grid">
              {relatedGuides.map((guide) => (
                <Link key={guide.slug} to={`/blog/${guide.slug}`} className="ihp-guide-card">
                  <div className="ihp-guide-icon"><FileText size={18} /></div>
                  <h3>{guide.title}</h3>
                  <span className="ihp-guide-link">Read Guide →</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── Counselling Tools (Internal Links) ── */}
        <section className="ihp-guides-section">
          <h2>Counselling &amp; Branch Tools</h2>
          <p>Explore tools built by IITians to plan your JoSAA choice list around {shortName}.</p>
          <div className="ihp-guides-grid">
            <Link to="/college-predictor/tool" className="ihp-guide-card">
              <div className="ihp-guide-icon"><TrendingUp size={20} /></div>
              <h3>JEE College Predictor {currentYear}</h3>
              <p>Predict which IITs, NITs, and IIITs you can get with your JEE Main or Advanced rank.</p>
              <span className="ihp-guide-link">Launch Predictor →</span>
            </Link>

            <Link to="/branch-comparison/tool" className="ihp-guide-card">
              <div className="ihp-guide-icon"><BookOpen size={20} /></div>
              <h3>Branch Comparison Tool</h3>
              <p>Compare curriculum, career opportunities, average packages, and cutoff trends side-by-side.</p>
              <span className="ihp-guide-link">Compare Branches →</span>
            </Link>

            <Link to="/colleges" className="ihp-guide-card">
              <div className="ihp-guide-icon"><Award size={20} /></div>
              <h3>All Engineering Institutes Directory</h3>
              <p>Browse cutoff hubs for every IIT, NIT, IIIT, and GFTI across India.</p>
              <span className="ihp-guide-link">Browse All Colleges →</span>
            </Link>
          </div>
        </section>

        {/* ── Call To Action ── */}
        <section className="ihp-cta-box">
          <div className="ihp-cta-text">
            <h3>Find all colleges and branches you qualify for</h3>
            <p>Input your JEE rank and category to see verified JoSAA choices matching your profile.</p>
          </div>
          <div className="ihp-cta-actions">
            <Link to="/college-predictor/tool" className="ihp-btn-primary">
              <TrendingUp size={16} /> Predict My Colleges
            </Link>
            <Link to="/study-with-iitians" className="ihp-btn-secondary">
              Study With IITians
            </Link>
          </div>
        </section>
      </main>
        <PromoSidebar />
      </div>
    </div>
  );
}
