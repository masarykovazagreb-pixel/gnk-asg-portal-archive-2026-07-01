// Server-rendered, station-specific cards for the existing radio player. No audio or external fetch.
const STATIONS=Object.freeze({
  "synthwave-energy": {
    "hr": {
      "title": "AKTUAL RADIO · Synthwave & Retro Tech | Slušajte izravno",
      "description": "Retro elektronika i synth ritmovi. Otvorite odabranu postaju u playeru.",
      "alt": "Aktual Radio – grafika postaje Synthwave & Retro Tech"
    },
    "en": {
      "title": "AKTUAL RADIO · Synthwave & Retro Tech | Listen directly",
      "description": "Retro electronic and synth rhythms. Open the selected station in the player.",
      "alt": "Aktual Radio – station artwork Synthwave & Retro Tech"
    },
    "image": "https://gnk-asg.hr/aktual/slike/9013683f42f7ed4fcf0ab64f93518aefc3dcc604ec7750fc49d8e3ae126b5c14-0.webp",
    "width": 1440,
    "height": 810
  },
  "usa-rock": {
    "hr": {
      "title": "AKTUAL RADIO · Classic Rock | Slušajte izravno",
      "description": "Gitaristički rock i klasici. Otvorite odabranu postaju u playeru.",
      "alt": "Aktual Radio – grafika postaje Classic Rock"
    },
    "en": {
      "title": "AKTUAL RADIO · Classic Rock | Listen directly",
      "description": "Guitar-driven rock and classics. Open the selected station in the player.",
      "alt": "Aktual Radio – station artwork Classic Rock"
    },
    "image": "https://gnk-asg.hr/aktual/slike/fcf469921fdf23a5236554c3a2548d62f99efc25cc8d85af863ee820d5a375c7-0.webp",
    "width": 1440,
    "height": 810
  },
  "usa-hits": {
    "hr": {
      "title": "AKTUAL RADIO · Top Hits | Slušajte izravno",
      "description": "Pop i moderni ritmovi. Otvorite odabranu postaju u playeru.",
      "alt": "Aktual Radio – grafika postaje Top Hits"
    },
    "en": {
      "title": "AKTUAL RADIO · Top Hits | Listen directly",
      "description": "Pop and modern grooves. Open the selected station in the player.",
      "alt": "Aktual Radio – station artwork Top Hits"
    },
    "image": "https://gnk-asg.hr/aktual/slike/2d47121f79c00fc23ba6ddd385c09474191e74f3a903901e781a5d35527e8649-0.webp",
    "width": 1440,
    "height": 810
  },
  "lofi-lounge": {
    "hr": {
      "title": "AKTUAL RADIO · Lo-Fi Chill & Business Lounge | Slušajte izravno",
      "description": "Opuštajući ritmovi za fokus, rad i odmor. Otvorite odabranu postaju u playeru.",
      "alt": "Aktual Radio – grafika postaje Lo-Fi Chill & Business Lounge"
    },
    "en": {
      "title": "AKTUAL RADIO · Lo-Fi Chill & Business Lounge | Listen directly",
      "description": "Relaxing beats for focus, work and downtime. Open the selected station in the player.",
      "alt": "Aktual Radio – station artwork Lo-Fi Chill & Business Lounge"
    },
    "image": "https://gnk-asg.hr/aktual/slike/6fd200af86eb4cb7afa324c1c07cf7147e2d0ff901fc5f10fe1d56721e5b594b-0.webp",
    "width": 1440,
    "height": 810
  },
  "usa-country-roots": {
    "hr": {
      "title": "AKTUAL RADIO · Country & Americana | Slušajte izravno",
      "description": "Country, folk i americana zvuk. Otvorite odabranu postaju u playeru.",
      "alt": "Aktual Radio – grafika postaje Country & Americana"
    },
    "en": {
      "title": "AKTUAL RADIO · Country & Americana | Listen directly",
      "description": "Country, folk and Americana sound. Open the selected station in the player.",
      "alt": "Aktual Radio – station artwork Country & Americana"
    },
    "image": "https://gnk-asg.hr/aktual/slike/7637a63b3b5bd6d021e1545bf1daff70937ba276f18c89de81745490e0879b96-0.webp",
    "width": 1440,
    "height": 810
  },
  "usa-jazz-soul": {
    "hr": {
      "title": "AKTUAL RADIO · Jazz & Soul Lounge | Slušajte izravno",
      "description": "Jazz, soul i lounge ritmovi. Otvorite odabranu postaju u playeru.",
      "alt": "Aktual Radio – grafika postaje Jazz & Soul Lounge"
    },
    "en": {
      "title": "AKTUAL RADIO · Jazz & Soul Lounge | Listen directly",
      "description": "Jazz, soul and lounge rhythms. Open the selected station in the player.",
      "alt": "Aktual Radio – station artwork Jazz & Soul Lounge"
    },
    "image": "https://gnk-asg.hr/aktual/slike/6c7c4cedab58ecf13c516acaa7c658b7e9b2d58944fed06cfa671041425a212a-0.webp",
    "width": 1440,
    "height": 810
  }
});
const DEFAULT='synthwave-energy';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function attr(tag,key){
 const match=tag.match(new RegExp('\\b'+key+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));
 return match?(match[1]??match[2]??match[3]??''):'';
}
const META_KEYS=new Set(['description','og:title','og:description','og:url','og:image','og:image:secure_url','og:image:type','og:image:width','og:image:height','og:image:alt','og:locale','twitter:card','twitter:title','twitter:description','twitter:image','twitter:image:alt','twitter:url']);
const meta=(type,key,value)=>'<meta '+type+'="'+key+'" content="'+esc(value)+'">';
export function applyRadioPlayerSocialMeta(request,html){
  if(request.method!=='GET'||typeof html!=='string')return html;
  const u=new URL(request.url);
  if(u.hostname!=='gnk-asg.hr'||!['/radio/player/','/radio/player'].includes(u.pathname))return html;
  const station=u.searchParams.get('station'),key=Object.hasOwn(STATIONS,station)?station:DEFAULT;
  const lang=u.searchParams.get('lang')==='en'?'en':'hr',spec=STATIONS[key],copy=spec[lang];
  const direct=new URL('https://gnk-asg.hr/radio/player/');
  direct.searchParams.set('lang',lang);direct.searchParams.set('station',key);
  // Only 12 whitelisted URLs. No raw query reflected, no autoplay/tracking args.
  const url=direct.href;
  return html.replace(/<head\b[^>]*>[\s\S]*?<\/head\s*>/i,head=>{
    let h=head.replace(/<meta\b[^>]*>/gi,tag=>META_KEYS.has((attr(tag,'property')||attr(tag,'name')).toLowerCase())?'':tag)
      .replace(/<link\b[^>]*>/gi,tag=>attr(tag,'rel').toLowerCase().split(/\s+/).includes('canonical')?'':tag)
      .replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>/gi,'');
    // Align only the existing player WebPage JSON-LD with its normalized
    // canonical URL. Preserve unrelated structured data and indexing flags.
    h=h.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi,(all,open,body,close)=>{
      if(attr(open,'type').toLowerCase()!=='application/ld+json')return all;
      try{
        const data=JSON.parse(body);
        if(data?.['@type']!=='WebPage'||data.url!=='https://gnk-asg.hr/radio/player/')return all;
        data['@id']=url;data.url=url;data.name=copy.title;data.description=copy.description;data.inLanguage=lang;
        return open+JSON.stringify(data).replace(/</g,'\\u003c')+close;
      }catch{return all;}
    });
    const tags=[
      '<title>'+esc(copy.title)+'</title>',
      '<link rel="canonical" href="'+esc(url)+'">',
      meta('name','description',copy.description),
      meta('property','og:title',copy.title),
      meta('property','og:description',copy.description),
      meta('property','og:url',url),
      meta('property','og:image',spec.image),
      meta('property','og:image:secure_url',spec.image),
      meta('property','og:image:type','image/webp'),
      meta('property','og:image:width',spec.width),
      meta('property','og:image:height',spec.height),
      meta('property','og:image:alt',copy.alt),
      meta('property','og:locale',lang==='en'?'en_US':'hr_HR'),
      meta('name','twitter:card','summary_large_image'),
      meta('name','twitter:title',copy.title),
      meta('name','twitter:description',copy.description),
      meta('name','twitter:image',spec.image),
      meta('name','twitter:image:alt',copy.alt),
      meta('name','twitter:url',url)
    ].join('');
    return h.replace(/<\/head\s*>/i,tags+'</head>');
  });
}
