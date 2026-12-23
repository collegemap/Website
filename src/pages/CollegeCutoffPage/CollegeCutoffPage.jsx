import React, { useState, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ChevronRight,
  Award,
  Users,
  TrendingUp,
  BookOpen,
  ArrowLeft,
  AlertCircle,
  Calendar,
  FileText,
} from 'lucide-react';
import Seo from '../../components/Seo/Seo';
import PromoSidebar from '../../components/PromoSidebar/PromoSidebar';
import {
  resolveFromSlugs,
  getCutoffEntries,
  shortInstituteName,
  findPreferredOpenEntry,
  formatQuotaPool,
  getSiblingBranches,
  getSimilarInstituteBranches,
  LATEST_CUTOFF_YEAR,
  LATEST_CUTOFF_ROUND,
  CUTOFF_LAST_UPDATED,
} from '../../utils/collegeSlugUtils';
import { getRelatedBlogGuides } from '../../utils/relatedBlogUtils';
import { buildCutoffNarrative } from '../../utils/cutoffNarrative';
import './CollegeCutoffPage.css';

/* ─── Helper: category → CSS class ─────────────────────────── */
function categoryClass(cat) {
  const c = cat.toUpperCase();
  if (c.includes('EWS')) return 'ews';
  if (c.includes('OBC')) return 'obc';
  if (c.endsWith('SC') || c === 'SC') return 'sc';
  if (c.endsWith('ST') || c === 'ST') return 'st';
  return 'open';
}

/* ─── Helper: summary stats from entries ───────────────────── */
function computeStats(entries) {
  if (!entries.length) return null;

  const openEntry = findPreferredOpenEntry(entries);
  const minOpening = Math.min(...entries.map((e) => e.openingRank));
  const maxClosing = Math.max(...entries.map((e) => e.closingRank));
  const totalCategories = new Set(entries.map((e) => e.quota)).size;

  const femaleOpen = entries.find(
    (e) =>
      e.gender === 'Female-only' &&
      !e.quota.toUpperCase().includes('PWD') &&
      e.quota.toUpperCase().includes('OPEN')
  );

  const hsOpen = entries.find(
    (e) => e.quota === 'HSOPEN' && e.gender === 'Gender-Neutral'
  );
  const osOpen = entries.find(
    (e) => e.quota === 'OSOPEN' && e.gender === 'Gender-Neutral'
  );

  return {
    openingRank: openEntry?.openingRank ?? minOpening,
    closingRank: openEntry?.closingRank ?? maxClosing,
    openQuotaLabel: openEntry?.quota || 'OPEN',
    femaleClosingRank: femaleOpen?.closingRank ?? null,
    hsClosingRank: hsOpen?.closingRank ?? null,
    osClosingRank: osOpen?.closingRank ?? null,
    totalCategories,
    totalRows: entries.length,
  };
}

/* ─── Main Component ────────────────────────────────────────── */
export default function CollegeCutoffPage() {
  const { institute: instituteSlug, branch: branchSlug } = useParams();

  // Resolve slugs → display names
  const resolved = useMemo(
    () => resolveFromSlugs(instituteSlug, branchSlug),
    [instituteSlug, branchSlug]
  );

  // All cutoff entries for this institute + branch
  const allEntries = useMemo(() => {
    if (!resolved) return [];
    return getCutoffEntries(resolved.instituteName, resolved.branchName);
  }, [resolved]);

  // Filter state
  const [selectedQuota, setSelectedQuota] = useState('');
  const [selectedGender, setSelectedGender] = useState('');
  const [selectedPool, setSelectedPool] = useState('');

  // Unique quota + gender + pool options
  const quotas = useMemo(() => [...new Set(allEntries.map((e) => e.quota))].sort(), [allEntries]);
  const genders = useMemo(() => [...new Set(allEntries.map((e) => e.gender))].sort(), [allEntries]);
  const quotaPools = useMemo(
    () => [...new Set(allEntries.map((e) => formatQuotaPool(e.quotaPool, e.quota)))],
    [allEntries]
  );
  const showQuotaPoolFilter = quotaPools.length > 1;

  // Filtered data
  const filteredEntries = useMemo(() => {
    return allEntries.filter((e) => {
      const quotaMatch = !selectedQuota || e.quota === selectedQuota;
      const genderMatch = !selectedGender || e.gender === selectedGender;
      const poolLabel = formatQuotaPool(e.quotaPool, e.quota);
      const poolMatch = !selectedPool || poolLabel === selectedPool;
      return quotaMatch && genderMatch && poolMatch;
    });
  }, [allEntries, selectedQuota, selectedGender, selectedPool]);

  const stats = useMemo(() => computeStats(allEntries), [allEntries]);

  const institutionType = allEntries[0]?.institutionType ?? 'IIT';

  const siblingBranches = useMemo(() => {
    if (!resolved) return [];
    return getSiblingBranches(resolved.instituteName, resolved.branchName, 6);
  }, [resolved]);

  const similarInstitutes = useMemo(() => {
    if (!resolved) return [];
    return getSimilarInstituteBranches(
      resolved.instituteName,
      resolved.branchName,
      institutionType,
      5
    );
  }, [resolved, institutionType]);

  const relatedGuides = useMemo(() => {
    return getRelatedBlogGuides(institutionType, `${instituteSlug}/${branchSlug}`, 4);
  }, [institutionType, instituteSlug, branchSlug]);

  const narrativeSections = useMemo(() => {
    if (!resolved || !allEntries.length || !stats) return [];
    const exam = allEntries[0]?.exam === 'JEE_ADVANCED' ? 'Advanced' : 'Main';
    return buildCutoffNarrative({
      instituteName: resolved.instituteName,
      shortName: shortInstituteName(resolved.instituteName),
      branchName: resolved.branchName,
      institutionType,
      examName: exam,
      year: LATEST_CUTOFF_YEAR,
      round: LATEST_CUTOFF_ROUND,
      openQuotaLabel: stats.openQuotaLabel,
      openOpeningRank: stats.openingRank,
      openClosingRank: stats.closingRank,
      entries: allEntries,
      siblingBranches,
      similarInstitutes,
    });
  }, [resolved, allEntries, stats, institutionType, siblingBranches, similarInstitutes]);

  // ── Not found ────────────────────────────────────────────────
  if (!resolved || !allEntries.length) {
    return (
      <div className="ccp-root">
        <Seo
          title="College Cutoff Not Found"
          description="We couldn't find cutoff data for this college and branch combination."
          path={`/colleges/${instituteSlug || ''}/${branchSlug || ''}/cutoff`}
          noindex
        />
        <div className="ccp-not-found">
          <AlertCircle size={48} color="#475569" />
          <h1>Page Not Found</h1>
          <p>We couldn't find cutoff data for this college + branch combination.</p>
          <Link to="/colleges" className="ccp-btn-primary">
            <ArrowLeft size={16} /> Browse All Colleges
          </Link>
        </div>
      </div>
    );
  }

  const { instituteName, branchName } = resolved;
  const shortName = shortInstituteName(instituteName);
  const typeClass = institutionType.toLowerCase();
  const currentYear = LATEST_CUTOFF_YEAR;
  const examName = allEntries[0]?.exam === 'JEE_ADVANCED' ? 'Advanced' : 'Main';

  const openClosingRank = stats?.closingRank ? stats.closingRank.toLocaleString() : 'N/A';
  const openOpeningRank = stats?.openingRank ? stats.openingRank.toLocaleString() : 'N/A';

  const pageTitle = `${shortName} ${branchName} Cutoff ${currentYear}: JoSAA Opening & Closing Ranks | CollegeMap`;
  const metaDescription = `${instituteName} ${branchName} JoSAA ${currentYear} closing rank: ${openClosingRank} (${stats?.openQuotaLabel || 'OPEN'}, Gender-Neutral). Category-wise ranks for EWS, OBC, SC, ST and female seats.`;
  const pagePath = `/colleges/${instituteSlug}/${branchSlug}/cutoff`;

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://collegemap.in/' },
      { '@type': 'ListItem', position: 2, name: 'Colleges', item: 'https://collegemap.in/colleges' },
      { '@type': 'ListItem', position: 3, name: shortName, item: `https://collegemap.in/colleges/${instituteSlug}` },
      { '@type': 'ListItem', position: 4, name: branchName, item: `https://collegemap.in${pagePath}` },
    ],
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `What is the ${shortName} ${branchName} cutoff ${currentYear}?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `The ${shortName} ${branchName} JoSAA ${currentYear} opening rank is ${openOpeningRank} and closing rank is ${openClosingRank} for ${stats?.openQuotaLabel || 'OPEN'} Gender-Neutral seats. Category-wise closing ranks across ${stats?.totalCategories || 'all'} quotas are listed on CollegeMap.`,
        },
      },
      {
        '@type': 'Question',
        name: `Which exam is required for ${shortName} ${branchName}?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Admission to ${instituteName} ${branchName} is through JEE ${examName} followed by JoSAA counselling${institutionType !== 'IIT' ? ' and CSAB special rounds' : ''}.`,
        },
      },
      {
        '@type': 'Question',
        name: `Are female-only and reserved category cutoffs available for ${shortName} ${branchName}?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: stats?.femaleClosingRank
            ? `Yes, Gender-Neutral OPEN seats close at ${openClosingRank}, while Female-only supernumerary OPEN seats close at ${stats.femaleClosingRank.toLocaleString()}. Use the Category and Gender filters to inspect EWS, OBC-NCL, SC, and ST ranks.`
            : `Yes, CollegeMap displays ${stats?.totalRows} category and gender-specific cutoff rows covering OPEN, EWS, OBC-NCL, SC, and ST seats.`,
        },
      },
    ],
  };

  return (
    <div className="ccp-root">
      <Seo title={pageTitle} description={metaDescription} path={pagePath} ogType="article">
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
      </Seo>

      {/* ── Hero ─────────────────────────────────────────────── */}
      <div className="ccp-hero">
        <div className="ccp-hero-inner">
          {/* Breadcrumb */}
          <nav className="ccp-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} />
            <Link to="/colleges">Colleges</Link>
            <ChevronRight size={14} />
            <Link to={`/colleges/${instituteSlug}`}>{shortName}</Link>
            <ChevronRight size={14} />
            <span>{branchName}</span>
            <ChevronRight size={14} />
            <span>Cutoff {currentYear}</span>
          </nav>

          {/* Badges */}
          <div className="ccp-badge-row">
            <span className={`ccp-type-badge ${typeClass}`}>
              <Award size={12} /> {institutionType}
            </span>
            <span className="ccp-year-badge">JEE {examName} {currentYear} · Round {LATEST_CUTOFF_ROUND}</span>
            <span className="ccp-year-badge">
              <Calendar size={12} /> Last updated: {CUTOFF_LAST_UPDATED}
            </span>
          </div>

          {/* Title */}
          <h1 className="ccp-title">
            {shortName} — {branchName} Cutoff {currentYear}
          </h1>
          <p className="ccp-subtitle">
            {instituteName} · JoSAA {currentYear} Opening &amp; Closing Ranks
          </p>

          {/* Stat chips */}
          {stats && (
            <div className="ccp-stat-chips">
              <div className="ccp-chip">
                <span className="ccp-chip-label">{stats.openQuotaLabel} Opening</span>
                <span className="ccp-chip-value highlight">{openOpeningRank}</span>
              </div>
              <div className="ccp-chip">
                <span className="ccp-chip-label">{stats.openQuotaLabel} Closing</span>
                <span className="ccp-chip-value">{openClosingRank}</span>
              </div>
              <div className="ccp-chip">
                <span className="ccp-chip-label">Categories</span>
                <span className="ccp-chip-value">{stats.totalCategories}</span>
              </div>
              <div className="ccp-chip">
                <span className="ccp-chip-label">Total Rows</span>
                <span className="ccp-chip-value">{stats.totalRows}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Main Content + Right Promo Sidebar ───────────────── */}
      <div className="ccp-shell">
        <main className="ccp-main">
        {/* ── Cutoff Table Section ─────────────────────────── */}
        <div className="ccp-section-header">
          <div className="ccp-section-title">
            <div className="ccp-section-icon">
              <TrendingUp size={18} />
            </div>
            Opening &amp; Closing Ranks — {currentYear}
          </div>
          <span className="ccp-updated-pill">Updated {CUTOFF_LAST_UPDATED}</span>
        </div>

        {/* Filters */}
        <div className="ccp-filters">
          <div className="ccp-filter-group">
            <label className="ccp-filter-label" htmlFor="ccp-quota-select">Category (Quota)</label>
            <select
              id="ccp-quota-select"
              className="ccp-filter-select"
              value={selectedQuota}
              onChange={(e) => setSelectedQuota(e.target.value)}
            >
              <option value="">All Categories</option>
              {quotas.map((q) => (
                <option key={q} value={q}>{q}</option>
              ))}
            </select>
          </div>

          <div className="ccp-filter-group">
            <label className="ccp-filter-label" htmlFor="ccp-gender-select">Gender</label>
            <select
              id="ccp-gender-select"
              className="ccp-filter-select"
              value={selectedGender}
              onChange={(e) => setSelectedGender(e.target.value)}
            >
              <option value="">All Genders</option>
              {genders.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          {showQuotaPoolFilter && (
            <div className="ccp-filter-group">
              <label className="ccp-filter-label" htmlFor="ccp-pool-select">Seat Pool</label>
              <select
                id="ccp-pool-select"
                className="ccp-filter-select"
                value={selectedPool}
                onChange={(e) => setSelectedPool(e.target.value)}
              >
                <option value="">All Pools (HS / OS)</option>
                {quotaPools.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          )}

          {(selectedQuota || selectedGender || selectedPool) && (
            <button
              type="button"
              className="ccp-clear-btn"
              onClick={() => {
                setSelectedQuota('');
                setSelectedGender('');
                setSelectedPool('');
              }}
            >
              Clear Filters
            </button>
          )}
        </div>

        {/* Table */}
        <div className="ccp-table-card">
          <div className="ccp-table-scroll">
            <table className="ccp-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Gender</th>
                  {showQuotaPoolFilter && <th className="ccp-col-pool">Quota Pool</th>}
                  <th className="ccp-th-right">Opening</th>
                  <th className="ccp-th-right">Closing</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.length > 0 ? filteredEntries.map((row, idx) => (
                  <tr key={idx}>
                    <td>
                      <span className={`ccp-cat-badge ${categoryClass(row.quota)}`}>
                        {row.quota}
                      </span>
                    </td>
                    <td>
                      <span className="ccp-gender-pill">
                        <Users size={13} />
                        {row.gender}
                      </span>
                    </td>
                    {showQuotaPoolFilter && (
                      <td className="ccp-col-pool">
                        <span className="ccp-pool-pill">
                          {formatQuotaPool(row.quotaPool, row.quota)}
                        </span>
                      </td>
                    )}
                    <td className="ccp-td-rank opening">
                      {row.openingRank.toLocaleString()}{row.preparatory ? 'P' : ''}
                    </td>
                    <td className="ccp-td-rank closing">
                      {row.closingRank.toLocaleString()}{row.preparatory ? 'P' : ''}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={showQuotaPoolFilter ? 5 : 4} className="ccp-no-data">
                      No records match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Data-Driven Insights & SEO Content Block ──────── */}
        <div className="ccp-info-block">
          <h2>{shortName} {branchName} Cutoff {currentYear} Analysis</h2>
          {narrativeSections.map((sec) => (
            <div key={sec.heading} style={{ marginBottom: '16px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>
                {sec.heading}
              </h3>
              <p>{sec.body}</p>
            </div>
          ))}
          <p>
            To explore every programme offered at this campus, visit the{' '}
            <Link to={`/colleges/${instituteSlug}`} className="ccp-inline-link">
              {shortName} Branch-wise Cutoff Hub
            </Link>. You can also check all eligible colleges for your rank with our{' '}
            <Link to="/college-predictor/tool" className="ccp-inline-link">
              College Predictor tool
            </Link>.
          </p>
        </div>

        {/* ── Sibling Branches & Similar Institutes (Fix 4) ──── */}
        {(siblingBranches.length > 0 || similarInstitutes.length > 0) && (
          <div className="ccp-crosslinks-grid">
            {siblingBranches.length > 0 && (
              <section className="ccp-info-block">
                <h2>Other Branches at {shortName}</h2>
                <ul className="ccp-crosslink-list">
                  {siblingBranches.map((sb) => (
                    <li key={sb.branchSlug}>
                      <Link to={`/colleges/${instituteSlug}/${sb.branchSlug}/cutoff`}>
                        <span>{sb.branchName}</span>
                        <span className="ccp-crosslink-rank">
                          {sb.openClosingRank ? `Closes ${sb.openClosingRank.toLocaleString()}` : 'View →'}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link to={`/colleges/${instituteSlug}`} className="ccp-view-all-link">
                  View all branches at {shortName} →
                </Link>
              </section>
            )}

            {similarInstitutes.length > 0 && (
              <section className="ccp-info-block">
                <h2>{branchName} at Similar {institutionType}s</h2>
                <ul className="ccp-crosslink-list">
                  {similarInstitutes.map((sim) => (
                    <li key={sim.instSlug}>
                      <Link to={`/colleges/${sim.instSlug}/${sim.branchSlug}/cutoff`}>
                        <span>{sim.shortName}</span>
                        <span className="ccp-crosslink-rank">
                          {sim.openClosingRank ? `Closes ${sim.openClosingRank.toLocaleString()}` : 'View →'}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link to="/colleges" className="ccp-view-all-link">
                  Browse all IITs, NITs &amp; IIITs →
                </Link>
              </section>
            )}
          </div>
        )}

        {/* ── Related Blog Guides Matched by Tag (Fix 7) ────── */}
        {relatedGuides.length > 0 && (
          <section className="ccp-info-block">
            <h2>Related Guides for {shortName} Aspirants</h2>
            <p style={{ marginBottom: '14px' }}>
              Curated {institutionType === 'IIT' ? 'JoSAA & JEE Advanced' : 'CSAB & JEE Main'} articles from the CollegeMap blog:
            </p>
            <div className="ccp-guides-grid">
              {relatedGuides.map((guide) => (
                <Link key={guide.slug} to={`/blog/${guide.slug}`} className="ccp-guide-card">
                  <div className="ccp-guide-title">
                    <FileText size={15} />
                    <span>{guide.title}</span>
                  </div>
                  <span className="ccp-guide-cta">Read Guide →</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── CTA Block ─────────────────────────────────────── */}
        <div className="ccp-cta-block">
          <div className="ccp-cta-text">
            <h3>Find all colleges you can get with your rank</h3>
            <p>Enter your JEE rank and CollegeMap predicts your best college + branch options</p>
          </div>
          <div className="ccp-cta-buttons">
            <Link to="/college-predictor/tool" className="ccp-btn-primary">
              <TrendingUp size={15} /> Use College Predictor
            </Link>
            <Link to={`/colleges/${instituteSlug}`} className="ccp-btn-secondary">
              <BookOpen size={15} /> {shortName} Hub
            </Link>
          </div>
        </div>
      </main>
        <PromoSidebar />
      </div>
    </div>
  );
}
