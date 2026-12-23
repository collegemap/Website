/**
 * scripts/import2026Cutoffs.js
 * ----------------------------
 * Converts public/data/jee_2026_cutoffs.json into normalized:
 *   - src/data/josaaCutoffs.json
 *   - Backend/data/josaaCutoffs.json
 *   - src/data/institutesIndex.json
 *
 * Run: node scripts/import2026Cutoffs.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SOURCE_PATH = path.join(ROOT, 'public', 'data', 'jee_2026_cutoffs.json');
const OUT_SRC = path.join(ROOT, 'src', 'data', 'josaaCutoffs.json');
const OUT_BACKEND = path.join(ROOT, 'Backend', 'data', 'josaaCutoffs.json');
const OUT_INDEX = path.join(ROOT, 'src', 'data', 'institutesIndex.json');

function toSlug(str) {
  return str
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function shortInstituteName(fullName) {
  let s = fullName.trim();
  s = s.replace(/^Indian Institute of Technology\s+/i, 'IIT ');
  s = s.replace(/^National Institute of Technology,?\s+/i, 'NIT ');
  s = s.replace(/^Indian Institute of Information Technology\s*\(IIIT\)\s*,?\s*/i, 'IIIT ');
  s = s.replace(/^Indian Institute of Information Technology,?\s+/i, 'IIIT ');
  s = s.replace(/^Indian Institute of Science,\s*Bangalore$/i, 'IISc Bangalore');
  return s.replace(/\s+/g, ' ').trim();
}

function classifyInstitute(instituteName) {
  const n = instituteName.toLowerCase().trim();
  if (n.startsWith('indian institute of technology')) return 'IIT';
  if (
    n.includes('national institute of technology') ||
    n.includes('indian institute of engineering science and technology, shibpur')
  ) {
    return 'NIT';
  }
  if (
    n.startsWith('indian institute of information technology') ||
    n.startsWith('atal bihari vajpayee indian institute of information technology') ||
    n.startsWith('pt. dwarka prasad mishra indian institute of information technology')
  ) {
    return 'IIIT';
  }
  return 'GFTI';
}

function cleanBranchName(branch) {
  return branch
    .replace(/\s*\(4 Years,\s*Bachelor of Technology\)$/i, '')
    .replace(/\s*\(4 Years,\s*Bachelor of Science\)$/i, '')
    .replace(/\s*\(4 Years,\s*B\.\s*Tech\s*\/\s*B\.\s*Tech\s*\(Hons\.\)\)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRank(val) {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return { rank: Math.round(val), preparatory: false };
  }
  const str = String(val ?? '').trim();
  const preparatory = /P$/i.test(str);
  const numStr = str.replace(/P$/i, '').split('.')[0].trim();
  const num = Number.parseInt(numStr, 10);
  if (!Number.isFinite(num)) return null;
  return { rank: num, preparatory };
}

function normalizeQuotaPool(quotaPrefix) {
  if (quotaPrefix === 'HS') return 'HOME_STATE';
  if (quotaPrefix === 'OS') return 'OTHER_STATE';
  return 'ALL_INDIA';
}

function run() {
  if (!fs.existsSync(SOURCE_PATH)) {
    console.error(`❌ Source file not found: ${SOURCE_PATH}`);
    process.exit(1);
  }

  const rawDoc = JSON.parse(fs.readFileSync(SOURCE_PATH, 'utf8'));
  const rawRows = Array.isArray(rawDoc) ? rawDoc : (rawDoc.data || rawDoc.entries || []);

  const entries = [];
  let skipped = 0;

  for (const row of rawRows) {
    const op = parseRank(row.openingRank);
    const cl = parseRank(row.closingRank);
    if (!op || !cl) {
      skipped++;
      continue;
    }

    const institute = String(row.institute || '').replace(/\s+/g, ' ').trim();
    const branch = cleanBranchName(String(row.branch || ''));
    if (!institute || !branch) {
      skipped++;
      continue;
    }

    const institutionType = classifyInstitute(institute);
    const isIISc = institute.toLowerCase().includes('indian institute of science, bangalore');
    const exam = institutionType === 'IIT' || isIISc ? 'JEE_ADVANCED' : 'JEE_MAIN';
    const gender = String(row.gender || '').includes('Female') ? 'Female-only' : 'Gender-Neutral';

    const quotaPrefix = String(row.quota || 'AI').trim();
    const seatType = String(row.seatType || 'OPEN').trim();
    const quota = institutionType === 'IIT' ? seatType : `${quotaPrefix}${seatType}`;
    const quotaPool = institutionType === 'IIT' ? 'ALL_INDIA' : normalizeQuotaPool(quotaPrefix);

    const normalized = {
      exam,
      year: Number(row.year) || 2026,
      round: Number(row.round) || 5,
      institutionType,
      institute,
      branch,
      gender,
      quota,
      quotaPool,
      openingRank: op.rank,
      closingRank: cl.rank,
    };
    if (op.preparatory || cl.preparatory) {
      normalized.preparatory = true;
    }

    entries.push(normalized);
  }

  // Sort deterministically: IIT -> NIT -> IIIT -> GFTI
  const typeOrder = { IIT: 0, NIT: 1, IIIT: 2, GFTI: 3 };
  entries.sort((a, b) => {
    const td = (typeOrder[a.institutionType] ?? 4) - (typeOrder[b.institutionType] ?? 4);
    if (td !== 0) return td;
    if (a.institute !== b.institute) return a.institute.localeCompare(b.institute);
    return a.branch.localeCompare(b.branch);
  });

  const stats = fs.statSync(SOURCE_PATH);
  const lastUpdatedIso = stats.mtime.toISOString().split('T')[0];
  const lastUpdated = stats.mtime.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const years = [...new Set(entries.map((e) => e.year))];
  const rounds = [...new Set(entries.map((e) => e.round))];

  const outDoc = {
    _meta: {
      source: 'public/data/jee_2026_cutoffs.json',
      year: Math.max(...years, 2026),
      round: Math.max(...rounds, 5),
      lastUpdated,
      lastUpdatedIso,
      entryCount: entries.length,
    },
    entries,
  };

  const jsonText = JSON.stringify(outDoc);
  fs.writeFileSync(OUT_SRC, jsonText, 'utf8');
  fs.writeFileSync(OUT_BACKEND, jsonText, 'utf8');

  // Also regenerate src/data/institutesIndex.json
  const instMap = new Map();
  for (const entry of entries) {
    const shortName = shortInstituteName(entry.institute);
    const slug = toSlug(shortName);
    if (!instMap.has(slug)) {
      instMap.set(slug, {
        slug,
        shortName,
        fullName: entry.institute,
        institutionType: entry.institutionType,
        exam: entry.exam,
        branches: new Set(),
        topClosingRank: null,
      });
    }
    const inst = instMap.get(slug);
    inst.branches.add(entry.branch);
    if (
      entry.gender === 'Gender-Neutral' &&
      !entry.quota.includes('PwD') &&
      (entry.quota === 'OPEN' || entry.quota === 'OSOPEN' || entry.quota === 'AIOPEN' || entry.quota === 'HSOPEN')
    ) {
      if (inst.topClosingRank === null || entry.closingRank < inst.topClosingRank) {
        inst.topClosingRank = entry.closingRank;
      }
    }
  }

  const instIndex = Array.from(instMap.values()).map((i) => ({
    slug: i.slug,
    shortName: i.shortName,
    fullName: i.fullName,
    institutionType: i.institutionType,
    exam: i.exam,
    totalBranches: i.branches.size,
    topClosingRank: i.topClosingRank,
  }));
  instIndex.sort((a, b) => (typeOrder[a.institutionType] ?? 4) - (typeOrder[b.institutionType] ?? 4) || a.shortName.localeCompare(b.shortName));
  fs.writeFileSync(OUT_INDEX, JSON.stringify(instIndex, null, 2), 'utf8');

  const typeCounts = { IIT: 0, NIT: 0, IIIT: 0, GFTI: 0 };
  for (const i of instIndex) typeCounts[i.institutionType] = (typeCounts[i.institutionType] || 0) + 1;

  console.log(`✅ Imported ${entries.length} cutoff rows (skipped ${skipped})`);
  console.log(`✅ Year: ${outDoc._meta.year}, Round: ${outDoc._meta.round}, Last Updated: ${lastUpdated}`);
  console.log(`✅ Institutes: ${instIndex.length}`, typeCounts);
  console.log(`✅ Wrote:\n   - ${OUT_SRC}\n   - ${OUT_BACKEND}\n   - ${OUT_INDEX}`);
}

run();
