import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';

const {CLOUDFLARE_API_TOKEN: token,CLOUDFLARE_ACCOUNT_ID: account,APPROVED,BASELINE,BASELINE_VERSION:requestedBaselineVersion,XML_SHA}=process.env;
let baselineVersion;
const worker='gnk-asg-direct-operator', root='https://gnk-asg.hr', scope='/editorial-sitemap.xml';
const id=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const sha=/^[0-9a-f]{40}$/;
assert(token && /^[0-9a-f]{32}$/i.test(account) && sha.test(APPROVED) && sha.test(BASELINE) && (!requestedBaselineVersion || id.test(requestedBaselineVersion)) && /^[0-9a-f]{64}$/.test(XML_SHA));
const config='wrangler.workforce-production-no-routes.toml';
const cfg=readFileSync(config,'utf8');
assert(cfg.includes('main = "src/index-digital-workforce-v1.js"') && !/^\s*(?:route|routes|triggers)\s*=/m.test(cfg));
const remote='accounts/'+account+'/workers/scripts/'+worker;
const digest=b=>createHash('sha256').update(b).digest('hex');
async function cf(suffix,body){
 const res=await fetch('https://api.cloudflare.com/client/v4/'+remote+suffix,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(30000)});
 const p=await res.json();
 assert(res.ok&&p.success,'Cloudflare API request failed (HTTP '+res.status+')');
 return p.result;
}
async function active(){
 const rows=(await cf('/deployments')).deployments?.[0]?.versions;
 assert(rows?.length===1 && rows[0].percentage===100 && id.test(rows[0].version_id),'Cannot prove one active Worker version');
 return rows[0].version_id;
}
async function publish(version){
 assert(id.test(version));
 await cf('/deployments',{strategy:'percentage',versions:[{version_id:version,percentage:100}]});
 assert.equal(await active(),version,'Traffic promotion not confirmed');
}
function exec(cmd,args,opts={}){
 const p=spawnSync(cmd,args,{encoding:'utf8',timeout:opts.timeout??30000,env:opts.env??process.env,maxBuffer:8*1024*1024});
 if(p.status!==0) throw Error(cmd+' failed (exit '+p.status+')');
 return p.stdout;
}
function exactGit(partitioned=false){
 exec('git',['fetch','origin','+refs/heads/main:refs/remotes/origin/main','--no-tags','--depth=50']);
 assert.equal(exec('git',['rev-parse','origin/main']).trim(),APPROVED,'Main changed before promotion');
 assert.equal(exec('git',['rev-parse','HEAD']).trim(),APPROVED,'Checkout changed before promotion');
 const except=partitioned?[':(exclude)apps/portal/image-sitemap*.xml']:[];
 exec('git',['-C','../..','diff','--quiet','--','.',...except]);
 exec('git',['diff','--cached','--quiet']);
}
async function get(path,revision){
 const r=await fetch(root+path,{redirect:'manual',headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(20000)});
 assert.equal(r.status,200,'Expected exact HTTP 200 on checked public path');
 assert.equal(r.headers.get('x-gnk-deploy-revision'),revision,'Missing or unexpected exact public release marker');
 assert(!/\b(?:noindex|none)\b/i.test(r.headers.get('x-robots-tag')||''),'Indexability denied in HTTP header');
 return Buffer.from(await r.arrayBuffer());
}
async function verifyBaseline(){
 assert.equal(await active(),baselineVersion,'Root Worker advanced or has split traffic');
 await get('/',BASELINE);
 assert.equal(digest(await get(scope,BASELINE)),digest(Buffer.from(exec('git',['show',BASELINE+':apps/portal/editorial-sitemap.xml']))),'Live baseline editorial sitemap changed');
 assert.equal(digest(await get('/sitemap-index.xml',BASELINE)),digest(Buffer.from(exec('git',['show',BASELINE+':apps/portal/sitemap-index.xml']))),'Live baseline sitemap index changed');
}
const operator=process.env.TOKEN || process.env.TOKEN_FALLBACK;
assert(operator,'Operator setting unavailable');
const hash=digest(operator);
console.log('::add-mask::'+hash);
const env={...process.env}; delete env.TOKEN; delete env.TOKEN_FALLBACK;
exactGit();
// Bind to the single active version under production concurrency. If an
// operator supplied a version, it must match. In either case exact public
// revision and both sitemaps must match before upload and again before promote.
baselineVersion=await active();
if(requestedBaselineVersion) assert.equal(baselineVersion,requestedBaselineVersion,'Supplied rollback version is not active');
await verifyBaseline();
exec('python3',['../../scripts/partition-image-sitemap-v1.py','../../apps/portal']);
const stdout=exec('node_modules/.bin/wrangler',['versions','upload','--config',config,'--name',worker,'--var','OPERATOR_TOKEN_SHA256:'+hash,'--var','DEPLOY_REVISION:'+APPROVED,'--message','Editorial archive '+APPROVED],{timeout:480000,env});
const version=stdout.match(/Worker Version ID:\s*([0-9a-f-]{36})/i)?.[1];
assert(id.test(version) && version!==baselineVersion,'New non-active Worker version was not identified; not promoting.');
await verifyBaseline();
exactGit(true);
assert.equal(await active(),baselineVersion,'Other release changed traffic immediately before promotion');
try{
 await publish(version);
 for(let i=0;i<5;i++){
  try{
   assert.equal(digest(await get(scope,APPROVED)),XML_SHA,'Public sitemap differs from approved bytes');
   const {routes,indexSha256}=JSON.parse(readFileSync(process.env.RUNNER_TEMP+'/editorial-restore/proof.json','utf8'));
   assert.equal(digest(await get('/sitemap-index.xml',APPROVED)),indexSha256,'Public sitemap index differs from approved bytes');
   assert(Array.isArray(routes)&&routes.length===Number(process.env.ADDITIONS));
   for(const u of (routes.length<=5 ? routes : [...new Set([routes[0],routes[Math.floor(routes.length/2)],routes.at(-1)])])){
    assert(/^\/(?:objave|komentari|analize|en\/(?:publications|commentary|analyses))\/[a-z0-9-]+\/$/.test(u));
    const html=(await get(u,APPROVED)).toString('utf8');
    assert(html.includes('<link rel="canonical" href="'+root+u+'"')&&!/<meta[^>]+name="(?:robots|googlebot)"[^>]+noindex/i.test(html),'Article sample canonical or indexability failed');
   }
   break;
  }catch(e){if(i===4)throw e;await delay(7000);}
 }
 console.log('Approved public sitemap and article checks confirmed; active Worker Version ID: '+version);
}catch(e){
 if(await active()===version) await publish(baselineVersion);
 throw e;
}
