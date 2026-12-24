// Advance-announcement only. Never open or count entries here.
const guideUrl = '/aktual/priopcenja/gnk-asg-limited-edition-2027-gift-box-entry-guide-and-four-serving-ideas-f16306c4e81e/'
const fallbackUrl = '/aktual/priopcenja/gnk-asg-limited-edition-2027-one-global-allocation-of-1-000-complimentar-74e79f838c3d/'
const starts=Date.parse('2026-12-24T00:00:00Z')
const expires=Date.parse('2027-01-15T00:00:00Z')
export function editionPromo(_preferHr,rows,now=Date.now()){
 if(now<starts||now>=expires)return ''
 const row=[guideUrl,fallbackUrl].map(url=>rows.find(r=>r.url===url&&r.lang==='en'&&r.type==='Priopćenje')).find(Boolean)
 if(!row)return ''
 const hero=row.url===guideUrl&&row.images?.[0]?.path==='/aktual/slike/f16306c4e81e2e0e1aad516a7f8834e006114a9462f57448c0e170d7b1829dcb-0.webp'
 ? '<a href="'+guideUrl+'"><img loading="lazy" decoding="async" src="'+row.images[0].path+'" alt="Limited Edition gift box concept" width="160" height="160" style="display:block;width:160px;max-width:100%;height:auto;border-radius:12px;margin:12px auto"></a>' : ''
 return '<aside class="am-edition-promo" lang="en" aria-label="Promotional advance announcement" style="max-width:70rem;margin:12px auto;padding:16px;box-sizing:border-box;background:linear-gradient(125deg,#112f2b,#164e3b);color:#fff;border:2px solid #d5af59;border-radius:14px;font:16px/1.5 system-ui"><small style="color:#e8c98c">GNK ASG · AKTUAL MEDIA · ADVANCE ANNOUNCEMENT</small><br><strong style="font-size:clamp(20px,4vw,27px)">LIMITED EDITION 2027 · 1,000 COMPLIMENTARY GIFT PACKS</strong><br><span>One worldwide allocation, eight beverages and a planned surprise gift. Registration is not open yet.</span><br>'+hero+'<a style="display:inline-block;margin-top:8px;padding:9px 14px;border-radius:8px;background:#ad283e;color:#fff;text-decoration:underline;font-weight:700" href="'+row.url+'">Read the gift &amp; entry guide →</a> <a style="display:inline-block;margin-top:8px;padding:9px 14px;border-radius:8px;background:#ffe5a2;color:#12382d;font-weight:700;text-decoration:underline" href="/aktual/limited-edition-quiz/">Try the holiday quiz →</a> <a style="display:inline-block;margin-top:8px;padding:9px 14px;border-radius:8px;background:#572982;color:white;font-weight:700;text-decoration:underline" href="https://gnk-asg.hr/radio/player/?lang=en&amp;station=synthwave-energy">♫ Listen to Aktual Radio</a> <a style="display:inline-block;margin-top:8px;padding:9px 14px;border-radius:8px;background:#1d5792;color:white;font-weight:700;text-decoration:underline" href="/aktual/priopcenja/aktual-media-announces-three-adria-aktual-tv-channels-for-2027-539fcc3040ef/">Explore Adria Aktual TV · planned 2027</a></aside>'
}

// No advertisement on the campaign itself; use the existing visible press list.
export function articlePromo(a,rows,now=Date.now()){
 if(a.url===guideUrl||a.url===fallbackUrl||a.url.includes('limited-edition-2027'))return '';
 return editionPromo(false,rows,now);
}

