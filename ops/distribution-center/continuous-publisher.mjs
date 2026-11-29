// Single-writer continuous READY spool consumer. Use only on an authorized existing host.
// No credentials in files or logs; no Cloudflare configuration, DNS, mail, or deployment changes.
import {readFile,writeFile,rename,readdir,mkdir,open,unlink,realpath} from "node:fs/promises";
import {isAbsolute,join,relative,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
const publisher=fileURLToPath(new URL("./distribute-one.mjs",import.meta.url));
export function choose(records,ledger,now){
 const slugs=new Map(),collisions=new Set();
 for(const r of records){if(slugs.has(r.slug)&&slugs.get(r.slug)!==r.digest)collisions.add(r.slug);slugs.set(r.slug,r.digest)}
 return records.filter(r=>!collisions.has(r.slug)&&!["verified","held"].includes(ledger[r.digest]?.state)&&(ledger[r.digest]?.nextAt||0)<=now).sort((a,b)=>Number(b.country==="hrvatska")-Number(a.country==="hrvatska")||a.name.localeCompare(b.name))[0]||null;
}
export function outcome(prior,result,now,expected){
 const attempts=(prior?.attempts||0)+1;
 if(result.status===0&&result.receipt?.status==="VERIFIED_PUBLIC_GET"&&result.receipt.url===expected&&Number.isFinite(Date.parse(result.receipt.verifiedAt)))return {state:"verified",attempts,receipt:result.receipt};
 const permanent=result.conflict||result.invalid||attempts>=8;
 return {state:permanent?"held":"retry",attempts,nextAt:now+Math.min(3600000,300000*2**Math.min(attempts-1,4)),reason:result.conflict?"slug-conflict":result.invalid?"invalid-ready-record":"publisher-or-public-verification-failed"};
}
async function save(path,data){await writeFile(path+".tmp",JSON.stringify(data,null,2),{mode:0o600});await rename(path+".tmp",path)}
async function run(){
 const dir=process.env.AKTUAL_PRIVATE_SPOOL;
 if(!dir||!isAbsolute(dir))throw Error("Absolute private spool path required");
 if(process.env.FAST_NEWS_DEV_ORIGIN!=="https://dev.gnk-asg.hr"||!process.env.FAST_NEWS_PUBLISH_TOKEN)throw Error("Existing publisher authorization required");
 await mkdir(dir,{recursive:true,mode:0o700});const spool=await realpath(dir);
 const repo=await realpath(fileURLToPath(new URL("../../",import.meta.url)));
 const rel=relative(repo,spool);
 if(rel===""||(!rel.startsWith("..")&&!isAbsolute(rel)))throw Error("Spool must be outside repository");
 const lock=join(spool,"publisher.lock");
 const fd=await open(lock,"wx",0o600);await fd.writeFile(String(process.pid));await fd.close();
 const ledgerPath=join(spool,"ledger.json");
 let ledger={};let stopping=false;process.on("SIGINT",()=>{stopping=true});process.on("SIGTERM",()=>{stopping=true});
 try{
  try{ledger=JSON.parse(await readFile(ledgerPath,"utf8"))}catch(e){if(e.code!=="ENOENT")throw e}
  if(!ledger||typeof ledger!=="object"||Array.isArray(ledger))throw Error("Invalid ledger");
  do{
   const records=[];
   for(const name of (await readdir(spool)).filter(n=>/^[a-z0-9-]+\.ready\.json$/.test(n))){
    try{const raw=await readFile(join(spool,name),"utf8"),a=JSON.parse(raw);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug||"")||a.slug.length>100||typeof a.country!=="string")continue;
    records.push({name,slug:a.slug,country:a.country,digest:createHash("sha256").update(raw).digest("hex"),raw})}catch{console.error("Unreadable READY record held")}
   }
   const r=choose(records,ledger,Date.now());
   if(!r){if(process.argv.includes("--once"))break;await sleep(15000);continue}
   // Freeze exact payload before invoking publisher; producer must use atomic rename for READY files.
   const snapshot=join(spool,"current-payload.json");await writeFile(snapshot,r.raw,{mode:0o600});
   const started=Date.now();ledger[r.digest]={...ledger[r.digest],state:"publishing",startedAt:new Date(started).toISOString(),nextAt:started+180000};await save(ledgerPath,ledger);
   const proc=spawnSync(process.execPath,[publisher,snapshot],{encoding:"utf8",timeout:120000,maxBuffer:1024*1024,env:process.env});
   let receipt;try{receipt=JSON.parse(proc.stdout||"")}catch{}
   const error=String(proc.stderr||"");
   ledger[r.digest]=outcome(ledger[r.digest],{status:proc.status,receipt,conflict:/Publisher HTTP 409/.test(error),invalid:/Unregistered edition|Invalid slug|Missing editorial checks|Missing fact record|Missing source evidence|Unverified source evidence|Insufficient independent reporting|Missing image decision|Missing image rights decision/.test(error)},Date.now(),"https://dev.gnk-asg.hr/novosti/"+r.slug+"/");
   await save(ledgerPath,ledger);await unlink(snapshot);
   console.log(JSON.stringify({country:r.country,slug:r.slug,state:ledger[r.digest].state,attempts:ledger[r.digest].attempts,at:new Date().toISOString()}));
   if(process.argv.includes("--once"))break;
   await sleep(Math.max(0,180000-(Date.now()-started)));
  }while(!stopping);
 }finally{await unlink(lock)}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){await run()}
