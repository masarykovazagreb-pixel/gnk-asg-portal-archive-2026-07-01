# P0 Direct Publish and SEO recovery

Owner authorization: automatic publication of commissioned original, source-grounded articles; no per-article portal build, PR or global CI. No Vercel, no deletion of existing content.

## Publishing
- Authenticated service endpoint and admin-only editor/menu. Never expose tokens in browser or public HTML. Server-side authorization, sanitization, source links, image rights, idempotency key and atomic durable write. Return public URL only after successful commit. AI authorship attribution must be accurate; do not falsely attribute text to a person.
- Inputs: topic, count, edition, language, title, body, sources, image/alt/credit, author, tags, meta. Generate canonical, OpenGraph, NewsArticle, RSS and sitemap entries automatically. Publish without global CI. Isolate article cache invalidation; preserve existing URLs and content. Revision history and rollback per article.
- Agent queue with quotas, deduplication, source evidence, retries, audit log and truthful published counts. No unsupported claims. Admin manual editor optional.

## SEO recovery
Inventory historical and current routes; measure HTTP status, redirect chain, final URL, canonical, robots meta and X-Robots-Tag, rendered content, sitemap membership, hreflang, internal links. Inspect both main and operator host. Do not blanket redirect operational endpoints. Restore missing content from verified archive, use 301 only for equivalent moved content. Fix /aktual/ redirect in Cloudflare with scoped rule change and isolated route activation. Preserve /gnk-aktual/, /radio/, person and company routes unless verified equivalent migration.
Generate sitemap index with canonical public 200 URLs only, truthful lastmod, image sitemap and news sitemap (eligible recent articles only). Exclude admin, API and duplicate URLs. Validate XML and robots. Submit through authorized Search Console; report coverage, selected canonical and crawl errors; never claim indexing from submission alone. Review current corporate roles against verified records.

## Acceptance
Public article HTTP 200, correct canonical, rendered article, sitemap and RSS entry; no global deploy triggered by publish. Test auth denial, idempotency, failure recovery. Record exact deployment and actual public results. Global SEO audit is separate from editorial publish path. Existing production remains untouched until scoped deployment is ready. D1/R2 or equivalent durable origin required; confirm bindings and permissions. Existing Z.ai API is temporary only. No fabricated results.
