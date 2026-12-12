import fs from 'node:fs';

const ownedRoutes = JSON.parse(fs.readFileSync(
  new URL('../../tests/fixtures/cross-worker-public-links-v1.json', import.meta.url), 'utf8',
));

// Only a real anchor's exact, bare href can rely on another Worker.
// Keep src, data-href, link tags, query/hash variants and other sources covered.
export function stripOwnedCrossWorkerAnchorHrefs(html, sourceRoute) {
  return html.replace(/<a(?=[\s>])[^>]*>/gi, (tag) => tag.replace(
    /(\s)href\s*=\s*(["'])([^"']*)\2/gi,
    (attribute, _space, _quote, href) => Object.hasOwn(ownedRoutes, href) &&
      ownedRoutes[href].includes(sourceRoute) ? ' ' : attribute,
  ));
}
