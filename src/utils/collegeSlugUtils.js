/**
 * collegeSlugUtils.js
 * -------------------
 * Converts college/branch display names ↔ URL-safe slugs.
 * Builds the full programmatic SEO route catalog from josaaCutoffs.json.
 *
 * NOTE: josaaCutoffs.json (1.3 MB) is imported here and both InstituteHubPage
 * and CollegeCutoffPage are lazy-loaded in App.js so this chunk is never
 * part of the initial bundle.
 */

import cutoffData from '../data/josaaCutoffs.json';

export const LATEST_CUTOFF_YEAR = Number(cutoffData?._meta?.year) || 2026;
export const LATEST_CUTOFF_ROUND = Number(cutoffData?._meta?.round) || 5;
export const CUTOFF_LAST_UPDATED = cutoffData?._meta?.lastUpdated || 'December 4, 2026';

/**
 * Convert any string to a URL-safe slug.
 * e.g. "IIT Bombay" → "iit-bombay"
 *      "Computer Science & Engineering" → "computer-science-and-engineering"
 */
export function toSlug(str) {
  return str
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

/**
 * Short display name for SEO titles — strips "Indian Institute of Technology" etc.
 * e.g. "Indian Institute of Technology Bombay" → "IIT Bombay"
 */
export function shortInstituteName(fullName) {
  let s = String(fullName || '').trim();
  s = s.replace(/^Indian Institute of Technology\s+/i, 'IIT ');
  s = s.replace(/^National Institute of Technology,?\s+/i, 'NIT ');
  s = s.replace(/^Indian Institute of Information Technology\s*\(IIIT\)\s*,?\s*/i, 'IIIT ');
  s = s.replace(/^Indian Institute of Information Technology,?\s+/i, 'IIIT ');
  s = s.replace(/^Indian Institute of Science,\s*Bangalore$/i, 'IISc Bangalore');
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Normalize quota codes across IIT (OPEN), NIT (HSOPEN, OSOPEN, GOOPEN, LAOPEN),
 * and IIIT (AIOPEN, AIEWS, AIOBC-NCL) into standard category buckets.
 */
export function normalizeCategoryBucket(quota = '') {
  const q = quota.toUpperCase();
  if (q.includes('PWD')) return null; // keep main summary buckets non-PwD
  if (q.includes('EWS')) return 'EWS';
  if (q.includes('OBC')) return 'OBC-NCL';
  if (q.endsWith('SC') || q === 'SC') return 'SC';
  if (q.endsWith('ST') || q === 'ST') return 'ST';
  if (q.includes('OPEN')) return 'OPEN';
  return null;
}

/**
 * Format quotaPool metadata for display ("HOME_STATE" -> "Home State").
 */
export function formatQuotaPool(quotaPool, quota = '') {
  if (quotaPool === 'HOME_STATE' || quota.startsWith('HS')) return 'Home State';
  if (quotaPool === 'OTHER_STATE' || quota.startsWith('OS')) return 'Other State';
  if (quota.startsWith('GO')) return 'Goa Quota';
  if (quota.startsWith('JK')) return 'J&K Quota';
  if (quota.startsWith('LA')) return 'Ladakh Quota';
  if (quotaPool === 'ALL_INDIA' || quota.startsWith('AI')) return 'All India';
  return 'All India';
}

/**
 * Pick the most representative Gender-Neutral OPEN entry from a set of cutoff rows,
 * prioritizing OPEN / OSOPEN / AIOPEN over HSOPEN or PwD rows.
 */
export function findPreferredOpenEntry(entries = []) {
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

/**
 * Returns deduplicated list of { institute, branch, institutionType } objects
 * derived from josaaCutoffs.json entries.
 */
export function getAllCollegeBranchPairs() {
  const seen = new Set();
  const pairs = [];

  for (const entry of cutoffData.entries) {
    const key = `${entry.institute}|||${entry.branch}`;
    if (!seen.has(key)) {
      seen.add(key);
      pairs.push({
        institute: entry.institute,
        branch: entry.branch,
        institutionType: entry.institutionType,
      });
    }
  }

  pairs.sort((a, b) => {
    if (a.institutionType !== b.institutionType) {
      const order = { IIT: 0, NIT: 1, IIIT: 2 };
      return (order[a.institutionType] ?? 3) - (order[b.institutionType] ?? 3);
    }
    if (a.institute !== b.institute) return a.institute.localeCompare(b.institute);
    return a.branch.localeCompare(b.branch);
  });

  return pairs;
}

/**
 * Build a lookup map: instituteSlug → canonicalDisplayName
 * and branchSlug (per institute) → canonicalDisplayName
 */
export function buildSlugLookup() {
  const pairs = getAllCollegeBranchPairs();
  const lookup = {};

  for (const { institute, branch } of pairs) {
    const instSlug = toSlug(shortInstituteName(institute));
    const branchSlug = toSlug(branch);

    if (!lookup[instSlug]) {
      lookup[instSlug] = { displayName: institute, branches: {} };
    }
    lookup[instSlug].branches[branchSlug] = branch;
  }

  return lookup;
}

/**
 * Given URL params (instituteSlug, branchSlug), returns display names.
 */
export function resolveFromSlugs(instituteSlug, branchSlug) {
  const lookup = buildSlugLookup();
  const instEntry = lookup[instituteSlug];
  if (!instEntry) return null;

  const branchName = instEntry.branches[branchSlug];
  if (!branchName) return null;

  return {
    instituteName: instEntry.displayName,
    branchName,
  };
}

/**
 * Get all cutoff entries for a given institute + branch (display names).
 */
export function getCutoffEntries(instituteName, branchName) {
  return cutoffData.entries.filter(
    (e) => e.institute === instituteName && e.branch === branchName
  );
}

/**
 * Returns a list of all unique institutes with their metadata, branch closing ranks
 * across OPEN/EWS/OBC-NCL/SC/ST, and quota notes.
 */
export function getAllInstitutes() {
  const map = new Map();

  for (const entry of cutoffData.entries) {
    const shortName = shortInstituteName(entry.institute);
    const slug = toSlug(shortName);

    if (!map.has(slug)) {
      map.set(slug, {
        slug,
        fullName: entry.institute,
        shortName,
        institutionType: entry.institutionType,
        exam: entry.exam,
        branchesMap: new Map(),
      });
    }

    const inst = map.get(slug);
    if (!inst.branchesMap.has(entry.branch)) {
      inst.branchesMap.set(entry.branch, {
        branchName: entry.branch,
        branchSlug: toSlug(entry.branch),
        rows: [],
      });
    }
    inst.branchesMap.get(entry.branch).rows.push(entry);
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

  const list = Array.from(map.values()).map((inst) => {
    const branches = Array.from(inst.branchesMap.values()).map((b) => {
      const openEntry = findPreferredOpenEntry(b.rows);
      return {
        branchName: b.branchName,
        branchSlug: b.branchSlug,
        openOpeningRank: openEntry?.openingRank ?? null,
        openClosingRank: openEntry?.closingRank ?? null,
        ewsClosingRank: pickBestClosing(b.rows, 'EWS'),
        obcClosingRank: pickBestClosing(b.rows, 'OBC-NCL'),
        scClosingRank: pickBestClosing(b.rows, 'SC'),
        stClosingRank: pickBestClosing(b.rows, 'ST'),
      };
    });

    branches.sort((a, b) => {
      if (a.openClosingRank && b.openClosingRank) return a.openClosingRank - b.openClosingRank;
      if (a.openClosingRank) return -1;
      if (b.openClosingRank) return 1;
      return a.branchName.localeCompare(b.branchName);
    });

    const cseBranch = branches.find((b) =>
      b.branchName.toLowerCase().includes('computer science')
    );

    return {
      slug: inst.slug,
      fullName: inst.fullName,
      shortName: inst.shortName,
      institutionType: inst.institutionType,
      exam: inst.exam,
      branches,
      totalBranches: branches.length,
      topClosingRank: branches[0]?.openClosingRank ?? null,
      cseClosingRank: cseBranch?.openClosingRank ?? null,
      cseObcClosingRank: cseBranch?.obcClosingRank ?? null,
    };
  });

  list.sort((a, b) => {
    const order = { IIT: 0, NIT: 1, IIIT: 2, GFTI: 3 };
    const diff = (order[a.institutionType] ?? 4) - (order[b.institutionType] ?? 4);
    if (diff !== 0) return diff;
    return a.shortName.localeCompare(b.shortName);
  });

  return list;
}

/**
 * Resolve an institute slug (e.g. "iit-bombay") to its full details and branch cutoffs.
 */
export function resolveInstituteFromSlug(slug) {
  if (!slug) return null;
  const normalizedSlug = slug.toLowerCase().trim();
  const institutes = getAllInstitutes();
  return institutes.find((i) => i.slug === normalizedSlug) || null;
}

/**
 * Sibling branches at the same institute (Fix 4 internal linking).
 */
export function getSiblingBranches(instituteName, currentBranch, limit = 6) {
  const inst = getAllInstitutes().find((i) => i.fullName === instituteName);
  if (!inst) return [];
  return inst.branches
    .filter((b) => b.branchName !== currentBranch)
    .slice(0, limit);
}

/**
 * Same branch at similar institutes of the same type (Fix 4 internal linking).
 */
export function getSimilarInstituteBranches(
  instituteName,
  branchName,
  institutionType,
  limit = 5
) {
  const all = getAllInstitutes().filter(
    (i) => i.institutionType === institutionType && i.fullName !== instituteName
  );
  const matches = [];
  for (const inst of all) {
    const exact = inst.branches.find((b) => b.branchName === branchName);
    if (exact) {
      matches.push({
        shortName: inst.shortName,
        instSlug: inst.slug,
        branchName: exact.branchName,
        branchSlug: exact.branchSlug,
        openClosingRank: exact.openClosingRank,
      });
    }
  }
  matches.sort((a, b) => (a.openClosingRank ?? 999999) - (b.openClosingRank ?? 999999));
  return matches.slice(0, limit);
}
