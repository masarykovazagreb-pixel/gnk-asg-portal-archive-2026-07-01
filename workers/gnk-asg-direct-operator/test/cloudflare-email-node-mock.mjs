// Node-only test shim for Cloudflare's virtual modules. Never sends email.
//
// Worker moduli koriste `cloudflare:email`, koji obični Node ne može
// razriješiti, pa se bez ovog hooka testovi koji uvoze Worker izvore ruše s
// `ERR_UNSUPPORTED_ESM_URL_SCHEME` (to je bio uzrok trajnog pada
// `check-mail-sync-center` workflowa).
//
// Hook se mora registrirati PRIJE razrješavanja Worker modula. Dva načina:
//   1. `node --import ./workers/gnk-asg-direct-operator/test/cloudflare-email-node-mock.mjs --test <datoteke>`
//   2. kao prvi import u testu koji Worker izvore uvozi DINAMIČKI (`await import(...)`).
//      Statički `import` nije dovoljan: ESM prvo razriješi cijeli graf, a tek
//      onda izvršava module, pa bi hook bio prekasno registriran.
//
// `EmailMessage` namjerno baca iznimku: testovi ne smiju slati poštu.
import { registerHooks } from 'node:module';

if (typeof registerHooks !== 'function') {
  throw new Error('cloudflare-email-node-mock requires Node >= 22.15 (module.registerHooks). Upgrade Node or run the Worker tests through wrangler.');
}

const VIRTUAL = new Map([['cloudflare:email', 'test:cloudflare-email']]);
const STUB = 'export class EmailMessage { constructor() { throw new Error("Email transport forbidden in Node tests"); } }';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const url = VIRTUAL.get(specifier);
    if (url) return { url, shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (VIRTUAL.get('cloudflare:email') === url) return { format: 'module', source: STUB, shortCircuit: true };
    return nextLoad(url, context);
  },
});
