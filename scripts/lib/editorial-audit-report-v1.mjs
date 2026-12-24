// Keep diagnostics complete without changing any publication validation decision.
const categories = [
  ['publication-date', /publishedAt|modifiedAt|datePublished|dateModified|publication date|publication time|article:published_time|article:modified_time/i],
  ['image', /\bimage\b|\bWebP\b|\bcover\b|\billustration\b/i],
  ['sitemap', /sitemap/i],
  ['canonical', /canonical/i],
  ['structured-data', /JSON-LD|schema|ItemList|CollectionPage|BreadcrumbList/i],
  ['navigation', /breadcrumb|cross-links|navigation|related|anchor|link missing/i],
  ['metadata', /\bmeta(?:data)?\b|\bdescription\b|\brobots\b|\btitle\b|\bH1\b/i],
  ['attribution', /author|publisher|attribut|rights|credit/i],
  ['availability', /no static HTML file|static (?:collection page|archive index) is missing|home is missing|static issue page is missing/i],
  ['listing', /listing|\bcard\b|curated|weekly|archive/i],
];
export function auditFailureCategory(message) {
  // Ignore route/path text when classifying the actual error.
  const body = String(message).replace(/^(?:\/[^:\s]+|apps\/portal\/[^:\s]+):\s*/, '');
  return categories.find(([, pattern]) => pattern.test(body))?.[0] || 'other';
}
export function summarizeAuditFailures(failures) {
  const groups = new Map(), paths = new Set();
  for (const message of failures) {
    const category = auditFailureCategory(message);
    const route = String(message).match(/^(\/[^:\s]+|apps\/portal\/[^:\s]+):\s/)?.[1];
    if (!groups.has(category)) groups.set(category, { category, count: 0, paths: new Set() });
    const group = groups.get(category);
    group.count++;
    if (route) { group.paths.add(route); paths.add(route); }
  }
  return {
    total: failures.length,
    affectedPaths: paths.size,
    groups: [...groups.values()].map(({category, count, paths}) => ({ category, count, affectedPaths: paths.size }))
      .sort((a,b) => b.count-a.count || a.category.localeCompare(b.category)),
  };
}
export function fullAuditReport(summary, failures, warnings) {
  return {...summary, failures: [...failures], warnings: [...warnings], omittedFailures: 0, omittedWarnings: 0};
}
