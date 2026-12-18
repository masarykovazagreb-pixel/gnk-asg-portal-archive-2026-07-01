import app,{VERSION as BASE_VERSION} from './index-unified-auth-v23.js';
import {canonicalHostRedirect} from './canonical-host-redirect-v1.js';
import {handleDigitalWorkforce,ensureEditorDeskSchema,VERSION as DIGITAL_WORKFORCE_VERSION} from './digital-workforce-api-v1.js';
import {handleDigitalWorkforcePublicRead,VERSION as PUBLIC_READ_VERSION} from './digital-workforce-public-read-v1.js';
import {applyPortalVisualRedesign,VERSION as PORTAL_VISUAL_VERSION} from './sitewide-visual-redesign-v1.js';
export const VERSION=`GNK_ASG_DIGITAL_WORKFORCE_WRAPPER_V4_20260809_PRODUCTION_V38_PUBLIC_READ_${PUBLIC_READ_VERSION}_${DIGITAL_WORKFORCE_VERSION}_${BASE_VERSION}`;
const MENU_AUGMENT='/assets/public-digital-workforce-menu-v1.js?v=20261012-language-routes-v1';
const WORKFORCE_SUITE_ASSET='/assets/digital-workforce-suite-v1.js?v=20261012-runtime-health-status-v1';
const STATE_PATH='/api/public/digital-workforce/state';
const HEALTH_PATH='/api/public/digital-workforce/health';
// Google Search Console ownership file. Static assets answer the .html address with a 307
// redirect to the extensionless path, and the ownership check does not follow that redirect,
// so the Worker answers this one path itself with 200 and the exact expected line.
const GOOGLE_VERIFICATION_PATH='/google3f31d1251c985c15.html';
const GOOGLE_VERIFICATION_BODY='google-site-verification: google3f31d1251c985c15.html\n';
function googleVerificationResponse(request){
 const url=new URL(request.url);
 if(url.pathname!==GOOGLE_VERIFICATION_PATH)return null;
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method Not Allowed',{status:405,headers:{allow:'GET, HEAD'}});
 return new Response(request.method==='HEAD'?null:GOOGLE_VERIFICATION_BODY,{status:200,headers:{'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=3600','x-content-type-options':'nosniff','x-gnk-google-verification':'file-v1'}});
}
async function inject(request,response){
 if(request.method!=='GET'||response.status!==200)return response;
 const type=String(response.headers.get('content-type')||'').toLowerCase();
 if(!type.includes('text/html'))return response;
 try{
  const sourceHtml=await response.clone().text();
  let html=applyPortalVisualRedesign(sourceHtml,new URL(request.url).pathname);
  const visualApplied=html!==sourceHtml;
  let suiteScriptInserted=false;
  html=html.replace(/<script\b[^>]*digital-workforce-suite-v1\.js[^>]*>\s*<\/script>/gi,()=>{
   if(suiteScriptInserted)return '';
   suiteScriptInserted=true;
   return `<script defer src="${WORKFORCE_SUITE_ASSET}"></script>`;
  });
  html=html.replace(/<script\b[^>]*public-digital-workforce-menu-v1\.js[^>]*>\s*<\/script>/gi,'');
  const menuScript=`<script defer src="${MENU_AUGMENT}"></script>`;
  html=/<\/body\s*>/i.test(html)?html.replace(/<\/body\s*>/i,`${menuScript}</body>`):`${html}${menuScript}`;
  const h=new Headers(response.headers);
  h.delete('content-length');
  h.delete('content-encoding');
  h.delete('etag');
  h.delete('content-md5');
  h.set('content-type','text/html; charset=utf-8');
  if(visualApplied)h.set('x-gnk-portal-visual',PORTAL_VISUAL_VERSION);
  return new Response(html,{status:response.status,statusText:response.statusText,headers:h});
 }catch{return response}
}
async function enrichStateWithRuntimeHealth(request,response,env,ctx){if(request.method!=='GET'||new URL(request.url).pathname.replace(/\/+$/,'')!==STATE_PATH||response.status!==200)return response;const type=String(response.headers.get('content-type')||'').toLowerCase();if(!type.includes('application/json'))return response;try{const state=await response.clone().json();const healthUrl=new URL(HEALTH_PATH,request.url);const healthRequest=new Request(healthUrl,{method:'GET',headers:request.headers,redirect:'manual'});const healthResponse=await handleDigitalWorkforce(healthRequest,env,ctx,app);const health=healthResponse?await healthResponse.clone().json().catch(()=>null):null;const payload={...state,telemetryMode:'hybrid-model-plus-runtime-health',modelStateSemantics:{status:'simulated-model-state',lastRun:'generated-at-request-time-not-runtime-evidence'},runtimeHealth:{verified:Boolean(healthResponse?.ok&&health?.ok===true),httpStatus:healthResponse?.status??null,status:health?.status??'unknown',checks:health?.checks??null,version:health?.version??null,endpoint:HEALTH_PATH}};const h=new Headers(response.headers);h.delete('content-length');h.delete('content-encoding');h.set('content-type','application/json; charset=utf-8');h.set('x-gnk-workforce-telemetry-mode','hybrid-model-plus-runtime-health');return new Response(JSON.stringify(payload,null,2),{status:response.status,statusText:response.statusText,headers:h})}catch{return response}}
function stamp(response){const h=new Headers(response.headers);h.set('x-gnk-active-entrypoint','src/index-digital-workforce-v1.js');h.set('x-gnk-base-runtime','src/index-unified-auth-v23.js');h.set('x-gnk-digital-workforce-wrapper','src/index-digital-workforce-v1.js');h.set('x-gnk-digital-workforce',DIGITAL_WORKFORCE_VERSION);h.set('x-gnk-digital-workforce-public-read',PUBLIC_READ_VERSION);return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h})}
export default{async fetch(request,env,ctx){const verification=googleVerificationResponse(request);if(verification)return verification;const canonical=canonicalHostRedirect(request);if(canonical)return canonical;const modelRead=handleDigitalWorkforcePublicRead(request);const result=modelRead||await handleDigitalWorkforce(request,env,ctx,app);const base=result||await app.fetch(request,env,ctx);const truthful=await enrichStateWithRuntimeHealth(request,base,env,ctx);return stamp(await inject(request,truthful))},scheduled(event,env,ctx){const provision=ensureEditorDeskSchema(env).catch(()=>false);if(ctx&&typeof ctx.waitUntil==='function')ctx.waitUntil(provision);const base=typeof app.scheduled==='function'?app.scheduled(event,env,ctx):undefined;return base},email(message,env,ctx){if(typeof app.email==='function')return app.email(message,env,ctx)}};
