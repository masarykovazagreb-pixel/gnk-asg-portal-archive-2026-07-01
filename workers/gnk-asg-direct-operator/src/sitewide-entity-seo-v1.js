export const VERSION='GNK_ASG_SITEWIDE_ENTITY_SEO_V1_20260830_EDITORIAL_DESIGN';

const MARKER='data-gnk-entity-seo="v1"';
const ORIGIN='https://gnk-asg.hr';
const HR_MARKETS=`${ORIGIN}/markets/`;
const EN_MARKETS=`${ORIGIN}/en/markets/`;
const PERSON_URL=`${ORIGIN}/nermin-sefic/`;
const PERSON_URL_EN=`${ORIGIN}/en/nermin-sefic/`;
const GROUP_URL=`${ORIGIN}/group-network/`;
const GROUP_URL_EN=`${ORIGIN}/en/group-network/`;
const USA_URL=`${ORIGIN}/usa/`;
const PERSON_ID=`${ORIGIN}/#nermin-sefic`;
const ASG_ID=`${ORIGIN}/#gnk-asg`;
const DINAMO_ID=`${ORIGIN}/#gnk-dinamo-ltd`;
const WEBSITE_ID=`${ORIGIN}/#website`;
const EDITORIAL_CSS='/assets/corporate-editorial-v2.css?v=20260830';
const AI_EDITORIAL='/objave/ai-radna-snaga-ai-workforce-u-tisku/';
const KONCAR_EDITORIAL='/objave/koncar-gnk-asg-504-milijuna-ai-radna-snaga-izvoz/';

function contentType(response){return String(response.headers.get('content-type')||'').toLowerCase();}
function canonicalFromHtml(html,fallback){const match=html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)||html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);return match?.[1]||fallback;}
function ogImageFromHtml(html){const match=html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)||html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);return match?.[1]||'';}
function hasNoIndex(html){return /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html)||/<meta[^>]+content=["'][^"']*noindex[^"']*["'][^>]+name=["']robots["']/i.test(html);}
function safeJson(value){return JSON.stringify(value).replace(/</g,'\\u003c');}
function editorialClass(pathname){if(pathname===AI_EDITORIAL)return 'corporate-editorial corporate-editorial--ai';if(pathname===KONCAR_EDITORIAL)return 'corporate-editorial corporate-editorial--koncar';return '';}
function injectBodyClass(html,classes){if(!classes)return html;return html.replace(/<body([^>]*)>/i,(full,attrs)=>{if(/\bclass=["']/i.test(attrs))return full.replace(/class=(["'])(.*?)\1/i,(m,q,value)=>`class=${q}${value} ${classes}${q}`);return `<body${attrs} class="${classes}">`;});}

function buildBlock({canonical,image,isEnglish,editorial,html}){
 const markets=isEnglish?EN_MARKETS:HR_MARKETS;
 const person=isEnglish?PERSON_URL_EN:PERSON_URL;
 const group=isEnglish?GROUP_URL_EN:GROUP_URL;
 const imageAlt=isEnglish
  ?'GNK ASG markets, projects and business information associated with Nermin Sefic and GNK DINAMO Ltd.'
  :'GNK ASG tržišta, projekti i poslovne informacije povezane s Nerminom Sefićem i GNK DINAMO Ltd.';
 const graph=[
  {'@type':'Person','@id':PERSON_ID,name:'Nermin Sefić',alternateName:['Nermin Sefic'],url:PERSON_URL},
  {'@type':'Organization','@id':ASG_ID,name:'GNK ASG d.o.o.',legalName:'GNK ASG d.o.o.',url:`${ORIGIN}/`},
  {'@type':'Organization','@id':DINAMO_ID,name:'GNK DINAMO Ltd.',url:USA_URL},
  {'@type':'WebSite','@id':`${ORIGIN}/#website`,url:`${ORIGIN}/`,name:'GNK ASG',inLanguage:['hr','en'],publisher:{'@id':ASG_ID}},
  {'@type':'WebPage','@id':`${canonical}#webpage`,url:canonical,isPartOf:{'@id':`${ORIGIN}/#website`},publisher:{'@id':ASG_ID},mentions:[{'@id':PERSON_ID},{'@id':ASG_ID},{'@id':DINAMO_ID}],relatedLink:[markets,person,group]}
 ];
 if(image){graph.push({'@type':'ImageObject','@id':`${canonical}#primaryimage`,contentUrl:image,url:image,caption:imageAlt,representativeOfPage:true,about:[{'@id':PERSON_ID},{'@id':ASG_ID},{'@id':DINAMO_ID}]});graph[4].primaryImageOfPage={'@id':`${canonical}#primaryimage`};}
 // Do not add a competing entity definition where static structured data already defines it.
 const existingIds=new Set(),existingTypes=new Set();
 function collect(node){
  if(!node||typeof node!=='object')return;
  if(node['@type']){
   if(node['@id'])existingIds.add(node['@id']);
   for(const type of [].concat(node['@type']))existingTypes.add(type);
  }
  for(const value of Object.values(node))collect(value);
 }
 for(const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{collect(JSON.parse(match[1]));}catch{/* Preserve the original block for validation. */}
 }
 const additions=graph.filter(node=>!existingIds.has(node['@id'])&&
   !(node['@type']==='WebSite'&&existingTypes.has('WebSite'))&&
   !(node['@type']==='WebPage'&&['WebPage','CollectionPage','ProfilePage','AboutPage'].some(t=>existingTypes.has(t)))&&
   !(node['@type']==='ImageObject'&&existingTypes.has('ImageObject')));
 const design=editorial?`\n<link rel="stylesheet" href="${EDITORIAL_CSS}" data-gnk-corporate-editorial="v2">`:'';
 const json=additions.length?`<script type="application/ld+json" id="gnk-global-entity-graph">${safeJson({'@context':'https://schema.org','@graph':additions})}</script>\n`:'';
 // An organization or editorial association is not evidence of personal authorship.
 return `\n<!-- GNK ASG entity SEO -->\n<meta ${MARKER}>\n${!/<meta\\b[^>]*property=["']og:image:alt["']/i.test(html)&&image?`<meta property="og:image:alt" content="${imageAlt}">\n`:''}${design}\n${json}`;
}

export async function enhancePublicEntitySeo(response,request){
 if(!response||request.method!=='GET'||response.status!==200||!contentType(response).includes('text/html')||/\b(?:noindex|none)\b/i.test(response.headers.get('x-robots-tag')||''))return response;
 let html=await response.text();
 const url=new URL(request.url);
 const editorial=editorialClass(url.pathname);
 if(editorial)html=injectBodyClass(html,editorial);
 if(!html||html.includes(MARKER)||hasNoIndex(html)||!/<\/head>/i.test(html))return new Response(html,{status:response.status,statusText:response.statusText,headers:response.headers});
 const isEnglish=url.pathname==='/en'||url.pathname.startsWith('/en/');
 const canonical=canonicalFromHtml(html,`${ORIGIN}${url.pathname}`);
 const image=ogImageFromHtml(html);
 const enriched=html.replace(/<\/head>/i,`${buildBlock({canonical,image,isEnglish,editorial:Boolean(editorial),html})}</head>`);
 const headers=new Headers(response.headers);
 for(const name of ['content-length','content-encoding','etag','last-modified'])headers.delete(name);
 headers.set('content-type','text/html; charset=utf-8');
 headers.set('x-gnk-entity-seo',VERSION);
 if(editorial)headers.set('x-gnk-corporate-editorial','v2');
 return new Response(enriched,{status:response.status,statusText:response.statusText,headers});
}