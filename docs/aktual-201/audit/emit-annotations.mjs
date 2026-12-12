#!/usr/bin/env node
// Emits report files as gzip+base64 workflow annotations so they can be read through the
// GitHub API (api.github.com) when artifact and log downloads are not reachable.
// The annotations API truncates a message at 4096 characters, so chunks stay below 3900.
// Usage: node emit-annotations.mjs <prefix> <page> <pages> <file...>
//   page 1..pages, ten annotations per page (the runner keeps at most ten per step).
//   Every chunk is tagged "<file>|<part>/<parts>|<base64>".
//   The last page exits with code 3 when the files need more pages than were requested.
import fs from 'node:fs'
import zlib from 'node:zlib'

const [prefix, pageArg, pagesArg, ...files] = process.argv.slice(2)
const PAGE = 10
const CHUNK = 3900
const page = Number(pageArg)
const pages = Number(pagesArg)
if (!prefix || !Number.isInteger(page) || page < 1 || !Number.isInteger(pages) || page > pages || !files.length) {
  console.error('Usage: node emit-annotations.mjs <prefix> <page> <pages> <file...>')
  process.exit(2)
}
const chunks = []
for (const f of files) {
  if (!fs.existsSync(f)) { console.error('MISSING ' + f); continue }
  const b64 = zlib.gzipSync(fs.readFileSync(f), { level: 9 }).toString('base64')
  const parts = Math.max(1, Math.ceil(b64.length / CHUNK))
  for (let i = 0; i < parts; i++) chunks.push(`${f}|${i + 1}/${parts}|${b64.slice(i * CHUNK, (i + 1) * CHUNK)}`)
}
const from = (page - 1) * PAGE
const slice = chunks.slice(from, from + PAGE)
slice.forEach((payload, i) => console.log(`::notice title=${prefix}-${String(from + i + 1).padStart(3, '0')}::${payload}`))
console.error(`page ${page}/${pages}: emitted ${slice.length} of ${chunks.length} chunks (${chunks.length ? Math.ceil(chunks.length / PAGE) : 0} pages needed)`)
process.exit(page === pages && chunks.length > pages * PAGE ? 3 : 0)
