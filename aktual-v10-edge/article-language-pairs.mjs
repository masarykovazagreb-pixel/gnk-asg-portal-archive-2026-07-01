// Editorially confirmed, existing canonical translations. No title or date heuristics.
// Each route must exist in the currently visible published-list metadata.
const pairs=Object.freeze([
 {country:'hrvatska',portal:'Aktual Media',type:'Vijest',section:'Društvo',localLang:'hr',local:'/aktual/vijesti/sretna-nova-2027-zagreb-banja-luka-beograd-i-bec-usli-u-novu-godinu-124eb189cffe/',en:'/aktual/vijesti/happy-new-year-2027-zagreb-banja-luka-belgrade-and-vienna-welcome-januar-c8b940a934a3/'},
 {country:'bih',portal:'Aktual Media',type:'Analiza',section:'Društvo',localLang:'bs',local:'/aktual/analize/pravo-na-rad-ne-ovisi-o-bracnom-statusu-sto-kazu-zakoni-u-bih-ffe1f2a6f48b/',en:'/aktual/analize/the-right-to-work-does-not-depend-on-marital-status-what-bosnia-and-herz-5a7d68fb0bf2/'},
 {country:'srbija',portal:'Aktual Media',type:'Vijest',section:'Politika',localLang:'sr',local:'/aktual/vijesti/rik-zakazao-ponovno-glasanje-na-11-birackih-mesta-u-srbiji-za-10-januar-4a236646a8ae/',en:'/aktual/vijesti/rik-schedules-repeat-voting-at-11-polling-stations-in-serbia-for-10-janu-6bf6b1f355dc/'}
]);
const keys=['country','portal','type','section'];
const label={hr:'Hrvatski',bs:'Bosanski',sr:'Srpski',en:'English'};
export function pairedSibling(article,list){
 if(!article||!Array.isArray(list)||!Object.hasOwn(label,article.lang))return null;
 const pair=pairs.find(p=>(article.lang==='en'?p.en===article.url:article.lang===p.localLang&&p.local===article.url)&&keys.every(k=>p[k]===article[k]));
 if(!pair)return null;
 const lang=article.lang==='en'?pair.localLang:'en',exact=lang==='en'?pair.en:pair.local;
 const hits=list.filter(x=>x&&x.url===exact&&x.lang===lang&&keys.every(k=>x[k]===pair[k]));
 return hits.length===1?{lang,url:exact,label:label[lang]}:null;
}
export function pairedNav(article,sibling,position,escape){
 if(!sibling)return '';
 const title=article.lang!=='en'?'Jezik članka':'Article language',place=position==='bottom'?(article.lang!=='en'?'na kraju članka':'at end of article'):(article.lang!=='en'?'na početku članka':'at beginning of article');
 const box='display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:76px;min-height:44px;padding:8px 13px;border:1px solid #718095;border-radius:8px;line-height:1.2;font:600 15px/1.2 system-ui;outline-offset:3px';
 const current=`<span aria-current="page" lang="${article.lang}" style="${box};color:#f5f4ed;background:#293344">${label[article.lang]}</span>`;
 const link=`<a lang="${sibling.lang}" hreflang="${sibling.lang}" href="${escape(sibling.url)}" style="${box};color:#ffa5a9;text-decoration:underline">${sibling.label}</a>`;
 return `<nav data-am-paired-language="${position}" aria-label="${title} — ${place}" style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:16px 0"><span style="font:600 15px/1.4 system-ui;color:#cbd2df">${title}</span>${article.lang!=='en'?current+link:link+current}</nav>`;
}
