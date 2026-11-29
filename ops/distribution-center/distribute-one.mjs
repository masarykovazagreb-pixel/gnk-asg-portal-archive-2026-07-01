// Existing publisher only; no infrastructure changes, no email, no deployment.
// Run one editorial-ready JSON record per invocation, after authorizing the existing DEV publisher.
import {readFile} from "node:fs/promises";
// Publication gate for an authorized research/writer agent. Evidence is a private
// record, not automatically exposed to readers. This validates record structure,
// not the truth or independence of a source: the editorial agent must check both.
export function checkReady(article,now=Date.now()){
 if(article?.editorial_verified!==true||!article.evidence||article.evidence.factCheck!=="passed"||article.evidence.originality!=="passed"||article.evidence.languageCheck!=="passed")throw Error("Missing editorial checks");
 const e=article.evidence;
 if(typeof e.topic!=="string"||!e.topic.trim()||typeof e.factSummary!=="string"||e.factSummary.trim().length<40)throw Error("Missing fact record");
 if(!Array.isArray(e.sources)||e.sources.length<2||e.sources.length>10||!Array.isArray(article.sources))throw Error("Missing source evidence");
 const refs=new Set(article.sources.map(s=>new URL(s).href)),domains=new Set();
 for(const s of e.sources){const u=new URL(s.url);const ts=Date.parse(s.checkedAt);if(u.protocol!=="https:"||u.username||u.password||!refs.has(u.href)||!Number.isFinite(ts)||ts>now||now-ts>24*3600000||typeof s.supports!=="string"||s.supports.trim().length<15||typeof s.independenceGroup!=="string"||!s.independenceGroup.trim())throw Error("Unverified source evidence");domains.add(s.independenceGroup.trim().toLowerCase())}
 const required=e.international===true?3:2;if(domains.size<required)throw Error("Insufficient independent reporting");
 if(!article.media&&e.imageDecision!=="original-illustration")throw Error("Missing image decision");
 if(article.media&&e.imageDecision!=="rights-verified")throw Error("Missing image rights decision");
 return true;
}

// Compare the actual public HTML against the exact approved article.
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function verifyArticleHTML(html,article,expected,publishedAt){
 const match=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
 let schema;try{schema=JSON.parse(match?.[1]||"")}catch{throw Error("Missing valid NewsArticle")}
 if(schema["@type"]!=="NewsArticle"||schema.url!==expected||schema.headline!==article.title.trim()||schema.inLanguage!==(article.language||"hr")||schema.datePublished!==publishedAt||!html.includes('rel="canonical" href="'+esc(expected)+'"'))throw Error("Public metadata mismatch");
 const paragraphs=article.body.trim().split(/\n\s*\n/).map(p=>"<p>"+esc(p)+"</p>").join("");
 if(!paragraphs||!html.includes(paragraphs))throw Error("Public article body mismatch");
 for(const raw of article.sources){const url=new URL(raw).href;if(!html.includes('href="'+esc(url)+'"'))throw Error("Public source missing")}
 return schema;
}
export function verifyImageHTML(html,expected,articleURL){
 const match=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
 let schema;try{schema=JSON.parse(match?.[1]||"")}catch{throw Error("Missing valid ImageObject")}
 if(schema["@type"]!=="ImageObject"||schema.url!==expected||!html.includes('rel="canonical" href="'+esc(expected)+'"')||!html.includes('href="'+esc(articleURL)+'"'))throw Error("Public image page mismatch");
 return schema;
}

// SEO tags are editorial attribution, not a claim that the editor wrote the article.
const deskTags=["NerminSefić","NerminSefic","AktualMedia","GNKASG","GNKDinamoLtd"];
export function prepareArticle(article){
 const topicTags=Array.isArray(article.tags)?article.tags.filter(t=>typeof t==="string").map(t=>t.trim().replace(/^#+/,"")).filter(t=>t&&t.length<=40&&!deskTags.includes(t)):[];
 return {...article,tags:[...deskTags,...new Set(topicTags)].slice(0,8)};
}
export function verifySEO(html,schema,article){
 const problems=[];
 if(typeof schema.description!=="string"||!schema.description.trim()||schema.description.length>155||!html.includes('<meta name="description" content="'+esc(schema.description)+'">'))problems.push("description");
 if(!html.includes('<meta property="og:title"')||!html.includes('<meta property="og:url"')||!html.includes('<meta property="og:type" content="article">'))problems.push("open-graph");
 if(schema.editor?.name!=="Nermin Sefić"||!html.includes('<meta name="editor" content="Nermin Sefić">'))problems.push("editor");
 if(!Array.isArray(schema.keywords)||article.tags.some(t=>!schema.keywords.includes(t)||!html.includes('<meta property="article:tag" content="'+esc(t)+'">')))problems.push("hashtags");
 if(article.media&&(!html.includes('<meta property="og:image"')||!html.includes('alt="'+esc(article.media.alt)+'"')||!html.includes('width="'+article.media.width+'"')))problems.push("image-metadata");
 return problems;
}
async function discovery(request,origin,expected){
 const check=async(path,tag)=>{
  try{const r=await request(origin+path,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{"cache-control":"no-cache"}});if(!r.ok)return "http-"+r.status;
   const body=await r.text();return body.includes("<"+tag+">"+esc(expected)+"</"+tag+">")?"present":"not-in-current-window";
  }catch{return "unavailable"}
 };
 const [rss,sitemap,newsSitemap]=await Promise.all([check("/rss.xml","link"),check("/sitemap-1.xml","loc"),check("/news-sitemap.xml","loc")]);
 return {rss,sitemap,newsSitemap};
}

export async function distribute(article,registry,env,request=fetch){
 article=prepareArticle(article);
 const origin="https://dev.gnk-asg.hr";
 if(env.FAST_NEWS_DEV_ORIGIN!==origin||!env.FAST_NEWS_PUBLISH_TOKEN)throw Error("Existing publisher authorization required");
 if(!registry.jobs.some(j=>j.country===article?.country&&j.language===article?.language))throw Error("Unregistered edition");
 if(typeof article.slug!=="string"||article.slug.length>100||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug))throw Error("Invalid slug");
 checkReady(article);
 const {evidence,...payload}=article;
 const expected=origin+"/novosti/"+article.slug+"/";
 const result=await request(origin+"/api/publish",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+env.FAST_NEWS_PUBLISH_TOKEN},body:JSON.stringify(payload),redirect:"error",signal:AbortSignal.timeout(20000)});
 if(!result.ok)throw Error("Publisher HTTP "+result.status);
 const stored=await result.json();
 if(stored.status!=="stored"||stored.url!==expected||!Number.isFinite(Date.parse(stored.publishedAt)))throw Error("Unconfirmed storage receipt");
 const publicGet=await request(expected,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{"cache-control":"no-cache"}});
 if(!publicGet.ok)throw Error("Stored, public GET failed: HTTP "+publicGet.status);
 const html=await publicGet.text();
 const schema=verifyArticleHTML(html,article,expected,stored.publishedAt);
 const seoProblems=verifySEO(html,schema,article);
 if(article.media){const imageURL=origin+"/slika/"+article.slug+"/";const response=await request(imageURL,{redirect:"error",signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error("Stored, image page unavailable");verifyImageHTML(await response.text(),imageURL,expected)}
 const discoveryStatus=await discovery(request,origin,expected);
 return {status:"VERIFIED_PUBLIC_GET",seoStatus:seoProblems.length?"needs-repair":"verified",seoProblems,discovery:discoveryStatus,indexingStatus:publicGet.headers.get("x-robots-tag")==="noindex"?"disabled":"eligible-not-confirmed-indexed",url:expected,country:article.country,language:article.language,verifiedAt:new Date().toISOString(),publishedAt:stored.publishedAt,indexable:publicGet.headers.get("x-robots-tag")!=="noindex",environment:"isolated-dev"};
}
if(process.argv[2]){
 const registry=JSON.parse(await readFile(new URL("./registry.json",import.meta.url),"utf8"));
 const article=JSON.parse(await readFile(process.argv[2],"utf8"));
 try{console.log(JSON.stringify(await distribute(article,registry,process.env)))}catch(error){console.error(error.message);process.exitCode=1}
}
