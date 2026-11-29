// Run locally or in an authorized existing runner. Never writes to mail, DNS or Cloudflare settings.
import {readFile,mkdir,writeFile,rename} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {createHash} from "node:crypto";
const registry=JSON.parse(await readFile(new URL("./registry.json",import.meta.url),"utf8"));
const key=v=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
const pairs=new Set(registry.jobs.map(j=>j.id));
export function plan(records){
 if(!Array.isArray(records))throw Error("Expected array of editorial-ready records");
 const seen=new Set(),ready=[],held=[];
 for(const x of records){
  const pair=x?.country+":"+x?.language;
  const id=pair+":"+x?.slug;
  const checks=x?.evidence;
  let reason=!pairs.has(pair)?"edition-not-registered":!/^([a-z0-9]+-)*[a-z0-9]+$/.test(x?.slug||"")?"invalid-slug":seen.has(id)?"duplicate":x.editorial_verified!==true||checks?.factCheck!=="passed"||checks?.originality!=="passed"||checks?.languageCheck!=="passed"?"editorial-checks-required":typeof x.title!=="string"||x.title.trim().length<18||typeof x.body!=="string"||x.body.trim().split(/\s+/).length<90?"incomplete-article":!Array.isArray(x.sources)||x.sources.length<2?"sources-required":x.media&&x.media.rightsVerified!==true?"image-rights-required":null;
  if(reason){held.push({id,reason});continue}
  seen.add(id);ready.push({id,digest:key(x),agent:"desk-"+x.country,country:x.country,language:x.language,slug:x.slug,priority:registry.jobs.find(j=>j.id===pair).priority,state:"ready-for-existing-publisher",verifiedPublic:false});
 }
 return {ready:ready.sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id)),held};
}
if(process.argv[2]){
 const output=process.argv[3];if(!output)throw Error("Private output path required");
 const path=resolve(output);if(path.includes("/apps/portal/")||path.endsWith("/apps/portal"))throw Error("Do not expose private queue as public assets");
 const result=plan(JSON.parse(await readFile(process.argv[2],"utf8")));
 await mkdir(dirname(path),{recursive:true});await writeFile(path+".tmp",JSON.stringify(result,null,2),{mode:0o600});await rename(path+".tmp",path);
 console.log(JSON.stringify({ready:result.ready.length,held:result.held.length,published:0,mode:"planning-only"}));
}
