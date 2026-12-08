# Aktual Media: isolated hourly RSS photo canary

Independent candidate for moving the Canadian pilot off manual asset deployment. **No production route, database, secret, workflow or deployment is changed by this directory.** The current public site and original articles are unchanged.

- The scheduled handler fetches only the two fixed official Statistics Canada Atom feeds, with a timeout, response ceiling, and no redirect. Current source and photo rights are listed with each output. New unknown stories remain candidates until matched to a real, approved photograph; this canary deliberately does not pretend to scale to all 201 editions.
- A complete EN/FR snapshot commits in a single D1 statement. A fetch/parsing failure or absence of eligible rows retains the previous successful snapshot; concurrent/out-of-order updates cannot replace a newer snapshot. Matching content does not advance the separate content-changed timestamp.
- The canary exposes only read-only JSON on two exact endpoints. JSON results are not crawlable articles. Own publication and storage stay outside the rotation.
- The script in this directory reads real upstream XML for the integration test. The D1 binding is local-only, and the test verifies the scheduled-handler entry point, duplicate checks, stale snapshot preservation, allowed photos and persistence on restart.

## Verify

`npm ci`, then `node test.mjs` with Node 24, curl, and `MINIFLARE_PACKAGE` pointing to an installed Miniflare v4 package.json (the default is the sibling rotation test workspace if available). Wrangler can bundle the candidate in dry-run mode with the local configuration. Never use the fixture D1 ID or run the local config as a production deployment.

## Before production

1. Provision an isolated, user-authorized staging Worker and a dedicated D1 binding. Apply the schema to that staging D1 only. Run at least one real scheduled clock tick there and check the response from a separate session. A green local test or an existing Dot wake is not production evidence.
2. Keep the existing public publisher as the fallback. Inspect actual scheduled results (timestamp, source availability, counts and photo IDs) before mounting a read-only route, and verify headers and same-origin use. Keep the existing national page and human-readable article links; do not make a new page per external item.
3. Put production promotion through the existing release gate and verify one naturally scheduled publication of **new eligible content** end-to-end before expanding. No parallel publisher for the same route.
4. Escalate only if the scoped service cannot be staged without expanded permissions. Do not copy secrets into this repository.
