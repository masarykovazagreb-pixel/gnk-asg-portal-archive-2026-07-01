import {clean} from './worker.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const seed=JSON.parse(fs.readFileSync('discovery/seed.json'))
for(const u of [...seed.extra,...seed.maps])assert(/^https:\/\/gnk-asg\.hr\/[a-zA-Z0-9._/-]*$/.test(u),u)
const idx=clean('sitemap-index.xml','<loc>https://gnk-asg.hr/image-sitemap.xml</loc>',seed)
assert(!idx.includes('<loc>https://gnk-asg.hr/image-sitemap.xml'))
assert(idx.includes('/aktual/image-sitemap.xml')&&idx.includes('/aktual/sitemap.xml'))
assert(!clean('sitemap.xml','<loc>https://gnk-asg.hr/a.css</loc>',seed).includes('.css'))
assert(clean('robots.txt','User-agent: *\nAllow: /',seed).includes('/aktual/sitemap.xml'))
