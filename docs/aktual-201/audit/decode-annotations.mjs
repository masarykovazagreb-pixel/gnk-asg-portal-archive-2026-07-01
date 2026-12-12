#!/usr/bin/env node
// Rebuilds files emitted by emit-annotations.mjs from check-run annotations JSON.
// Usage: gh api <check-run>/annotations --paginate > annotations.json && node decode-annotations.mjs annotations.json <outDir>
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
const [input, outDir] = process.argv.slice(2)
const text = fs.readFileSync(input, 'utf8').trim()
let rows = []
try { const v = JSON.parse(text); rows = Array.isArray(v) ? v : [v] } catch {
  // gh api --paginate writes one JSON array per page: [..][..]
  for (const m of text.matchAll(/\[[\s\S]*?\](?=\s*\[|$)/g)) { try { rows.push(...JSON.parse(m[0])) } catch { /* skip broken page */ } }
  if (!rows.length) for (const m of text.matchAll(/\{[^{}]*\}/g)) { try { rows.push(JSON.parse(m[0])) } catch { /* skip */ } }
}
const groups = new Map()
for (const r of rows) {
  const m = /^([^|]+)\|(\d+)\/(\d+)\|([A-Za-z0-9+/=]+)$/.exec(r.message || '')
  if (!m) continue
  const [, file, part, total, data] = m
  if (!groups.has(file)) groups.set(file, { total: Number(total), parts: new Map() })
  groups.get(file).parts.set(Number(part), data)
}
fs.mkdirSync(outDir, { recursive: true })
for (const [file, g] of groups) {
  if (g.parts.size !== g.total) { console.error('INCOMPLETE', file, g.parts.size + '/' + g.total); continue }
  const b64 = [...Array(g.total)].map((_, i) => g.parts.get(i + 1)).join('')
  const data = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const dest = path.join(outDir, path.basename(file))
  fs.writeFileSync(dest, data)
  console.log('OK', dest, data.length)
}
