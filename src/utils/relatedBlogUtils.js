import blogGuidesIndex from '../data/blogGuidesIndex.json';

function hashKey(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Returns 4–5 relevant blog post guides for a given college/branch page,
 * matched by institution type per CollegeMap SEO Fix Plan (Fix 7):
 *   - NIT / IIIT / GFTI → CSAB + JEE Main 2027 prep
 *   - IIT               → JEE Advanced / JoSAA + JEE Main 2027 prep
 * Uses a deterministic hash on `seedKey` so links stay stable across renders/SSR
 * while distributing link equity across the entire blog catalog.
 */
export function getRelatedBlogGuides(institutionType = 'IIT', seedKey = '', count = 4) {
  if (!Array.isArray(blogGuidesIndex) || blogGuidesIndex.length === 0) return [];

  const isIIT = String(institutionType).toUpperCase() === 'IIT';
  const primaryPool = blogGuidesIndex.filter((p) =>
    isIIT
      ? p.tags?.includes('jee-advanced') || p.tags?.includes('josaa')
      : p.tags?.includes('csab')
  );
  const prepPool = blogGuidesIndex.filter((p) => p.tags?.includes('jee-main'));

  const seed = hashKey(`${institutionType}:${seedKey}`);
  const picked = [];
  const seenSlugs = new Set();

  const pickFrom = (pool, offset, maxPick) => {
    if (!pool.length) return;
    let added = 0;
    for (let i = 0; i < pool.length && added < maxPick; i++) {
      const candidate = pool[(seed + offset + i) % pool.length];
      if (candidate && !seenSlugs.has(candidate.slug)) {
        seenSlugs.add(candidate.slug);
        picked.push(candidate);
        added++;
      }
    }
  };

  // 2 institution-matched guides (CSAB for NIT/IIIT, JEE Advanced/JoSAA for IIT)
  pickFrom(primaryPool, 0, 2);
  // 1 JEE Main 2027 prep guide
  pickFrom(prepPool, 3, 1);
  // Fill remaining slot(s) from the full catalog deterministically so every post gets coverage
  pickFrom(blogGuidesIndex, 7, Math.max(0, count - picked.length));

  return picked.slice(0, count);
}
