// Promotional link to an external preview. Keep it separate from news and feeds.
const URL = 'https://aktual-media-gnk-asg-nlcc.zai-ai.site/';
const START = '<!-- AKTUAL-WORLD-PREVIEW:START -->';
const END = '<!-- AKTUAL-WORLD-PREVIEW:END -->';

const EN = {
  "AKTUAL MEDIA · SPECIJALNA NAJAVA": "AKTUAL MEDIA · SPECIAL PREVIEW",
  "HRVATSKA NA SVJETSKOJ KARTI": "CROATIA ON THE WORLD MAP",
  "SVIJET JE<br><span>BLIŽE NEGO IKAD.": "THE WORLD IS<br><span>CLOSER THAN EVER.",
  "Uđite u eksperimentalni pregled izdanja Hrvatska i istražite izvore i teme na jednom mjestu.": "Explore the experimental Croatia edition and find sources and topics in one place.",
  "Vanjski probni prikaz može sadržavati demonstracijske vijesti. Dostupnost i ažurnost izvora nisu zajamčene.": "This external preview may contain sample stories. Sources may be unavailable or out of date.",
  "Otkrijte eksperimentalni pregled Hrvatske: izvori i teme na jednom mjestu. Vanjska probna stranica može sadržavati demonstracijske vijesti; njihova ažurnost nije zajamčena.": "Explore the experimental Croatia edition, with sources and topics in one place. The external preview may contain sample stories and may not be up to date.",
  "Otkrijte eksperimentalni pregled Hrvatske. Vanjska probna stranica može sadržavati demonstracijske vijesti; dostupnost i ažurnost izvora nisu zajamčene.": "Explore the experimental Croatia edition. This external preview may contain sample stories; sources may be unavailable or out of date.",
  "OTVORI PREGLED HRVATSKE": "OPEN CROATIA PREVIEW",
  "Otvori pregled Hrvatske": "Open Croatia preview",
  "(vanjska stranica, otvara se u novoj kartici)": "(external site, opens in a new tab)",
  "Vanjska probna stranica može sadržavati demonstracijske vijesti; dostupnost i ažurnost izvora nisu zajamčene. Promotivni opisi nisu pojedinačne vijesti.": "This external preview may contain sample stories; source availability and timeliness are not guaranteed. Promotional descriptions are not news reports.",
  "<span>PROBNI PRIKAZ</span><b>Hrvatska</b><i>Otkrijte izvore i teme ↗</i>": "<span>PREVIEW</span><b>Croatia</b><i>Explore sources and topics ↗</i>"
};
const localized = (s, lang) => lang === 'en' ? Object.entries(EN).reduce((out, [hr, en]) => out.replaceAll(hr, en), s) : s;

export function worldPreviewBanner(lang = 'hr') {
  return localized(`${START}
<link rel="stylesheet" href="/assets/aktual-world-preview-v1.css">
<aside class="am-world-preview" aria-labelledby="am-world-preview-title">
  <div class="am-world-preview__copy">
    <p class="am-world-preview__eyebrow">AKTUAL MEDIA · SPECIJALNA NAJAVA</p>
    <p class="am-world-preview__flash">HRVATSKA NA SVJETSKOJ KARTI</p>
    <strong class="am-world-preview__title" id="am-world-preview-title">SVIJET JE<br><span>BLIŽE NEGO IKAD.</span></strong>
    <p class="am-world-preview__lead">Uđite u eksperimentalni pregled izdanja Hrvatska i istražite izvore i teme na jednom mjestu.</p>
    <p class="am-world-preview__note">Vanjski probni prikaz može sadržavati demonstracijske vijesti. Dostupnost i ažurnost izvora nisu zajamčene.</p>
    <a class="am-world-preview__cta" href="${URL}" target="_blank" rel="external noopener noreferrer">OTVORI PREGLED HRVATSKE <span aria-hidden="true">↗</span><span class="am-world-preview__sr"> (vanjska stranica, otvara se u novoj kartici)</span></a>
  </div>
  <div class="am-world-preview__art" aria-hidden="true"><span>HR</span><strong>WORLD<br>PREVIEW</strong><i>AKTUAL MEDIA</i></div>
</aside>
${END}`, lang);
}

export function applyWorldPreview(page, lang = 'hr') {
  const promoStart = '<!-- AKTUAL-PROMO:START -->';
  const promoEnd = '<!-- AKTUAL-PROMO:END -->';
  const start = page.indexOf(promoStart), end = page.indexOf(promoEnd, start);
  if (start < 0 || end < 0) throw new Error('AKTUAL promotional region missing; refusing to overwrite page');
  let block = page.slice(start, end + promoEnd.length);
  const changes = [
    [/<h2 id="amPromoTitle">[^<]*<\/h2>/, '<h2 id="amPromoTitle">HRVATSKA NA SVJETSKOJ KARTI!</h2>'],
    [/<p class="am-promo-lead" id="amPromoLead">[^<]*<\/p>/, '<p class="am-promo-lead" id="amPromoLead">Otkrijte eksperimentalni pregled Hrvatske: izvori i teme na jednom mjestu. Vanjska probna stranica može sadržavati demonstracijske vijesti; njihova ažurnost nije zajamčena.</p>'],
    [/<ul class="am-promo-grid">[\s\S]*?<\/ul>/, `<ul class="am-promo-grid"><li><a href="${URL}" target="_blank" rel="external noopener noreferrer"><span>PROBNI PRIKAZ</span><b>Hrvatska</b><i>Otkrijte izvore i teme ↗</i></a></li></ul>`],
    [/<a class="am-promo-cta" href="[^"]*"(?:[^>]*)>[^<]*<\/a>/, `<a class="am-promo-cta" href="${URL}" target="_blank" rel="external noopener noreferrer">Otvori pregled Hrvatske ↗</a>`],
  ];
  for (const [pattern, replacement] of changes) {
    if (!pattern.test(block)) throw new Error(`AKTUAL modal contract missing: ${pattern}`);
    block = block.replace(pattern, replacement);
  }
  // Remove only the old popup's unrelated share buttons, not the navigation or floating widgets.
  block = block.replace(/\s*<a class="am-promo-share"[^>]*>[\s\S]*?<\/a>/g, '');
  const share = 'https://twitter.com/intent/tweet?url=' + encodeURIComponent(URL) + '&amp;text=' + encodeURIComponent(lang === 'en' ? 'AKTUAL MEDIA — Croatia preview' : 'AKTUAL MEDIA — probni pregled Hrvatske');
  block = block.replace('<button type="button" class="am-promo-later"', `<a class="am-promo-share" href="${share}" target="_blank" rel="external noopener noreferrer nofollow">${lang === 'en' ? 'Share preview on X ↗' : 'Podijeli pregled na X ↗'}</a>\n      <button type="button" class="am-promo-later"`);
  page = page.slice(0, start) + localized(block, lang) + page.slice(end + promoEnd.length);
  // Newer homepages show the World takeover modal instead of the legacy popup.
  // Update the actually visible dialog too; retain its close/focus behaviour.
  const modalStart = page.indexOf('<div class="am-zg-modal" id="amZgModal"');
  if (modalStart >= 0) {
    const modalEnd = page.indexOf('<!-- AM-WORLD-PROMO:END -->', modalStart);
    if (modalEnd < 0) throw new Error('WORLD takeover modal end missing');
    let modal = page.slice(modalStart, modalEnd);
    const replacements = [
      [/<h3 id="amZgTitle">[^<]*<\/h3>/, '<h3 id="amZgTitle">HRVATSKA NA SVJETSKOJ KARTI!</h3>'],
      [/<p id="amZgDescription">[\s\S]*?<\/p>/, '<p id="amZgDescription">Otkrijte eksperimentalni pregled Hrvatske. Vanjska probna stranica može sadržavati demonstracijske vijesti; dostupnost i ažurnost izvora nisu zajamčene.</p>'],
      [/<div class="am-zg-actions">[\s\S]*?<\/div>/, `<div class="am-zg-actions"><a href="${URL}" target="_blank" rel="sponsored noopener noreferrer">OTVORI PREGLED HRVATSKE ↗</a></div>`],
    ];
    for (const [pattern, replacement] of replacements) {
      if (!pattern.test(modal)) throw new Error(`WORLD takeover modal contract missing: ${pattern}`);
      modal = modal.replace(pattern, replacement);
    }
    page = page.slice(0, modalStart) + localized(modal, lang) + page.slice(modalEnd);
    const notice = /<p class="am-zg-fineprint">[\s\S]*?<\/p>/;
    if (!notice.test(page)) throw new Error('WORLD takeover notice missing');
    page = page.replace(notice, localized('<p class="am-zg-fineprint">Vanjska probna stranica može sadržavati demonstracijske vijesti; dostupnost i ažurnost izvora nisu zajamčene. Promotivni opisi nisu pojedinačne vijesti.</p>', lang));
  }
  const oldStart = page.indexOf(START), oldEnd = page.indexOf(END);
  if ((oldStart < 0) !== (oldEnd < 0) || (oldStart >= 0 && oldEnd < oldStart)) throw new Error('Malformed preview markers');
  if (oldStart >= 0) return page.slice(0, oldStart) + worldPreviewBanner(lang) + page.slice(oldEnd + END.length);
  const at = page.indexOf(promoEnd) + promoEnd.length;
  return page.slice(0, at) + '\n' + worldPreviewBanner(lang) + page.slice(at);
}

// Used only for the two landing documents, after generated sections have been refreshed.
export function normalizeLandingWorldLinks(page) {
  return page.replace(/href="https:\/\/j1hex9qg03f0-d\.space-z\.ai\/(?:\?country=hrvatska|\?city=zagreb)?"/g, `href="${URL}"`)
    .replaceAll('href="/gnk-aktual/novosti/world-live/povezana-izdanja/"', 'href="https://gnk-asg.hr/gnk-aktual/novosti/world-live/povezana-izdanja/"')
    .replaceAll(encodeURIComponent('https://j1hex9qg03f0-d.space-z.ai/?country=hrvatska'), encodeURIComponent(URL))
    .replace('href="/gnk-aktual/media/"><strong>201 countries and territories', `href="${URL}"><strong>201 countries and territories`);
}
