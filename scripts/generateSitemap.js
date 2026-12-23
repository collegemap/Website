/**
 * scripts/generateSitemap.js
 * ---------------------------
 * Implements Fix 7 of CollegeMap SEO Fix Plan:
 * Generates split sitemaps under a root sitemapindex:
 *   - public/sitemap.xml (root sitemapindex)
 *   - public/sitemap-pages.xml (core static & landing pages)
 *   - public/sitemap-colleges.xml (124 institute hubs + 571 branch cutoffs)
 *   - public/sitemap-blog.xml (/blog index + published articles)
 *
 * Uses actual data/file modification dates for <lastmod> (not blindly today's date).
 */

const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const BASE_URL = 'https://collegemap.in';

function getEnv(...names) {
  for (const name of names) {
    if (process.env[name]) {
      return process.env[name];
    }
  }
  return null;
}

function getFileDate(filePath, fallback = '2026-11-02') {
  try {
    if (fs.existsSync(filePath)) {
      return fs.statSync(filePath).mtime.toISOString().split('T')[0];
    }
  } catch {
    // ignore stat errors
  }
  return fallback;
}

// ─── Load cutoff data & derive real modification date ─────────
const dataPath = path.join(__dirname, '..', 'src', 'data', 'josaaCutoffs.json');
const cutoffData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
const { entries } = cutoffData;
const cutoffLastMod = cutoffData?._meta?.lastUpdatedIso || getFileDate(dataPath, '2026-11-02');

function toSlug(str) {
  return str
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function shortInstituteName(fullName) {
  let s = String(fullName || '').trim();
  s = s.replace(/^Indian Institute of Technology\s+/i, 'IIT ');
  s = s.replace(/^National Institute of Technology,?\s+/i, 'NIT ');
  s = s.replace(/^Indian Institute of Information Technology\s*\(IIIT\)\s*,?\s*/i, 'IIIT ');
  s = s.replace(/^Indian Institute of Information Technology,?\s+/i, 'IIIT ');
  s = s.replace(/^Indian Institute of Science,\s*Bangalore$/i, 'IISc Bangalore');
  return s.replace(/\s+/g, ' ').trim();
}

// ─── Deduplicate institute hubs and institute + branch pairs ──
const instituteMap = new Map();
const seenPairs = new Set();
const pairs = [];

for (const entry of entries) {
  const shortName = shortInstituteName(entry.institute);
  const instSlug = toSlug(shortName);

  if (!instituteMap.has(instSlug)) {
    instituteMap.set(instSlug, {
      instSlug,
      institute: entry.institute,
      shortName,
      institutionType: entry.institutionType,
    });
  }

  const pairKey = `${entry.institute}|||${entry.branch}`;
  if (!seenPairs.has(pairKey)) {
    seenPairs.add(pairKey);
    pairs.push({
      instSlug,
      branchSlug: toSlug(entry.branch),
      institute: entry.institute,
      branch: entry.branch,
      institutionType: entry.institutionType,
    });
  }
}

const institutes = Array.from(instituteMap.values());
console.log(`✅ Found ${institutes.length} unique institute hubs`);
console.log(`✅ Found ${pairs.length} unique institute+branch combinations`);

async function fetchPublishedBlogSlugs() {
  const supabaseUrl = getEnv('REACT_APP_SUPABASE_URL', 'SUPABASE_URL', 'VITE_SUPABASE_URL');
  const supabaseKey = getEnv('REACT_APP_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY');
  const localBlogPath = path.join(__dirname, '..', 'src', 'data', 'blogPosts.json');
  const fallbackDate = getFileDate(localBlogPath, '2026-11-02');

  const readLocal = () => {
    if (fs.existsSync(localBlogPath)) {
      try {
        const localBlogs = JSON.parse(fs.readFileSync(localBlogPath, 'utf8'));
        return localBlogs
          .filter((b) => b && b.slug)
          .map((b) => ({
            slug: b.slug.toLowerCase().trim(),
            updated_at: (b.updated_at || b.created_at || fallbackDate).split('T')[0],
          }));
      } catch (e) {
        console.warn('Could not parse local blogPosts.json:', e.message);
      }
    }
    return [];
  };

  if (!supabaseUrl || !supabaseKey) {
    console.warn('⚠️  Supabase env vars not set; falling back to local blogPosts.json');
    return readLocal();
  }

  const endpoint = new URL('/rest/v1/blogs', supabaseUrl);
  endpoint.searchParams.set('select', 'slug,updated_at,created_at');
  endpoint.searchParams.set('published', 'eq.true');
  endpoint.searchParams.set('order', 'created_at.desc');

  try {
    const response = await fetch(endpoint, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch blogs: ${response.status} ${response.statusText}`);
    }

    const rows = await response.json();
    return rows
      .filter((row) => row && typeof row.slug === 'string' && row.slug.trim().length > 0)
      .map((row) => ({
        slug: row.slug.toLowerCase().trim(),
        updated_at: (row.updated_at || row.created_at || fallbackDate).split('T')[0],
      }));
  } catch (err) {
    console.warn('⚠️  Could not fetch live blog slugs from Supabase; loading from local cache:', err.message);
    return readLocal();
  }
}

const srcPagesDir = path.join(__dirname, '..', 'src', 'pages');
const staticRoutes = [
  { loc: '/', priority: '1.0', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'Home', 'HomePage.jsx')) },
  { loc: '/college-predictor', priority: '0.9', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'CollegePredictor', 'CollegePredictor.jsx')) },
  { loc: '/college-predictor/tool', priority: '0.9', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'CollegePredictor', 'CollegePredictortool.jsx')) },
  { loc: '/branch-comparison', priority: '0.9', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'BranchComparison', 'BranchComparisonIntro.jsx')) },
  { loc: '/branch-comparison/tool', priority: '0.9', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'BranchComparison', 'BranchComparison.jsx')) },
  { loc: '/colleges', priority: '0.85', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'AboutIITs', 'AboutIITs.jsx')) },
  { loc: '/study-with-iitians', priority: '0.85', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'StudyWithIITians', 'StudyWithIITians.jsx')) },
  { loc: '/talk-to-iitians', priority: '0.8', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'TalkToIITian', 'TalkToIITian.jsx')) },
  { loc: '/jee-daily-target', priority: '0.8', changefreq: 'daily', lastmod: getFileDate(path.join(srcPagesDir, 'JEEDailyTarget', 'JEEDailyTarget.jsx')) },
  { loc: '/mentorship', priority: '0.8', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'Mentorship', 'Mentorship.jsx')) },
  { loc: '/jee-mock-tests', priority: '0.85', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'CBTPortal', 'CBTPortal.jsx')) },
  { loc: '/pyq', priority: '0.75', changefreq: 'monthly', lastmod: getFileDate(path.join(srcPagesDir, 'PYQPage', 'PYQPage.jsx')) },
  { loc: '/resources', priority: '0.7', changefreq: 'weekly', lastmod: getFileDate(path.join(srcPagesDir, 'ResourcesPage', 'ResourcesPage.jsx')) },
  { loc: '/news', priority: '0.6', changefreq: 'daily', lastmod: getFileDate(path.join(srcPagesDir, 'NewsPage', 'NewsPage.jsx')) },
  { loc: '/about-us', priority: '0.5', changefreq: 'monthly', lastmod: getFileDate(path.join(srcPagesDir, 'AboutUs', 'AboutUs.jsx')) },
  { loc: '/contact', priority: '0.5', changefreq: 'monthly', lastmod: getFileDate(path.join(srcPagesDir, 'ContactUs', 'ContactUs.jsx')) },
  { loc: '/team', priority: '0.4', changefreq: 'monthly', lastmod: getFileDate(path.join(__dirname, '..', 'src', 'components', 'Team', 'Team.jsx')) },
  { loc: '/how-it-works', priority: '0.4', changefreq: 'monthly', lastmod: getFileDate(path.join(srcPagesDir, 'HowItWorks', 'HowItWorks.jsx')) },
  { loc: '/privacy-policy', priority: '0.3', changefreq: 'yearly', lastmod: getFileDate(path.join(srcPagesDir, 'PrivacyPolicy', 'PrivacyPolicy.jsx')) },
  { loc: '/terms-and-conditions', priority: '0.3', changefreq: 'yearly', lastmod: getFileDate(path.join(srcPagesDir, 'TermsAndConditions', 'TermsAndConditions.jsx')) },
  { loc: '/refund', priority: '0.3', changefreq: 'yearly', lastmod: getFileDate(path.join(srcPagesDir, 'CancellationRefundPolicy', 'CancellationRefundPolicy.jsx')) },
];

function urlEntry({ loc, priority, changefreq, lastmod }) {
  return `  <url>
    <loc>${BASE_URL}${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>
`;
}

async function buildSitemaps() {
  const publicDir = path.join(__dirname, '..', 'public');
  const buildDir = path.join(__dirname, '..', 'build');

  // 1. sitemap-pages.xml
  const pagesLatest = staticRoutes.reduce((max, r) => (r.lastmod > max ? r.lastmod : max), '2026-11-02');
  const pagesXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticRoutes.map(urlEntry).join('')}</urlset>
`;

  // 2. sitemap-colleges.xml
  const collegeHubEntries = institutes.map((inst) =>
    urlEntry({
      loc: `/colleges/${inst.instSlug}`,
      priority: '0.85',
      changefreq: 'monthly',
      lastmod: cutoffLastMod,
    })
  ).join('');

  const collegeCutoffEntries = pairs.map(({ instSlug, branchSlug }) =>
    urlEntry({
      loc: `/colleges/${instSlug}/${branchSlug}/cutoff`,
      priority: '0.75',
      changefreq: 'yearly',
      lastmod: cutoffLastMod,
    })
  ).join('');

  const collegesXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <!-- Institute Hub Pages (${institutes.length} colleges) -->
${collegeHubEntries}
  <!-- Branch-wise Cutoff Pages (${pairs.length} branches) -->
${collegeCutoffEntries}</urlset>
`;

  // 3. sitemap-blog.xml
  const blogPosts = await fetchPublishedBlogSlugs();
  const blogLatest = blogPosts.reduce((max, p) => (p.updated_at > max ? p.updated_at : max), '2026-11-02');
  const blogIndexEntry = urlEntry({
    loc: '/blog',
    priority: '0.8',
    changefreq: 'weekly',
    lastmod: blogLatest,
  });
  const blogEntries = blogPosts.map((post) =>
    urlEntry({
      loc: `/blog/${post.slug}`,
      priority: '0.7',
      changefreq: 'monthly',
      lastmod: post.updated_at,
    })
  ).join('');

  const blogXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${blogIndexEntry}${blogEntries}</urlset>
`;

  // 4. Root sitemap.xml (Sitemap Index)
  const rootIndexXml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${BASE_URL}/sitemap-pages.xml</loc>
    <lastmod>${pagesLatest}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${BASE_URL}/sitemap-colleges.xml</loc>
    <lastmod>${cutoffLastMod}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${BASE_URL}/sitemap-blog.xml</loc>
    <lastmod>${blogLatest}</lastmod>
  </sitemap>
</sitemapindex>
`;

  function writeToOutputs(fileName, content) {
    fs.writeFileSync(path.join(publicDir, fileName), content, 'utf-8');
    if (fs.existsSync(buildDir)) {
      fs.writeFileSync(path.join(buildDir, fileName), content, 'utf-8');
    }
  }

  writeToOutputs('sitemap.xml', rootIndexXml);
  writeToOutputs('sitemap-pages.xml', pagesXml);
  writeToOutputs('sitemap-colleges.xml', collegesXml);
  writeToOutputs('sitemap-blog.xml', blogXml);

  console.log('✅ Generated sitemap architecture:');
  console.log(`   📄 sitemap.xml (root sitemapindex pointing to 3 sub-sitemaps)`);
  console.log(`   📄 sitemap-pages.xml (${staticRoutes.length} pages, latest ${pagesLatest})`);
  console.log(`   📄 sitemap-colleges.xml (${institutes.length} institutes + ${pairs.length} branch cutoffs = ${institutes.length + pairs.length} URLs, lastmod ${cutoffLastMod})`);
  console.log(`   📄 sitemap-blog.xml (1 index + ${blogPosts.length} posts = ${blogPosts.length + 1} URLs, latest ${blogLatest})`);
  console.log(`   Total URLs indexed: ${staticRoutes.length + institutes.length + pairs.length + blogPosts.length + 1}`);
}

buildSitemaps().catch((error) => {
  console.error('❌ Failed to generate sitemaps:', error);
  process.exitCode = 1;
});
