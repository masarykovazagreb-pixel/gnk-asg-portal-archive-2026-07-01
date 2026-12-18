// Node loader: moduli 'cloudflare:*' preusmjeravaju se na lokalnu zamjenu.
const STUB = new URL('./cloudflare-email-stub.mjs', import.meta.url).href
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('cloudflare:')) return { url: STUB, shortCircuit: true, format: 'module' }
  return nextResolve(specifier, context)
}
