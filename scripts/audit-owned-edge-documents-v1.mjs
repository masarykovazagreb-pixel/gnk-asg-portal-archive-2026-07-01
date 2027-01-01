// Exactly two reviewed, first-party edge-owned document routes.
// No path-prefix exemption, no query/fragment aliases and no redirects.
export const EDGE_DOCUMENTS=Object.freeze({
 '/aktual/':'gnk-asg-aktual-v10-isolated',
 '/aktual/arhiva/':'gnk-asg-aktual-v10-isolated'
});
const BASE='https://gnk-asg.hr', MAX=1048576;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export function reviewedEdgeHref(raw,sourceFile,verified){
 return sourceFile==='index.html'&&typeof raw==='string'&&own(EDGE_DOCUMENTS,raw)&&verified.has(raw);
}
async function boundedBody(response){
 const reader=response.body?.getReader();if(!reader)return '';
 let bytes=0,text='';const decoder=new TextDecoder();
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX)throw Error('response too large');text+=decoder.decode(value,{stream:true});}return text+decoder.decode();}
 finally{try{await reader.cancel();}catch{}}
}
function canonicalLinks(html){
 return [...html.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).filter(tag=>/\brel\s*=\s*["']canonical["']/i.test(tag)).map(tag=>tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1]);
}
export async function verifyEdgeDocuments(refs,fetcher=globalThis.fetch){
 const requested=[...new Set(refs)].filter(ref=>own(EDGE_DOCUMENTS,ref));
 const results=await Promise.all(requested.map(async route=>{
  try{
   const url=BASE+route,response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'text/html'}});
   const source=response.headers.get('x-aktual-source')||'';
   if(response.status!==200||response.url!==url||!/^text\/html(?:;|$)/i.test(response.headers.get('content-type')||'')||!/^([a-f0-9]{40})$/i.test(source))throw Error('route metadata not verified');
   const html=await boundedBody(response),canonical=canonicalLinks(html);
   if(canonical.length!==1||canonical[0]!==url)throw Error('canonical mismatch');
   return {route,owner:EDGE_DOCUMENTS[route],verified:true,status:200,source};
  }catch{return {route,owner:EDGE_DOCUMENTS[route],verified:false};}
 }));
 return {routes:new Set(results.filter(x=>x.verified).map(x=>x.route)),evidence:results};
}
