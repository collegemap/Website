/**
 * scripts/prerender.js
 * --------------------
 * Build-time static HTML prerenderer implementing Fixes 1–8 of CollegeMap SEO Fix Plan.
 * Generates complete static HTML (title, meta tags, Open Graph, Twitter, JSON-LD,
 * breadcrumbs, tables, FAQs, >=300w landing copy, and internal links) for every public URL.
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { buildCutoffNarrative } = require('../src/utils/cutoffNarrative');

const ROOT_DIR = path.join(__dirname, '..');
const BUILD_DIR = path.join(ROOT_DIR, 'build');
const TEMPLATE_PATH = path.join(BUILD_DIR, 'index.html');

if (!fs.existsSync(TEMPLATE_PATH)) {
  console.error('❌ build/index.html not found! Run "npm run build" first.');
  process.exit(1);
}

const rawTemplate = fs.readFileSync(TEMPLATE_PATH, 'utf8');
// Make prerender.js idempotent even if run multiple times without re-running CRA build
const baseTemplate = rawTemplate
  .replace(/<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->\s*/g, '')
  .replace(/<div id="root">[\s\S]*?<\/div>(\s*<script|\s*<\/body>)/i, '<div id="root"></div>$1');

// ─── Helpers ──────────────────────────────────────────────────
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

function normalizeCategoryBucket(quota = '') {
  const q = quota.toUpperCase();
  if (q.includes('PWD')) return null;
  if (q.includes('EWS')) return 'EWS';
  if (q.includes('OBC')) return 'OBC-NCL';
  if (q.endsWith('SC') || q === 'SC') return 'SC';
  if (q.endsWith('ST') || q === 'ST') return 'ST';
  if (q.includes('OPEN')) return 'OPEN';
  return null;
}

function findPreferredOpenEntry(entries = []) {
  const neutral = entries.filter(
    (e) => e.gender === 'Gender-Neutral' && normalizeCategoryBucket(e.quota) === 'OPEN'
  );
  if (!neutral.length) return null;
  const priority = ['OPEN', 'OSOPEN', 'AIOPEN', 'HSOPEN', 'GOOPEN', 'JKOPEN', 'LAOPEN'];
  for (const code of priority) {
    const match = neutral.find((e) => e.quota === code);
    if (match) return match;
  }
  return neutral[0];
}

function hashKey(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function getRelatedGuides(blogGuides, institutionType, seedKey, count = 4) {
  if (!blogGuides.length) return [];
  const isIIT = String(institutionType).toUpperCase() === 'IIT';
  const primaryPool = blogGuides.filter((p) =>
    isIIT
      ? p.tags?.includes('jee-advanced') || p.tags?.includes('josaa')
      : p.tags?.includes('csab')
  );
  const prepPool = blogGuides.filter((p) => p.tags?.includes('jee-main'));

  const seed = hashKey(`${institutionType}:${seedKey}`);
  const picked = [];
  const seen = new Set();

  const pickFrom = (pool, offset, maxPick) => {
    if (!pool.length) return;
    let added = 0;
    for (let i = 0; i < pool.length && added < maxPick; i++) {
      const cand = pool[(seed + offset + i) % pool.length];
      if (cand && !seen.has(cand.slug)) {
        seen.add(cand.slug);
        picked.push(cand);
        added++;
      }
    }
  };

  pickFrom(primaryPool, 0, 2);
  pickFrom(prepPool, 3, 1);
  pickFrom(blogGuides, 7, Math.max(0, count - picked.length));
  return picked.slice(0, count);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function markdownToHtml(md) {
  if (!md) return '';
  const html = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    .replace(/\*\*\*(.*?)\*\*\*/gim, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/gim, '<em>$1</em>')
    .replace(/!\[(.*?)\]\((.*?)\)/gim, '<img alt="$1" src="$2" loading="lazy" style="max-width:100%;border-radius:12px;margin:16px 0;" />')
    .replace(/\[(.*?)\]\((.*?)\)/gim, '<a href="$2" style="color:#005d63;text-decoration:underline;">$1</a>')
    .replace(/^\> (.*$)/gim, '<blockquote style="border-left:4px solid #005d63;padding-left:16px;color:#475569;margin:16px 0;">$1</blockquote>')
    .replace(/^\s*[\-\*]\s+(.*$)/gim, '<li>$1</li>')
    .replace(/\n\s*\n/gim, '</p><p style="margin-bottom:16px;line-height:1.7;">')
    .replace(/\n/gim, '<br />');

  return `<p style="margin-bottom:16px;line-height:1.7;">${html}</p>`
    .replace(/<p style="margin-bottom:16px;line-height:1.7;"><\/p>/g, '')
    .replace(/<li>(.*?)<\/li>/g, '<ul style="padding-left:20px;margin-bottom:16px;"><li>$1</li></ul>')
    .replace(/<\/ul><ul style="padding-left:20px;margin-bottom:16px;">/g, '');
}

function injectMetaAndContent(template, options, bodyHtml) {
  const {
    title,
    description,
    canonical,
    ogType = 'website',
    ogImage = 'https://collegemap.in/main_banner.png',
    jsonLd = null,
    noindex = false
  } = options;

  let headTags = `\n    <!-- SEO_HEAD_START -->\n    <title>${escapeHtml(title)}</title>\n`;
  if (description) {
    headTags += `    <meta name="description" content="${escapeHtml(description)}" />\n`;
  }
  if (canonical) {
    headTags += `    <link rel="canonical" href="${canonical}" />\n`;
  }
  headTags += `    <meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'}" />\n`;

  headTags += `    <meta property="og:type" content="${ogType}" />\n`;
  headTags += `    <meta property="og:title" content="${escapeHtml(title)}" />\n`;
  if (description) {
    headTags += `    <meta property="og:description" content="${escapeHtml(description)}" />\n`;
  }
  if (canonical) {
    headTags += `    <meta property="og:url" content="${canonical}" />\n`;
  }
  headTags += `    <meta property="og:site_name" content="CollegeMap" />\n`;
  if (ogImage) {
    headTags += `    <meta property="og:image" content="${ogImage}" />\n`;
  }

  headTags += `    <meta name="twitter:card" content="summary_large_image" />\n`;
  headTags += `    <meta name="twitter:title" content="${escapeHtml(title)}" />\n`;
  if (description) {
    headTags += `    <meta name="twitter:description" content="${escapeHtml(description)}" />\n`;
  }
  if (ogImage) {
    headTags += `    <meta name="twitter:image" content="${ogImage}" />\n`;
  }

  if (jsonLd) {
    const schemas = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
    for (const schema of schemas) {
      if (schema) {
        headTags += `    <script type="application/ld+json">${JSON.stringify(schema)}</script>\n`;
      }
    }
  }
  headTags += `    <!-- SEO_HEAD_END -->\n`;

  let html = template;
  if (html.includes('<title>')) {
    html = html.replace(/<title>.*?<\/title>/i, '');
  }
  html = html.replace('</head>', `${headTags}  </head>`);

  if (bodyHtml) {
    html = html.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);
  }

  return html;
}

function writePrerenderedFile(relPath, html) {
  const cleanPath = relPath.replace(/^\/+|\/+$/g, '');
  const targetDir = cleanPath ? path.join(BUILD_DIR, cleanPath) : BUILD_DIR;
  fs.mkdirSync(targetDir, { recursive: true });
  const targetFile = cleanPath ? path.join(targetDir, 'index.html') : path.join(BUILD_DIR, 'index.html');
  fs.writeFileSync(targetFile, html, 'utf8');
}

function loadPyqItems() {
  const pyqFile = path.join(ROOT_DIR, 'src', 'pages', 'PYQPage', 'PYQData.js');
  if (!fs.existsSync(pyqFile)) return [];
  const raw = fs.readFileSync(pyqFile, 'utf8');
  const items = [];
  const blockRegex = /\{[\s\S]*?exam:\s*"([^"]+)"[\s\S]*?year:\s*(\d+)[\s\S]*?session:\s*"([^"]+)"[\s\S]*?date:\s*"([^"]+)"[\s\S]*?shift:\s*"([^"]+)"[\s\S]*?paperUrl:\s*(null|"[^"]*")[\s\S]*?\}/g;
  let m;
  while ((m = blockRegex.exec(raw)) !== null) {
    items.push({
      exam: m[1],
      year: Number(m[2]),
      session: m[3],
      date: m[4],
      shift: m[5],
      paperUrl: m[6] === 'null' ? null : m[6].replace(/^"|"$/g, '')
    });
  }
  return items;
}

// ─── Main Prerender Execution ─────────────────────────────────
async function runPrerender() {
  console.log('🚀 Starting CollegeMap Static Prerenderer (Fix 1–8)...');
  const startTime = Date.now();
  let count = 0;

  // 1. Homepage (/)
  const homeMeta = {
    title: 'CollegeMap | JEE Prep, College Counseling & Mentorship by IITians',
    description: 'CollegeMap is your one-stop platform for JEE preparation and college counseling — built by IITians. Access mock tests, study material, PYQs, college predictor, and 1-on-1 IITian mentorship.',
    canonical: 'https://collegemap.in/'
  };
  const homeBody = `
    <header style="padding:24px 20px;text-align:center;font-family:system-ui,-apple-system,sans-serif;">
      <h1 style="font-size:2.2rem;color:#005d63;margin-bottom:12px;">CollegeMap — By IITians, for Future IITians</h1>
      <p style="font-size:1.1rem;color:#475569;max-width:720px;margin:0 auto 20px;">
        Comprehensive JEE preparation, JoSAA &amp; CSAB college cutoffs, free NTA CBT mock tests, previous year papers, and 1-on-1 mentorship by IITians.
      </p>
      <nav style="display:flex;justify-content:center;gap:16px;flex-wrap:wrap;margin-top:20px;">
        <a href="/colleges" style="font-weight:600;color:#005d63;">All IIT, NIT &amp; IIIT Cutoffs</a>
        <a href="/college-predictor" style="font-weight:600;color:#005d63;">College Predictor</a>
        <a href="/branch-comparison" style="font-weight:600;color:#005d63;">Branch Comparison</a>
        <a href="/jee-mock-tests" style="font-weight:600;color:#005d63;">JEE Mock Tests</a>
        <a href="/pyq" style="font-weight:600;color:#005d63;">Previous Year Papers</a>
        <a href="/study-with-iitians" style="font-weight:600;color:#005d63;">Study With IITians Community</a>
        <a href="/jee-daily-target" style="font-weight:600;color:#005d63;">JEE Daily Target</a>
        <a href="/mentorship" style="font-weight:600;color:#005d63;">Mentorship</a>
        <a href="/resources" style="font-weight:600;color:#005d63;">Free Study Resources</a>
        <a href="/blog" style="font-weight:600;color:#005d63;">JEE &amp; College Blog</a>
      </nav>
    </header>
  `;
  writePrerenderedFile('', injectMetaAndContent(baseTemplate, homeMeta, homeBody));
  count++;

  // 2. Load Local Data
  const cutoffDataPath = path.join(ROOT_DIR, 'src', 'data', 'josaaCutoffs.json');
  const blogDataPath = path.join(ROOT_DIR, 'src', 'data', 'blogPosts.json');
  const blogGuidesPath = path.join(ROOT_DIR, 'src', 'data', 'blogGuidesIndex.json');

  let cutoffsMeta = {};
  let cutoffs = [];
  if (fs.existsSync(cutoffDataPath)) {
    const parsedCutoffs = JSON.parse(fs.readFileSync(cutoffDataPath, 'utf8'));
    cutoffsMeta = parsedCutoffs._meta || {};
    cutoffs = parsedCutoffs.entries || [];
  }
  const latestYear = Number(cutoffsMeta.year) || 2026;
  const lastUpdatedText = cutoffsMeta.lastUpdated || 'November 2, 2026';

  let blogPosts = [];
  if (fs.existsSync(blogDataPath)) {
    blogPosts = JSON.parse(fs.readFileSync(blogDataPath, 'utf8')) || [];
  }

  // Merge live Supabase blogs when network + env vars are available so new blogs get prerendered too
  const sbUrl = process.env.REACT_APP_SUPABASE_URL || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const sbKey = process.env.REACT_APP_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (sbUrl && sbKey) {
    try {
      const endpoint = new URL('/rest/v1/blogs', sbUrl);
      endpoint.searchParams.set('select', 'id,slug,title,image_url,meta_description,published,created_at,content_start,content_body,content_end,content,author_name');
      endpoint.searchParams.set('published', 'eq.true');
      endpoint.searchParams.set('order', 'created_at.desc');
      const res = await fetch(endpoint, {
        headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}` }
      });
      if (res.ok) {
        const livePosts = await res.json();
        if (Array.isArray(livePosts) && livePosts.length > 0) {
          blogPosts = livePosts;
        }
      }
    } catch {
      // Keep local blogPosts.json cache when offline
    }
  }

  let blogGuides = [];
  if (fs.existsSync(blogGuidesPath)) {
    blogGuides = JSON.parse(fs.readFileSync(blogGuidesPath, 'utf8')) || [];
  }

  console.log(`📊 Loaded ${cutoffs.length} cutoff rows and ${blogPosts.length} published blog posts.`);

  // 3. Blog Index (/blog)
  const blogIndexMeta = {
    title: 'JEE & College Admission Blog | CollegeMap',
    description: 'Read expert articles on JEE Main & Advanced preparation, JoSAA and CSAB counseling, college cutoffs, and branch selection by IITians.',
    canonical: 'https://collegemap.in/blog',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'JEE & College Admission Blog | CollegeMap',
      url: 'https://collegemap.in/blog'
    }
  };

  const blogCardsHtml = blogPosts.map(post => `
    <article style="border:1px solid #e2e8f0;border-radius:12px;padding:20px;background:#fff;margin-bottom:20px;">
      <h2 style="font-size:1.3rem;margin-bottom:8px;">
        <a href="/blog/${escapeHtml(post.slug)}" style="color:#0f172a;text-decoration:none;">${escapeHtml(post.title)}</a>
      </h2>
      <p style="color:#64748b;font-size:0.95rem;margin-bottom:12px;">${escapeHtml((post.meta_description || '').slice(0, 160))}</p>
      <div style="font-size:0.85rem;color:#005d63;font-weight:600;">
        <a href="/blog/${escapeHtml(post.slug)}" style="color:#005d63;text-decoration:underline;">Read Guide →</a>
      </div>
    </article>
  `).join('');

  const blogIndexBody = `
    <main style="max-width:1100px;margin:40px auto;padding:0 20px;">
      <header style="margin-bottom:32px;">
        <h1 style="font-size:2.4rem;color:#0f172a;margin-bottom:12px;">JEE & College Admission Blog</h1>
        <p style="font-size:1.1rem;color:#64748b;">Comprehensive preparation guides, JoSAA/CSAB counselling advice, and cutoff analyses curated by IITians.</p>
      </header>
      <section class="blog-grid" style="display:grid;grid-template-columns:repeat(auto-fill, minmax(320px, 1fr));gap:24px;">
        ${blogCardsHtml}
      </section>
    </main>
  `;
  writePrerenderedFile('blog', injectMetaAndContent(baseTemplate, blogIndexMeta, blogIndexBody));
  count++;

  // 4. Prerender All Blog Posts (/blog/:slug) with related posts + tool links (Fix 7)
  for (let idx = 0; idx < blogPosts.length; idx++) {
    const post = blogPosts[idx];
    if (!post.slug) continue;
    const postSlug = post.slug.toLowerCase().trim();
    const cleanDesc = (post.meta_description || post.title).slice(0, 155);
    const postUrl = `https://collegemap.in/blog/${postSlug}`;
    const postTitle = `${post.title} | CollegeMap`;

    const rawContent = [post.content_start, post.content_body, post.content_end, post.content].filter(Boolean).join('\n\n');
    const articleHtml = markdownToHtml(rawContent);

    const relatedBlogLinks = [];
    for (let offset = 1; offset <= 4 && blogPosts.length > 1; offset++) {
      const rp = blogPosts[(idx + offset) % blogPosts.length];
      if (rp && rp.slug && rp.slug !== post.slug) {
        relatedBlogLinks.push(rp);
      }
    }

    const postMeta = {
      title: postTitle,
      description: cleanDesc,
      canonical: postUrl,
      ogType: 'article',
      ogImage: post.image_url || 'https://collegemap.in/main_banner.png',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: cleanDesc,
        image: post.image_url ? [post.image_url] : ['https://collegemap.in/main_banner.png'],
        datePublished: post.created_at,
        dateModified: post.updated_at || post.created_at,
        author: {
          '@type': 'Person',
          name: post.author_name || 'Karthik Bansal',
          url: 'https://collegemap.in'
        },
        publisher: {
          '@type': 'Organization',
          name: 'CollegeMap',
          logo: {
            '@type': 'ImageObject',
            url: 'https://collegemap.in/logo512.png'
          }
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': postUrl
        }
      }
    };

    const postBody = `
      <article style="max-width:850px;margin:40px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;">
        <nav style="font-size:0.9rem;color:#64748b;margin-bottom:20px;">
          <a href="/" style="color:#005d63;text-decoration:none;">Home</a> /
          <a href="/blog" style="color:#005d63;text-decoration:none;">Blog</a> /
          <span>${escapeHtml(post.title)}</span>
        </nav>
        <header style="margin-bottom:28px;">
          <h1 style="font-size:2.2rem;line-height:1.25;color:#0f172a;margin-bottom:12px;">${escapeHtml(post.title)}</h1>
          <p style="color:#64748b;font-size:0.95rem;">By ${escapeHtml(post.author_name || 'Karthik Bansal')} · Published on ${new Date(post.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </header>
        ${post.image_url ? `<img src="${escapeHtml(post.image_url)}" alt="${escapeHtml(post.title)}" style="width:100%;max-height:440px;object-fit:cover;border-radius:12px;margin-bottom:32px;" />` : ''}
        <div class="blog-content" style="color:#334155;font-size:1.05rem;line-height:1.8;">
          ${articleHtml}
        </div>
        <hr style="margin:36px 0;border:0;border-top:1px solid #e2e8f0;" />
        <section style="margin-bottom:28px;">
          <h2 style="font-size:1.3rem;color:#0f172a;margin-bottom:12px;">Related Articles</h2>
          <ul style="padding-left:18px;line-height:1.8;">
            ${relatedBlogLinks.map(r => `<li><a href="/blog/${escapeHtml(r.slug.toLowerCase().trim())}" style="color:#005d63;font-weight:600;">${escapeHtml(r.title)}</a></li>`).join('')}
          </ul>
        </section>
        <section style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:20px;margin-bottom:24px;">
          <h2 style="font-size:1.15rem;color:#0f172a;margin-bottom:10px;">Explore CollegeMap Tools</h2>
          <div style="display:flex;gap:14px;flex-wrap:wrap;">
            <a href="/colleges" style="color:#005d63;font-weight:600;">All 124 Institute Cutoffs</a>
            <a href="/college-predictor/tool" style="color:#005d63;font-weight:600;">JEE College Predictor</a>
            <a href="/jee-mock-tests" style="color:#005d63;font-weight:600;">Free JEE Mock Tests</a>
            <a href="/mentorship" style="color:#005d63;font-weight:600;">1-on-1 IITian Mentorship</a>
          </div>
        </section>
        <footer style="margin-top:24px;">
          <a href="/blog" style="color:#005d63;font-weight:600;text-decoration:underline;">← Back to all articles</a>
        </footer>
      </article>
    `;

    writePrerenderedFile(`blog/${postSlug}`, injectMetaAndContent(baseTemplate, postMeta, postBody));
    count++;
  }

  // Build Institute aggregation map first so both branch pages & hub pages share it
  const instituteMap = new Map();
  const pairMap = new Map();
  for (const entry of cutoffs) {
    const shortName = shortInstituteName(entry.institute);
    const instSlug = toSlug(shortName);

    if (!instituteMap.has(instSlug)) {
      instituteMap.set(instSlug, {
        instSlug,
        fullName: entry.institute,
        shortName,
        institutionType: entry.institutionType,
        branchesMap: new Map(),
      });
    }
    const inst = instituteMap.get(instSlug);
    if (!inst.branchesMap.has(entry.branch)) {
      inst.branchesMap.set(entry.branch, {
        branchName: entry.branch,
        branchSlug: toSlug(entry.branch),
        rows: [],
      });
    }
    inst.branchesMap.get(entry.branch).rows.push(entry);

    const key = `${entry.institute}|||${entry.branch}`;
    if (!pairMap.has(key)) {
      pairMap.set(key, {
        institute: entry.institute,
        shortName,
        instSlug,
        branch: entry.branch,
        branchSlug: toSlug(entry.branch),
        institutionType: entry.institutionType,
        rows: [],
      });
    }
    pairMap.get(key).rows.push(entry);
  }

  const pickBestClosing = (rows, categoryBucket) => {
    const matches = rows.filter(
      (r) =>
        r.gender === 'Gender-Neutral' &&
        normalizeCategoryBucket(r.quota) === categoryBucket
    );
    if (!matches.length) return null;
    const preferred =
      matches.find(
        (m) =>
          m.quota === categoryBucket ||
          m.quota.startsWith('OS') ||
          m.quota.startsWith('AI')
      ) || matches[0];
    return preferred?.closingRank ?? null;
  };

  // Precompute branch rankings per institute
  const instBranchListMap = new Map();
  for (const inst of instituteMap.values()) {
    const firstRow = Array.from(inst.branchesMap.values())[0]?.rows[0];
    inst.exam = firstRow?.exam || (inst.institutionType === 'IIT' ? 'JEE_ADVANCED' : 'JEE_MAIN');
    const list = Array.from(inst.branchesMap.values()).map((b) => {
      const openEntry = findPreferredOpenEntry(b.rows);
      return {
        branchName: b.branchName,
        branchSlug: b.branchSlug,
        openClosingRank: openEntry?.closingRank ?? null,
        ewsClosingRank: pickBestClosing(b.rows, 'EWS'),
        obcClosingRank: pickBestClosing(b.rows, 'OBC-NCL'),
        scClosingRank: pickBestClosing(b.rows, 'SC'),
        stClosingRank: pickBestClosing(b.rows, 'ST'),
      };
    });
    list.sort((a, b) => (a.openClosingRank ?? 999999) - (b.openClosingRank ?? 999999));
    instBranchListMap.set(inst.instSlug, list);
  }

  // 5. Prerender All 571 College Cutoff Pages (/colleges/:instSlug/:branchSlug/cutoff)
  for (const item of pairMap.values()) {
    const { shortName, instSlug, branchSlug } = item;
    const examType = item.rows[0]?.exam === 'JEE_ADVANCED' ? 'Advanced' : 'Main';

    const openEntry = findPreferredOpenEntry(item.rows);
    const minOpening = Math.min(...item.rows.map(r => r.openingRank));
    const maxClosing = Math.max(...item.rows.map(r => r.closingRank));
    const openOpening = openEntry ? openEntry.openingRank : minOpening;
    const openClosing = openEntry ? openEntry.closingRank : maxClosing;
    const quotaLabel = openEntry?.quota || 'OPEN';

    const siblingBranches = (instBranchListMap.get(instSlug) || [])
      .filter(b => b.branchName !== item.branch)
      .slice(0, 6);

    const similarInstitutes = [];
    for (const peerInst of instituteMap.values()) {
      if (peerInst.institutionType !== item.institutionType || peerInst.instSlug === instSlug) continue;
      const peerBranch = (instBranchListMap.get(peerInst.instSlug) || []).find(
        (b) => b.branchName === item.branch
      );
      if (peerBranch) {
        similarInstitutes.push({
          shortName: peerInst.shortName,
          instSlug: peerInst.instSlug,
          branchName: peerBranch.branchName,
          branchSlug: peerBranch.branchSlug,
          openClosingRank: peerBranch.openClosingRank,
        });
      }
    }
    similarInstitutes.sort((a, b) => (a.openClosingRank ?? 999999) - (b.openClosingRank ?? 999999));
    const topSimilarInstitutes = similarInstitutes.slice(0, 5);

    const narrativeSections = buildCutoffNarrative({
      instituteName: item.institute,
      shortName,
      branchName: item.branch,
      institutionType: item.institutionType,
      examName: examType,
      year: latestYear,
      round: Number(cutoffsMeta.round) || 5,
      openQuotaLabel: quotaLabel,
      openOpeningRank: openOpening,
      openClosingRank: openClosing,
      entries: item.rows,
      siblingBranches,
      similarInstitutes: topSimilarInstitutes,
    });

    const narrativeHtml = narrativeSections.map(sec => `
      <div style="margin-bottom:16px;">
        <h3 style="font-size:1.05rem;color:#0f172a;margin:0 0 6px;">${escapeHtml(sec.heading)}</h3>
        <p style="color:#475569;line-height:1.75;margin:0;">${escapeHtml(sec.body)}</p>
      </div>
    `).join('');

    const matchedGuides = getRelatedGuides(blogGuides, item.institutionType, `${instSlug}/${branchSlug}`, 4);

    const pageUrl = `https://collegemap.in/colleges/${instSlug}/${branchSlug}/cutoff`;
    const title = `${shortName} ${item.branch} Cutoff ${latestYear}: JoSAA Opening & Closing Ranks | CollegeMap`;
    const description = `${item.institute} ${item.branch} JoSAA ${latestYear} closing rank: ${openClosing.toLocaleString()} (${quotaLabel}, Gender-Neutral). Category-wise ranks for EWS, OBC, SC, ST and female seats.`;

    const cutoffRowsHtml = item.rows.map(r => `
      <tr style="border-bottom:1px solid #f1f5f9;">
        <td style="padding:10px 14px;color:#0f172a;font-weight:600;">${escapeHtml(r.quota)}</td>
        <td style="padding:10px 14px;color:#475569;">${escapeHtml(r.gender)}</td>
        <td style="padding:10px 14px;color:#005d63;font-weight:700;">${r.openingRank ? r.openingRank.toLocaleString() : '-'}</td>
        <td style="padding:10px 14px;color:#005d63;font-weight:700;">${r.closingRank ? r.closingRank.toLocaleString() : '-'}</td>
      </tr>
    `).join('');

    const cutoffMeta = {
      title,
      description,
      canonical: pageUrl,
      ogType: 'article',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `What is the ${shortName} ${item.branch} cutoff ${latestYear}?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: `The ${shortName} ${item.branch} JoSAA ${latestYear} opening rank is ${openOpening.toLocaleString()} and closing rank is ${openClosing.toLocaleString()} for ${quotaLabel} Gender-Neutral seats.`
              }
            },
            {
              '@type': 'Question',
              name: `Which exam is required for ${shortName} ${item.branch}?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: `Admission to ${item.institute} ${item.branch} is through JEE ${examType} followed by JoSAA counselling.`
              }
            }
          ]
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://collegemap.in/' },
            { '@type': 'ListItem', position: 2, name: 'Colleges', item: 'https://collegemap.in/colleges' },
            { '@type': 'ListItem', position: 3, name: shortName, item: `https://collegemap.in/colleges/${instSlug}` },
            { '@type': 'ListItem', position: 4, name: item.branch, item: pageUrl }
          ]
        }
      ]
    };

    const cutoffBody = `
      <main style="max-width:1100px;margin:32px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;">
        <nav style="font-size:0.9rem;color:#64748b;margin-bottom:16px;">
          <a href="/" style="color:#005d63;text-decoration:none;">Home</a> /
          <a href="/colleges" style="color:#005d63;text-decoration:none;">Colleges</a> /
          <a href="/colleges/${instSlug}" style="color:#005d63;text-decoration:none;">${escapeHtml(shortName)}</a> /
          <span style="color:#0f172a;font-weight:600;">${escapeHtml(item.branch)}</span>
        </nav>
        <header style="margin-bottom:28px;">
          <h1 style="font-size:2rem;color:#0f172a;margin-bottom:8px;">${escapeHtml(shortName)} — ${escapeHtml(item.branch)} Cutoff ${latestYear}</h1>
          <p style="font-size:1.05rem;color:#64748b;">${escapeHtml(item.institute)} · JEE ${examType} ${latestYear} Opening &amp; Closing Ranks · Last updated: ${lastUpdatedText}</p>
          <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:20px;">
            <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:12px 18px;border-radius:10px;">
              <div style="font-size:0.8rem;color:#64748b;text-transform:uppercase;">${escapeHtml(quotaLabel)} Opening</div>
              <div style="font-size:1.3rem;font-weight:700;color:#005d63;">${openOpening.toLocaleString()}</div>
            </div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:12px 18px;border-radius:10px;">
              <div style="font-size:0.8rem;color:#64748b;text-transform:uppercase;">${escapeHtml(quotaLabel)} Closing</div>
              <div style="font-size:1.3rem;font-weight:700;color:#005d63;">${openClosing.toLocaleString()}</div>
            </div>
          </div>
        </header>

        <section style="margin-top:32px;overflow-x:auto;">
          <h2 style="font-size:1.4rem;color:#0f172a;margin-bottom:14px;">JoSAA ${latestYear} Category-wise Cutoffs</h2>
          <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;text-align:left;">
            <thead>
              <tr style="background:#f1f5f9;border-bottom:2px solid #cbd5e1;">
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;">Quota / Category</th>
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;">Gender</th>
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;">Opening Rank</th>
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;">Closing Rank</th>
              </tr>
            </thead>
            <tbody>
              ${cutoffRowsHtml}
            </tbody>
          </table>
        </section>

        <section style="margin-top:32px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
          <h2 style="font-size:1.35rem;color:#0f172a;margin:0 0 14px;">${escapeHtml(shortName)} ${escapeHtml(item.branch)} Cutoff ${latestYear} Analysis</h2>
          ${narrativeHtml}
          <p style="color:#475569;line-height:1.7;margin:14px 0 0;">
            Explore all branches on the <a href="/colleges/${instSlug}" style="color:#005d63;font-weight:600;">${escapeHtml(shortName)} Cutoff Hub</a> or check your rank eligibility with the <a href="/college-predictor/tool" style="color:#005d63;font-weight:600;">CollegeMap Predictor Tool</a>.
          </p>
        </section>

        ${siblingBranches.length ? `
        <section style="margin-top:28px;">
          <h2 style="font-size:1.25rem;color:#0f172a;margin-bottom:10px;">Other Branches at ${escapeHtml(shortName)}</h2>
          <ul style="padding-left:18px;line-height:1.8;">
            ${siblingBranches.map(sb => `<li><a href="/colleges/${instSlug}/${sb.branchSlug}/cutoff" style="color:#005d63;font-weight:600;">${escapeHtml(sb.branchName)}</a>${sb.openClosingRank ? ` (OPEN closing: ${sb.openClosingRank.toLocaleString()})` : ''}</li>`).join('')}
          </ul>
        </section>` : ''}

        ${topSimilarInstitutes.length ? `
        <section style="margin-top:28px;">
          <h2 style="font-size:1.25rem;color:#0f172a;margin-bottom:10px;">${escapeHtml(item.branch)} at Similar ${escapeHtml(item.institutionType)}s</h2>
          <ul style="padding-left:18px;line-height:1.8;">
            ${topSimilarInstitutes.map(sim => `<li><a href="/colleges/${sim.instSlug}/${sim.branchSlug}/cutoff" style="color:#005d63;font-weight:600;">${escapeHtml(sim.shortName)}</a>${sim.openClosingRank ? ` (OPEN closing: ${sim.openClosingRank.toLocaleString()})` : ''}</li>`).join('')}
          </ul>
        </section>` : ''}

        ${matchedGuides.length ? `
        <section style="margin-top:28px;">
          <h2 style="font-size:1.25rem;color:#0f172a;margin-bottom:10px;">Related Guides</h2>
          <ul style="padding-left:18px;line-height:1.8;">
            ${matchedGuides.map(g => `<li><a href="/blog/${escapeHtml(g.slug)}" style="color:#005d63;font-weight:600;">${escapeHtml(g.title)}</a></li>`).join('')}
          </ul>
        </section>` : ''}
      </main>
    `;

    writePrerenderedFile(`colleges/${instSlug}/${branchSlug}/cutoff`, injectMetaAndContent(baseTemplate, cutoffMeta, cutoffBody));
    count++;
  }

  // 5.5 Prerender All Institute Hub Pages (/colleges/:instSlug)
  for (const inst of instituteMap.values()) {
    const examType = inst.exam === 'JEE_ADVANCED' ? 'JEE Advanced' : 'JEE Main';
    const isNitOrIiit = inst.institutionType === 'NIT' || inst.institutionType === 'IIIT' || inst.institutionType === 'GFTI';
    const branches = instBranchListMap.get(inst.instSlug) || [];
    const topClosing = branches[0]?.openClosingRank;
    const cseBranch = branches.find(b => b.branchName.toLowerCase().includes('computer science'));
    const matchedGuides = getRelatedGuides(blogGuides, inst.institutionType, inst.instSlug, 4);

    const pageUrl = `https://collegemap.in/colleges/${inst.instSlug}`;
    const title = `${inst.shortName} Cutoff ${latestYear}: Branch-wise JoSAA Opening & Closing Ranks | CollegeMap`;
    const csePart = cseBranch?.openClosingRank ? ` CSE closed at ${cseBranch.openClosingRank.toLocaleString()} (OPEN).` : '';
    const description = `${inst.shortName} (${inst.fullName}) JoSAA ${latestYear} closing ranks for all ${branches.length} branches.${csePart} Category-wise cutoffs for OPEN, EWS, OBC-NCL, SC, and ST seats.`;

    const branchRowsHtml = branches.map(b => `
      <tr style="border-bottom:1px solid #f1f5f9;">
        <td style="padding:12px 14px;font-weight:600;">
          <a href="/colleges/${inst.instSlug}/${b.branchSlug}/cutoff" style="color:#005d63;text-decoration:none;">${escapeHtml(b.branchName)}</a>
        </td>
        <td style="padding:12px 14px;color:#0f172a;font-weight:700;text-align:right;">${b.openClosingRank ? b.openClosingRank.toLocaleString() : '—'}</td>
        <td style="padding:12px 14px;color:#475569;text-align:right;">${b.ewsClosingRank ? b.ewsClosingRank.toLocaleString() : '—'}</td>
        <td style="padding:12px 14px;color:#475569;text-align:right;">${b.obcClosingRank ? b.obcClosingRank.toLocaleString() : '—'}</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="/colleges/${inst.instSlug}/${b.branchSlug}/cutoff" style="color:#005d63;font-weight:600;text-decoration:underline;font-size:0.85rem;">View Cutoff →</a>
        </td>
      </tr>
    `).join('');

    const instMeta = {
      title,
      description,
      canonical: pageUrl,
      ogType: 'article',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `What is the cutoff for ${inst.shortName} in ${latestYear}?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: `${inst.shortName} cutoffs vary by branch. ${branches[0]?.branchName || 'Top branch'} closes at rank ${topClosing ? topClosing.toLocaleString() : 'top percentile'} for OPEN seats.`
              }
            },
            {
              '@type': 'Question',
              name: `Which exam is required for admission to ${inst.shortName}?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: `Candidates must qualify ${examType} and participate in JoSAA${isNitOrIiit ? '/CSAB' : ''} counselling.`
              }
            }
          ]
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://collegemap.in/' },
            { '@type': 'ListItem', position: 2, name: 'Colleges', item: 'https://collegemap.in/colleges' },
            { '@type': 'ListItem', position: 3, name: inst.shortName, item: pageUrl }
          ]
        }
      ]
    };

    const instBody = `
      <main style="max-width:1100px;margin:32px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;">
        <nav style="font-size:0.9rem;color:#64748b;margin-bottom:16px;">
          <a href="/" style="color:#005d63;text-decoration:none;">Home</a> /
          <a href="/colleges" style="color:#005d63;text-decoration:none;">Colleges</a> /
          <span style="color:#0f172a;font-weight:600;">${escapeHtml(inst.shortName)}</span>
        </nav>
        <header style="margin-bottom:28px;">
          <div style="display:inline-block;padding:4px 12px;background:#005d63;color:#fff;border-radius:20px;font-size:0.75rem;font-weight:700;text-transform:uppercase;margin-bottom:12px;">
            ${escapeHtml(inst.institutionType)} · JoSAA ${latestYear} · Updated ${lastUpdatedText}
          </div>
          <h1 style="font-size:2.2rem;color:#0f172a;margin-bottom:8px;">${escapeHtml(inst.shortName)} Cutoff ${latestYear}</h1>
          <p style="font-size:1.05rem;color:#64748b;">${escapeHtml(inst.fullName)} · Branch-wise JoSAA Opening &amp; Closing Ranks</p>
        </header>

        ${isNitOrIiit ? `<p style="background:#ecfeff;border:1px solid #a5f3fc;padding:12px 16px;border-radius:10px;color:#164e63;margin-bottom:20px;">${inst.institutionType === 'NIT' ? 'Home State (50%) and Other State (50%) quotas apply at NITs. Click any branch to compare HS vs OS closing ranks.' : 'IIIT seats are allotted under the All India (AI) quota pool.'}</p>` : ''}

        <section style="margin-top:24px;overflow-x:auto;">
          <h2 style="font-size:1.4rem;color:#0f172a;margin-bottom:14px;">Branch-wise Closing Ranks (JoSAA ${latestYear})</h2>
          <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;text-align:left;">
            <thead>
              <tr style="background:#f1f5f9;border-bottom:2px solid #cbd5e1;">
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;">Branch / Programme</th>
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;text-align:right;">OPEN</th>
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;text-align:right;">EWS</th>
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;text-align:right;">OBC-NCL</th>
                <th style="padding:12px 14px;color:#0f172a;font-size:0.85rem;text-transform:uppercase;text-align:center;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${branchRowsHtml}
            </tbody>
          </table>
        </section>

        ${matchedGuides.length ? `
        <section style="margin-top:32px;">
          <h2 style="font-size:1.3rem;color:#0f172a;margin-bottom:10px;">Related Guides</h2>
          <ul style="padding-left:18px;line-height:1.8;">
            ${matchedGuides.map(g => `<li><a href="/blog/${escapeHtml(g.slug)}" style="color:#005d63;font-weight:600;">${escapeHtml(g.title)}</a></li>`).join('')}
          </ul>
        </section>` : ''}
      </main>
    `;

    writePrerenderedFile(`colleges/${inst.instSlug}`, injectMetaAndContent(baseTemplate, instMeta, instBody));
    count++;
  }

  // 5.8 Prerender Colleges Index (/colleges) matching Most competitive + All institutes layout
  const instListSorted = Array.from(instituteMap.values())
    .map(inst => {
      const branches = instBranchListMap.get(inst.instSlug) || [];
      return {
        ...inst,
        totalBranches: branches.length,
        topClosingRank: branches[0]?.openClosingRank ?? null,
      };
    })
    .sort((a, b) => (a.topClosingRank ?? 999999) - (b.topClosingRank ?? 999999));

  const featuredInsts = instListSorted.slice(0, 4);
  const restInsts = instListSorted.slice(4);

  const featuredHtml = featuredInsts.map(i => `
    <a href="/colleges/${i.instSlug}" style="display:flex;flex-direction:column;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 20px;text-decoration:none;color:inherit;">
      <span style="font-size:0.78rem;color:#64748b;margin-bottom:6px;">${i.totalBranches} branches</span>
      <strong style="font-size:1.05rem;color:#0f172a;margin-bottom:10px;">${escapeHtml(i.shortName)}</strong>
      <span style="font-size:0.78rem;color:#64748b;margin-bottom:4px;">Top OPEN closing</span>
      <strong style="font-size:1.4rem;color:#0e4f51;">${i.topClosingRank ? i.topClosingRank.toLocaleString() : '—'}</strong>
    </a>
  `).join('');

  const restHtml = restInsts.map(i => `
    <a href="/colleges/${i.instSlug}" style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:13px 16px;text-decoration:none;color:inherit;">
      <span style="font-size:0.9rem;font-weight:600;color:#0f172a;">${escapeHtml(i.shortName)}</span>
      <strong style="font-size:0.9rem;color:#0e4f51;">${i.topClosingRank ? i.topClosingRank.toLocaleString() : '—'}</strong>
    </a>
  `).join('');

  writePrerenderedFile('colleges', injectMetaAndContent(baseTemplate, {
    title: 'Explore Top Engineering Colleges in India | IITs, NITs & IIITs — CollegeMap',
    description: `Explore all ${instListSorted.length} IITs, NITs, IIITs, and GFTIs in India. View JoSAA ${latestYear} branch-wise cutoffs, NIRF rankings, courses offered, and placements.`,
    canonical: 'https://collegemap.in/colleges'
  }, `
    <section style="background:#e6f2f1;border-bottom:1px solid #d5e6e5;padding:34px 24px;font-family:system-ui,-apple-system,sans-serif;">
      <div style="max-width:1180px;margin:0 auto;">
        <h1 style="font-size:2.1rem;color:#0e3839;margin:0 0 6px;">Explore IITs, NITs &amp; IIITs</h1>
        <p style="font-size:1rem;color:#4f6b6c;margin:0;">Browse JoSAA ${latestYear} cutoffs across ${instListSorted.length} institutes</p>
      </div>
    </section>
    <main style="max-width:1180px;margin:32px auto;padding:0 24px;font-family:system-ui,-apple-system,sans-serif;">
      <section style="margin-bottom:32px;">
        <h2 style="font-size:1.15rem;color:#0f172a;margin:0 0 14px;">Most competitive</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;">${featuredHtml}</div>
      </section>
      <section>
        <h2 style="font-size:1.15rem;color:#0f172a;margin:0 0 16px;">All institutes (${instListSorted.length})</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;">${restHtml}</div>
        <p style="font-size:0.8rem;color:#64748b;margin-top:14px;">Number shows Top OPEN closing rank</p>
      </section>
    </main>
  `));
  count++;

  // 6. Prerender Rich Landing Pages (Fix 8: >=300 words + FAQ + real links) + Core Static Pages
  const pyqItems = loadPyqItems();
  const pyqLinksHtml = pyqItems.filter(p => p.paperUrl).map(p => {
    const descTitle = `${p.exam} ${p.year} ${p.date} ${p.shift} Paper with Solutions`;
    return `<li><a href="${escapeHtml(p.paperUrl)}" target="_blank" rel="noopener noreferrer" style="color:#005d63;font-weight:600;">${escapeHtml(descTitle)}</a></li>`;
  }).join('');

  const richLandingPages = [
    {
      path: 'study-with-iitians',
      title: 'JEE Community: Study With IITians and Fellow Aspirants | CollegeMap',
      description: 'Join CollegeMap\'s free JEE study community. Study alongside IITians through live YouTube sessions, WhatsApp study groups, daily targets, and authentic CBT mock test analysis.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'What is the fee for the JEE 2027 Test Series?',
            acceptedAnswer: { '@type': 'Answer', text: 'The JEE 2027 Test Series costs a one-time fee of Rs. 199 and includes all JEE Mains 2026 CBT shift papers plus IITian strategy discussions.' }
          },
          {
            '@type': 'Question',
            name: 'What does the free Study With IITians JEE Community include?',
            acceptedAnswer: { '@type': 'Answer', text: 'Members get WhatsApp doubt-solving access with IITians, JEE Daily Target leaderboard challenges, and live YouTube strategy discussions.' }
          }
        ]
      },
      body: `
        <main style="max-width:1000px;margin:40px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;color:#334155;line-height:1.7;">
          <h1 style="font-size:2.2rem;color:#0f172a;margin-bottom:12px;">JEE Community: Study With IITians and Fellow Aspirants</h1>
          <p>Preparing for JEE Main and JEE Advanced requires consistent daily effort, reliable peer accountability, and practical mentorship from people who have already cleared the exam. The Study With IITians community connects Class 11, Class 12, and dropper aspirants directly with rankers and current students at top IITs for daily accountability, concept doubt clearing, and realistic exam temperament.</p>
          <h2 style="font-size:1.4rem;color:#0f172a;margin:24px 0 10px;">What Members Get Inside the Community</h2>
          <ul>
            <li><strong>JEE Mains 2027 Test Series:</strong> Practice all JEE Mains 2026 real shift papers in authentic NTA CBT mode with post-test strategy discussions led by IITians for a one-time fee of Rs. 199.</li>
            <li><strong>JEE Daily Target &amp; Leaderboard:</strong> Solve curated daily Physics, Chemistry, and Mathematics problems, track your accuracy against fellow JEE aspirants on the live leaderboard, and maintain a 50-day streak to earn an official CollegeMap T-shirt reward.</li>
            <li><strong>Peer Doubt Solving &amp; Live YouTube Discussions:</strong> Ask chapter doubts in active WhatsApp study groups, review common exam traps with IIT mentors, and attend live YouTube strategy sessions covering mock-test pacing, revision planning, and branch selection.</li>
            <li><strong>1-on-1 IITian Guidance:</strong> Connect with an IIT student to resolve personalized preparation roadblocks, backlog schedules, and JoSAA/CSAB counselling decisions.</li>
          </ul>
          <h2 style="font-size:1.35rem;color:#0f172a;margin:24px 0 10px;">Frequently Asked Questions</h2>
          <h3>What is the fee for the JEE 2027 Test Series and how long is it valid?</h3>
          <p>The JEE 2027 Test Series is available for a one-time fee of Rs. 199 with full access until JEE Mains 2027 First Session, including authentic CBT mocks and post-paper IITian strategy reviews.</p>
          <h3>What tests and discussions are included?</h3>
          <p>Members get full access to official JEE Main 2026 shift papers and curated full-length mock tests in NTA CBT format with timers, question palettes, +4/-1 marking, and post-paper IITian review sessions.</p>
          <h3>Can I join the JEE community for free?</h3>
          <p>Yes. The WhatsApp peer community, YouTube live sessions, and JEE Daily Target streak challenges are free for every JEE aspirant across India.</p>
          <p style="margin-top:18px;">Explore related preparation tools: <a href="/jee-daily-target">JEE Daily Target</a> · <a href="/jee-mock-tests">Free JEE Mock Tests</a> · <a href="/mentorship">1-on-1 Mentorship</a> · <a href="/college-predictor">College Predictor</a> · <a href="/blog">JEE &amp; JoSAA Blog</a>.</p>
        </main>
      `
    },
    {
      path: 'jee-mock-tests',
      title: 'JEE Main Mock Tests 2027 Free | Real NTA CBT Portal & Custom Test Builder — CollegeMap',
      description: 'Attempt free JEE Main mock tests in an authentic NTA CBT interface. Practice 2023–2026 shift papers and 10,000+ Physics, Chemistry & Maths questions with instant +4/-1 analysis.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Are the JEE Main mock tests on CollegeMap completely free?',
            acceptedAnswer: { '@type': 'Answer', text: 'Yes, all official previous-year JEE Main papers and Custom Test Builder sessions are 100% free with instant score and time analysis.' }
          },
          {
            '@type': 'Question',
            name: 'How does the JEE Main CBT scoring and analysis work?',
            acceptedAnswer: { '@type': 'Answer', text: 'Tests follow the official NTA marking scheme (+4 for correct answers, -1 for wrong single-choice MCQs) and break down time per question and accuracy.' }
          }
        ]
      },
      body: `
        <main style="max-width:1000px;margin:40px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;color:#334155;line-height:1.7;">
          <h1 style="font-size:2.2rem;color:#0f172a;margin-bottom:12px;">JEE Main Mock Tests Free — Authentic NTA CBT Simulator</h1>
          <p>Practicing inside an authentic Computer Based Test (CBT) environment is one of the fastest ways to boost your JEE Main percentile and eliminate silly exam-day mistakes. CollegeMap’s free JEE Mock Tests portal lets you attempt full-length official JEE Main shift papers and chapter-wise practice tests curated by IITians across Physics, Chemistry, and Mathematics.</p>
          <h2 style="font-size:1.4rem;color:#0f172a;margin:24px 0 10px;">What Our Tests Cover &amp; How Many Questions Are Available</h2>
          <p>Attempt full 300-mark official papers (75 questions: 20 single-correct MCQs and 5 numerical integer-type questions per subject) covering the entire NCERT Class 11 and Class 12 JEE Main syllabus. Choose from 20+ official JEE Main shift papers across 2023, 2024, 2025, and 2026, or launch the Custom Test Builder to assemble targeted chapter-wise quizzes from over 10,000 JEE Main PYQs and 7,500+ special CollegeMap questions.</p>
          <h2 style="font-size:1.4rem;color:#0f172a;margin:24px 0 10px;">Official +4 / -1 NTA Scoring &amp; Time Efficiency Analysis</h2>
          <p>Every mock test enforces NTA’s exact +4 / -1 marking rules, 180-minute countdown timer, interactive question palette (Answered, Not Answered, Marked for Review), and built-in scientific calculator. Immediately after submission, your performance report analyzes productive time on correct answers, wasted time on trapped questions, rapid guesses under 45 seconds, and step-by-step solution hints.</p>
          <h3 style="font-size:1.15rem;color:#0f172a;margin:20px 0 8px;">Sample JEE Main Physics Question</h3>
          <p><strong>Q:</strong> A particle executes simple harmonic motion with amplitude A and angular frequency &omega;. At what displacement from the mean position is its kinetic energy equal to three times its potential energy? <strong>Answer:</strong> x = A / 2 (since KE = 3 PE means total energy equals 4 PE).</p>
          <h2 style="font-size:1.35rem;color:#0f172a;margin:24px 0 10px;">Frequently Asked Questions</h2>
          <h3>Are the JEE Main mock tests on CollegeMap completely free?</h3>
          <p>Yes. Every official shift paper and custom test created on the CollegeMap CBT portal is 100% free to attempt with full analytics.</p>
          <h3>Does the test portal simulate the exact NTA screen?</h3>
          <p>Yes, including subject tabs, question status colors, numerical keypad, and automated submission when time expires.</p>
          <p style="margin-top:18px;"><a href="/pyq">Download JEE Main PYQ PDFs</a> · <a href="/jee-daily-target">Practice Daily Targets</a> · <a href="/college-predictor">Predict Your Rank &amp; College</a> · <a href="/study-with-iitians">Join Study With IITians Community</a></p>
        </main>
      `
    },
    {
      path: 'pyq',
      title: 'JEE Main Previous Year Question Papers (2023–2025) | Shift-wise PDFs & Solutions — CollegeMap',
      description: 'Download official JEE Main previous year question papers with answer keys and solutions. Filter 50+ shift-wise Session 1 and Session 2 PDFs or attempt them in live CBT mode.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Are all JEE Main previous year question papers free to download?',
            acceptedAnswer: { '@type': 'Answer', text: 'Yes, all 50+ shift-wise JEE Main question papers and answer keys are free to view and download in PDF format.' }
          },
          {
            '@type': 'Question',
            name: 'Can I attempt these past papers as online mock tests?',
            acceptedAnswer: { '@type': 'Answer', text: 'Yes, you can attempt previous-year papers in timed NTA CBT mode on the CollegeMap JEE Mock Tests portal.' }
          }
        ]
      },
      body: `
        <main style="max-width:1000px;margin:40px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;color:#334155;line-height:1.7;">
          <h1 style="font-size:2.2rem;color:#0f172a;margin-bottom:12px;">JEE Main Previous Year Question Papers (2023–2025)</h1>
          <p>Solving official NTA JEE Main previous year papers is the highest-ROI practice before Session 1 and Session 2. Every shift paper below reflects the exact difficulty distribution and numerical-value pattern tested across Physics, Chemistry, and Mathematics. After reviewing PDFs, attempt live timed papers on our <a href="/jee-mock-tests">Free JEE Mock Test Portal</a> or revise concepts with <a href="/resources">JEE Busters Notes</a>.</p>
          <h2 style="font-size:1.35rem;color:#0f172a;margin:24px 0 12px;">Official Shift-wise Question Papers (${pyqItems.length} Papers)</h2>
          <ul style="line-height:1.9;padding-left:20px;">
            ${pyqLinksHtml}
          </ul>
        </main>
      `
    }
  ];

  for (const rp of richLandingPages) {
    const meta = {
      title: rp.title,
      description: rp.description,
      canonical: `https://collegemap.in/${rp.path}`,
      jsonLd: rp.jsonLd
    };
    writePrerenderedFile(rp.path, injectMetaAndContent(baseTemplate, meta, rp.body));
    count++;
  }

  const staticPages = [
    {
      path: 'college-predictor',
      title: 'JEE College Predictor 2026 | Predict IIT, NIT & IIIT Ranks | CollegeMap',
      description: 'Predict your best college and branch based on real JoSAA and CSAB cutoff ranks for JEE Main and JEE Advanced.'
    },
    {
      path: 'branch-comparison',
      title: 'Branch Comparison Tool: Compare College Branches & Placements | CollegeMap',
      description: 'Compare curriculum, cutoff ranks, average packages, and future scopes across branches in top engineering institutes.'
    },
    {
      path: 'mentorship',
      title: 'JEE Mentorship Programs | 1-on-1 IITian Guidance & Daily Schedules — CollegeMap',
      description: 'Enroll in CollegeMap\'s structured JEE mentorship programs led by IITians. Get personalized daily study schedules and 1-on-1 guidance.'
    },
    {
      path: 'jee-daily-target',
      title: 'JEE Daily Target & Live Leaderboard: Practice Daily Targets | CollegeMap',
      description: 'Test your concept mastery every day with curated daily targets in Physics, Chemistry, and Mathematics.'
    },
    {
      path: 'talk-to-iitians',
      title: 'Talk to IITians | 1-on-1 Mentorship with IIT Students — CollegeMap',
      description: 'Book a 1-on-1 session with a current IIT student. Get personalized advice on JEE strategy, college selection, branch choices, and campus life.'
    },
    {
      path: 'about-us',
      title: 'About CollegeMap | Our Mission, Vision & Team — Built by IITians',
      description: 'Built by IITians to help future students make smarter college decisions.'
    },
    {
      path: 'how-it-works',
      title: 'How It Works: Data-Driven College & Branch Guidance | CollegeMap',
      description: 'Discover how CollegeMap\'s smart algorithm and 3rd/4th year IITian insights predict cutoffs and match you to your ideal engineering college and branch.'
    },
    {
      path: 'privacy-policy',
      title: 'Privacy Policy | CollegeMap',
      description: 'Privacy policy and data handling guidelines for CollegeMap.'
    },
    {
      path: 'terms-and-conditions',
      title: 'Terms and Conditions | CollegeMap',
      description: 'Terms and conditions for utilizing CollegeMap services and tools.'
    },
    {
      path: 'contact',
      title: 'Contact CollegeMap | Get in Touch — Support & Feedback',
      description: 'Have questions about CollegeMap? Contact us via email or phone. We\'d love to hear your feedback.'
    },
    {
      path: 'team',
      title: 'Our Team | IITians & Engineers Behind CollegeMap',
      description: 'Meet the team of IITians, developers, and educators building CollegeMap.'
    },
    {
      path: 'refund',
      title: 'Cancellation & Refund Policy | CollegeMap',
      description: 'Read the CollegeMap cancellation and refund policy for paid counseling sessions.'
    },
    {
      path: 'news',
      title: 'NTA News & JEE Exam Updates | Live Official Notifications — CollegeMap',
      description: 'Stay updated with live official notifications and circulars from NTA for JEE Main and JEE Advanced.'
    },
    {
      path: 'college-predictor/tool',
      title: 'JEE College Predictor Tool 2026 | Check Eligible IITs, NITs & IIITs — CollegeMap',
      description: 'Enter your JEE Main or JEE Advanced rank and category to find matching IIT, NIT, IIIT, and GFTI branch options from JoSAA 2026 cutoffs.'
    },
    {
      path: 'branch-comparison/tool',
      title: 'Compare Engineering Branches & Cutoff Trends | CollegeMap',
      description: 'Side-by-side comparison of engineering branches across top IITs, NITs, and IIITs using real JoSAA cutoff ranks and curriculum insights.'
    },
    {
      path: 'resources',
      title: 'Free JEE Study Material, JEE Busters & Cheatsheets | CollegeMap',
      description: 'Download free JEE Main & Advanced formula sheets, JEE Busters short notes, practice sheets, and reference guides curated by IITians.'
    },
    {
      path: 'resources/jeebusters',
      title: 'JEE Busters Notes | Free Chapter-Wise Revision — CollegeMap',
      description: 'Concise JEE Busters notes for Physics, Chemistry, and Mathematics revision curated by IITians.'
    },
    {
      path: 'resources/shortnotes',
      title: 'JEE Short Notes & Formula Cheatsheets | CollegeMap',
      description: 'Quick-revision JEE short notes and high-yield formula sheets across Physics, Chemistry, and Mathematics.'
    },
    {
      path: 'resources/cheatsheets',
      title: 'JEE Formula Cheatsheets | Physics, Chemistry & Maths — CollegeMap',
      description: 'Download structured JEE Main & Advanced formula cheatsheets for rapid last-month revision.'
    },
    {
      path: 'resources/practice',
      title: 'JEE Practice Sheets & Chapter Problems | CollegeMap',
      description: 'Curated chapter-wise JEE Main and Advanced practice sheets selected by IIT mentors.'
    },
    {
      path: 'resources/referencebooks',
      title: 'Recommended JEE Reference Books | CollegeMap',
      description: 'IITian-recommended JEE Main & Advanced reference books and subject-wise problem collections.'
    },
    {
      path: 'join-as-mentor',
      title: 'Join CollegeMap as an IIT Mentor | CollegeMap',
      description: 'Apply to mentor JEE aspirants and guide future engineers with CollegeMap.'
    },
    {
      path: 'seminar',
      title: 'CollegeMap JEE Strategy Seminars & Live Sessions',
      description: 'Join live IITian seminars on JEE preparation, rank improvement, and JoSAA branch selection.'
    },
    {
      path: 'lp',
      title: 'CollegeMap | JEE Preparation & Counselling by IITians',
      description: 'Comprehensive JEE preparation, free NTA CBT mocks, JoSAA cutoffs, and 1-on-1 IITian mentorship.'
    },
    {
      path: 'jee-mock-tests/custom',
      title: 'Custom JEE Mock Test Builder | Chapter-Wise CBT Practice — CollegeMap',
      description: 'Build custom chapter-wise JEE Main & Advanced CBT tests from 10,000+ curated questions.'
    },
    {
      path: 'exams/custom',
      title: 'Custom JEE Practice Test Builder | CollegeMap',
      description: 'Create targeted JEE practice tests by subject, chapter, and difficulty inside our NTA CBT interface.'
    },
    {
      path: 'login',
      title: 'Sign In | CollegeMap',
      description: 'Sign in to your CollegeMap account to track JEE mock tests, daily targets, and mentorship.',
      noindex: true
    },
    {
      path: 'questionnaire',
      title: 'Counselling Preference Questionnaire | CollegeMap',
      description: 'Answer a few questions to tailor your CollegeMap college and mentorship recommendations.',
      noindex: true
    },
    {
      path: 'results',
      title: 'Counselling Recommendations | CollegeMap',
      description: 'Personalized JEE counselling recommendations on CollegeMap.',
      noindex: true
    },
    {
      path: 'college-predictor/results',
      title: 'Predicted Colleges | CollegeMap',
      description: 'Your predicted IIT, NIT, IIIT, and GFTI branch options on CollegeMap.',
      noindex: true
    },
    {
      path: 'enhanced-questions',
      title: 'Enhanced Practice Questions | CollegeMap',
      description: 'Curated practice questions for registered CollegeMap members.',
      noindex: true
    },
    {
      path: 'exams/dashboard',
      title: 'CBT Mock Test Analytics Dashboard | CollegeMap',
      description: 'Review your CollegeMap mock test history, accuracy, and time efficiency.',
      noindex: true
    },
    {
      path: 'coming-soon',
      title: 'Coming Soon | CollegeMap',
      description: 'Upcoming feature from CollegeMap.',
      noindex: true
    }
  ];

  for (const sp of staticPages) {
    const meta = {
      title: sp.title,
      description: sp.description,
      canonical: `https://collegemap.in/${sp.path}`,
      noindex: Boolean(sp.noindex)
    };
    const body = `
      <main style="max-width:1000px;margin:40px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;">
        <h1 style="font-size:2.2rem;color:#0f172a;margin-bottom:12px;">${escapeHtml(sp.title.split('|')[0].trim())}</h1>
        <p style="font-size:1.1rem;color:#475569;margin-bottom:24px;">${escapeHtml(sp.description)}</p>
        <nav style="display:flex;gap:14px;flex-wrap:wrap;">
          <a href="/colleges" style="color:#005d63;font-weight:600;">Explore Colleges</a>
          <a href="/study-with-iitians" style="color:#005d63;font-weight:600;">Study With IITians Community</a>
          <a href="/jee-mock-tests" style="color:#005d63;font-weight:600;">JEE Mock Tests</a>
          <a href="/blog" style="color:#005d63;font-weight:600;">Blog Guides</a>
        </nav>
      </main>
    `;
    writePrerenderedFile(sp.path, injectMetaAndContent(baseTemplate, meta, body));
    count++;
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n🎉 Prerendering complete! Successfully generated ${count} complete static HTML pages in ${durationSec}s.`);
}

runPrerender().catch(err => {
  console.error('❌ Prerender encountered an error:', err);
  process.exit(1);
});
