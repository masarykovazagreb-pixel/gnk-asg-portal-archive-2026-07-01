#!/usr/bin/env node
// Emits report files as gzip+base64 workflow annotations so they can be read through the
// GitHub API (api.github.com) when artifact/log downloads are not reachable.
// Usage: node emit-annotations.mjs <prefix> <file...>   (max 10 annotations per call)
import fs from 'node:fs'
import zlib from 'node:zlib'
const [prefix, ...files] = process.argv.slice(2)
const CHUNK = 48000
let idx = 0
for (const f of files) {
  const b64 = zlib.gzipSync(fs.readFileSync(f), { level: 9 }).toString('base64')
  const parts = Math.ceil(b64.length / CHUNK)
  for (let i = 0; i < parts; i++) {
    idx++
    if (idx > 10) throw new Error('More than 10 annotations for step; split the files across steps')
    console.log(`::notice title=${prefix}-${String(idx).padStart(2, '0')}::${f}|${i + 1}/${parts}|${b64.slice(i * CHUNK, (i + 1) * CHUNK)}`)
  }
}
