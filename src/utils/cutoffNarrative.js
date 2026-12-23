/**
 * Shared data-driven narrative builder for college branch cutoff pages.
 * Used by both React (CollegeCutoffPage.jsx) and static prerendering (scripts/prerender.js)
 * so SSR HTML and hydrated client UI provide identical, rich rank analysis (>=400 words).
 */

function normalizeBucket(quota = '') {
  const q = String(quota).toUpperCase();
  if (q.includes('PWD')) return null;
  if (q.includes('EWS')) return 'EWS';
  if (q.includes('OBC')) return 'OBC-NCL';
  if (q.endsWith('SC') || q === 'SC') return 'SC';
  if (q.endsWith('ST') || q === 'ST') return 'ST';
  if (q.includes('OPEN')) return 'OPEN';
  return null;
}

function findCategoryRow(entries, bucket, gender = 'Gender-Neutral') {
  const matches = entries.filter(
    (e) => e.gender === gender && normalizeBucket(e.quota) === bucket
  );
  if (!matches.length) return null;
  return (
    matches.find(
      (m) =>
        m.quota === bucket ||
        m.quota.startsWith('OS') ||
        m.quota.startsWith('AI') ||
        m.quota.startsWith('OPEN')
    ) || matches[0]
  );
}

function formatRank(n) {
  return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-IN') : 'N/A';
}

function buildSelectivityContext(closingRank, examName, institutionType) {
  if (!closingRank || !Number.isFinite(closingRank)) {
    return `Competitive performance in JEE ${examName} is required to secure a seat through JoSAA counselling.`;
  }
  if (examName === 'Advanced') {
    if (closingRank <= 500) {
      return `With an OPEN closing rank of ${formatRank(closingRank)}, this programme sits inside the ultra-selective top 500 tier of JEE Advanced qualifiers nationwide.`;
    }
    if (closingRank <= 2500) {
      return `Closing at rank ${formatRank(closingRank)}, admission requires a top 2,500 All India Rank in JEE Advanced, typically placing the branch among the highest-demand choices during Round 1 and Round 2 lock-ins.`;
    }
    if (closingRank <= 7500) {
      return `With a closing rank of ${formatRank(closingRank)}, this programme draws strong JEE Advanced rankers who prioritize brand reputation, core placements, or dual-discipline flexibility at an established IIT.`;
    }
    return `Closing at rank ${formatRank(closingRank)}, this option remains accessible through later JoSAA rounds for JEE Advanced qualifiers balancing preferred campus ecosystem with specialized curriculum.`;
  }
  if (closingRank <= 5000) {
    return `Closing at ${formatRank(closingRank)} in JEE Main, this programme falls in the highest-demand 99.6+ percentile bracket among ${institutionType}s.`;
  }
  if (closingRank <= 20000) {
    return `With a closing rank of ${formatRank(closingRank)}, candidates generally need a strong JEE Main percentile (around 98.5+ percentile depending on session difficulty) to remain competitive by Round 5.`;
  }
  if (closingRank <= 45000) {
    return `Closing around rank ${formatRank(closingRank)}, this programme offers a realistic target for JEE Main candidates aiming for an ${institutionType} seat through Float or Slide upgrades across JoSAA rounds.`;
  }
  return `With an OPEN closing rank of ${formatRank(closingRank)}, candidates participating through late JoSAA rounds and subsequent CSAB special rounds frequently see movement here as higher-rank holders lock IIT or preferred choices.`;
}

/**
 * Build structured, unique paragraphs for a cutoff page based on its real JoSAA rows.
 * @returns {Array<{ heading: string, body: string }>}
 */
function buildCutoffNarrative({
  instituteName,
  shortName,
  branchName,
  institutionType,
  examName,
  year,
  round,
  openQuotaLabel,
  openOpeningRank,
  openClosingRank,
  entries = [],
  siblingBranches = [],
  similarInstitutes = [],
}) {
  const sections = [];

  const spread =
    Number.isFinite(openOpeningRank) && Number.isFinite(openClosingRank)
      ? Math.max(0, openClosingRank - openOpeningRank)
      : null;

  const hsOpen = entries.find((e) => e.quota === 'HSOPEN' && e.gender === 'Gender-Neutral');
  const osOpen = entries.find((e) => e.quota === 'OSOPEN' && e.gender === 'Gender-Neutral');
  const femaleOpen = findCategoryRow(entries, 'OPEN', 'Female-only');
  const ewsRow = findCategoryRow(entries, 'EWS', 'Gender-Neutral');
  const obcRow = findCategoryRow(entries, 'OBC-NCL', 'Gender-Neutral');
  const scRow = findCategoryRow(entries, 'SC', 'Gender-Neutral');
  const stRow = findCategoryRow(entries, 'ST', 'Gender-Neutral');
  const pwdCount = entries.filter((e) => String(e.quota).toUpperCase().includes('PWD')).length;
  const hasPrep = entries.some((e) => e.preparatory);

  // 1. Rank Trend & Spread Summary
  const spreadText =
    spread !== null
      ? `The ${openQuotaLabel || 'OPEN'} (Gender-Neutral) window spans ${formatRank(spread)} ranks from opening rank ${formatRank(openOpeningRank)} to closing rank ${formatRank(openClosingRank)}. `
      : '';
  const selectivityText = buildSelectivityContext(openClosingRank, examName, institutionType);
  const safeTarget =
    Number.isFinite(openClosingRank) && openClosingRank > 20
      ? `For safer counselling planning, aspirants targeting ${shortName} ${branchName} typically aim roughly 5% to 10% better than the Round ${round || 5} closing rank of ${formatRank(openClosingRank)} to absorb year-on-year paper difficulty shifts and seat matrix updates.`
      : `Because seats in top rank bands experience tight preference locking, minor rank fluctuations across JoSAA rounds rarely widen the closing rank significantly.`;

  sections.push({
    heading: `Rank Trend & Selectivity Summary (${year})`,
    body: `In JoSAA ${year} (up to Round ${round || 5}), ${instituteName} (${shortName}) ${branchName} recorded ${entries.length} category-gender cutoff combinations via JEE ${examName}. ${spreadText}${selectivityText} ${safeTarget}`,
  });

  // 2. Category-wise & Quota Pool Breakdown Notes
  const catParts = [];
  if (ewsRow) {
    catParts.push(
      `EWS (Gender-Neutral) opened at ${formatRank(ewsRow.openingRank)} and closed at category rank ${formatRank(ewsRow.closingRank)}`
    );
  }
  if (obcRow) {
    catParts.push(
      `OBC-NCL (Gender-Neutral) ranged from ${formatRank(obcRow.openingRank)} to ${formatRank(obcRow.closingRank)}`
    );
  }
  if (scRow) {
    catParts.push(
      `SC closed at category rank ${formatRank(scRow.closingRank)}`
    );
  }
  if (stRow) {
    catParts.push(
      `ST closed at category rank ${formatRank(stRow.closingRank)}`
    );
  }

  const catSummary = catParts.length
    ? `Across reserved seat pools for ${shortName} ${branchName}: ${catParts.join('; ')}. `
    : `All available seat categories for this branch are itemized in the table above. `;

  const poolNotes = [];
  if (hsOpen && osOpen) {
    const hsWider = hsOpen.closingRank >= osOpen.closingRank;
    const diff = Math.abs(hsOpen.closingRank - osOpen.closingRank);
    poolNotes.push(
      `Because ${shortName} follows the 50% Home State (HS) and 50% Other State (OS) NIT/GFTI reservation split, HS OPEN closed at ${formatRank(hsOpen.closingRank)} versus OS OPEN at ${formatRank(osOpen.closingRank)}—a ${formatRank(diff)}-rank difference (${hsWider ? 'wider admission window for Home State applicants' : 'strong in-state competition pushing HS closer than OS'}).`
    );
  } else if (institutionType === 'IIIT') {
    poolNotes.push(
      `As an IIIT, 100% of seats at ${shortName} are allotted through the All India (AI) pool without a Home State quota split.`
    );
  } else if (institutionType === 'IIT') {
    poolNotes.push(
      `All IIT seats at ${shortName} are filled purely on an All India basis without Home State reservation.`
    );
  }

  if (femaleOpen) {
    poolNotes.push(
      `Under the Female-only (Supernumerary) quota introduced to improve gender balance without reducing Gender-Neutral seats, OPEN Female seats closed at rank ${formatRank(femaleOpen.closingRank)}.`
    );
  }

  if (pwdCount > 0) {
    poolNotes.push(
      `PwD horizontal sub-quotas are represented across ${pwdCount} row${pwdCount > 1 ? 's' : ''} in the data.`
    );
  }

  const rankTypeNote = `Important reading note: OPEN (All India) closing ranks reflect Common Rank List (CRL) positions, whereas EWS, OBC-NCL, SC, ST, and PwD rows represent category-specific ranks rather than CRL.${hasPrep ? ' Entries suffixed with "P" denote IIT Preparatory Course ranks.' : ''}`;

  sections.push({
    heading: `Category-Wise & Reservation Pool Notes`,
    body: `${catSummary}${poolNotes.join(' ')} ${rankTypeNote}`.trim(),
  });

  // 3. Branch & Peer Institute Context
  const branchCompParts = [];
  if (siblingBranches.length > 0) {
    const topSibs = siblingBranches
      .filter((b) => Number.isFinite(b.openClosingRank))
      .slice(0, 3)
      .map((b) => `${b.branchName} (${formatRank(b.openClosingRank)})`);
    if (topSibs.length) {
      branchCompParts.push(
        `Within ${shortName}, related branches with published ${year} OPEN closing ranks include ${topSibs.join(', ')}. Comparing adjacent branches on the same campus helps students decide whether to prioritize branch preference or campus flexibility during choice filling.`
      );
    }
  }
  if (similarInstitutes.length > 0) {
    const peerList = similarInstitutes
      .filter((s) => Number.isFinite(s.openClosingRank))
      .slice(0, 3)
      .map((s) => `${s.shortName} (${formatRank(s.openClosingRank)})`);
    if (peerList.length) {
      branchCompParts.push(
        `For students evaluating ${branchName} across peer ${institutionType} campuses, comparable closing ranks were recorded at ${peerList.join(', ')}.`
      );
    }
  }

  const csabNote =
    institutionType === 'IIT'
      ? `IIT seats do not participate in CSAB special rounds, so candidates should finalize realistic Freeze, Float, or Slide preferences before the final JoSAA round.`
      : `If seats remain vacant after JoSAA Round ${round || 5} at ${shortName}, eligible JEE Main candidates can apply for them through CSAB Special Rounds using their CRL rank.`;

  sections.push({
    heading: `Comparing Similar Branches & Peer ${institutionType}s`,
    body: `${branchCompParts.join(' ')} ${csabNote}`.trim(),
  });

  return sections;
}

module.exports = { buildCutoffNarrative };
