import app from './index-portal-final-v13.js';
import {
  handlePublicOperations,
  handlePublicOperationsAdmin,
  isPublicOperationsPath,
  isPublicOperationsAdminPath,
  runPublicOperationsCycle,
  VERSION as PUBLIC_OPERATIONS_VERSION
} from './public-operations-v1.js';
import {
  handleEnterpriseProjectApi,
  isEnterpriseProjectApi,
  runEnterpriseProjectCycle,
  VERSION as ENTERPRISE_PROJECTS_VERSION
} from './enterprise-project-operations-v1.js';
import {
  handleNewsMarketIntelligenceApi,
  isNewsMarketIntelligenceApi,
  runNewsMarketIntelligence,
  VERSION as MARKET_INTELLIGENCE_VERSION
} from './news-market-intelligence-v1.js';
import {
  handleMailStudioAdapter,
  VERSION as MAIL_STUDIO_ADAPTER_VERSION
} from './mail-studio-adapter-v1.js';

const VERSION=`GNK_ASG_UNIFIED_AUTH_V22_20260706_MAIL_STUDIO_ADAPTER_${PUBLIC_OPERATIONS_VERSION}_${ENTERPRISE_PROJECTS_VERSION}_${MARKET_INTELLIGENCE_VERSION}_${MAIL_STUDIO_ADAPTER_VERSION}`;
const COOKIE='gnk_asg_admin_session';
const MAX_AGE=43200;
const LOGIN='/admin-login';
/* Stranice (`/admin-login/`, nadzorna ploča AHD) zovu `/api/operator-session-login`
   i `/api/operator-session-logout`, a kanonske rute su `/api/operator-session/login`
   i `/operator/session/logout`. Bez aliasa je prijava kroz obrazac uvijek dobivala
   401 iz čuvara `/api/operator-` (traži već postojeću sesiju), pa se nitko nije
   mogao prijaviti na stranici. Aliasi idu kroz isti `login()` s provjerom tokena. */
const LOGIN_PATHS=new Set(['/api/operator-session/login','/api/operator-session-login']);
const LOGOUT_PATHS=new Set(['/operator/session/logout','/api/operator-session-logout']);
const enc=new TextEncoder();

const PUBLIC_UI=['/the-code','/media-application','/public-operations','/media-kit'];
const UI=[
  '/admin-center','/operator-dashboard','/operator-mobile','/mail-studio','/mail-studio-pro',
  '/auto-editor','/news-admin','/pdf-publisher','/social-share','/wa-center','/review',
  '/media-command-center','/media-registration-admin','/campaign-mailer','/email-status',
  '/enterprise','/mission-control','/editorial-operations','/registry-center','/deployment',
  '/mobile-admin','/seo','/design-review','/language-review','/strategy-performance','/entities'
];
const TOKEN_NAMES=new Set(['OPERATOR_TOKEN','GNK_ASG_OPERATOR_TOKEN','ADMIN_TOKEN','GNK_ASG_ADMIN_TOKEN','NEWS_PUBLISH_TOKEN','SECRET_TOKEN']);
const EXACT_API=new Set(['/api/index-media-config','/api/media-upload','/api/admin-asset-list','/api/publish-queue']);

const clean=value=>String(value||'').trim();
const pathOf=request=>new URL(request.url).pathname.replace(/\/+$/,'')||'/';
const matches=(path,prefixes)=>prefixes.some(prefix=>path===prefix||path.startsWith(prefix+'/'));
const isPublicUi=path=>matches(path,PUBLIC_UI);
const isUi=path=>matches(path,UI);
const isMailStudioApi=path=>path==='/api/admin-mail-send'||path.startsWith('/api/mail-center/')||path.startsWith('/api/mail-sync')||path.startsWith('/api/studio-message');
const isProtectedApi=path=>path==='/operator'||path.startsWith('/operator/')||
  path.startsWith('/api/operator-')||path.startsWith('/api/admin-')||
  path.startsWith('/api/mail-center/')||path.startsWith('/api/mail-sync')||
  path.startsWith('/api/studio-message')||path.startsWith('/api/news-admin')||
  path.startsWith('/api/pdf-publisher')||path.startsWith('/api/social-share')||
  path.startsWith('/api/wa-center')||path.startsWith('/api/media-command-center')||
  path.startsWith('/api/media-portal-admin')||path.startsWith('/api/media-registration-admin')||
  path.startsWith('/api/campaign-mailer')||path.startsWith('/api/editorial-operations')||
  path.startsWith('/api/registry-center')||path.startsWith('/api/deployment')||
  path.startsWith('/api/mobile-admin')||path.startsWith('/api/seo')||
  path.startsWith('/api/strategy-performance')||path.startsWith('/api/entities')||
  path.startsWith('/api/mission-control')||path.startsWith('/api/enterprise-projects')||
  path.startsWith('/api/news-market-intelligence')||EXACT_API.has(path);

function json(data,status=200,extra={}){return new Response(JSON.stringify(data,null,2),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-gnk-asg-auth-layer':VERSION,...extra}})}
function eq(a,b){a=String(a||'');b=String(b||'');let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0}
async function sha(value){const digest=await crypto.subtle.digest('SHA-256',enc.encode(String(value||'')));return[...new Uint8Array(digest)].map(item=>item.toString(16).padStart(2,'0')).join('')}
function b64(bytes){let value='';for(const item of new Uint8Array(bytes))value+=String.fromCharCode(item);return btoa(value).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'')}
async function mac(secret,value){const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(await crypto.subtle.sign('HMAC',key,enc.encode(value)))}
function rawSecrets(env){return[...TOKEN_NAMES].map(name=>clean(env[name])).filter(Boolean)}
async function material(env){const configuredHash=clean(env.OPERATOR_TOKEN_SHA256).toLowerCase();if(/^[a-f0-9]{64}$/.test(configuredHash))return{configured:true,hash:configuredHash,raw:rawSecrets(env)[0]||'',source:'sha256'};const raw=rawSecrets(env)[0]||'';return raw?{configured:true,hash:await sha(raw),raw,source:'raw'}:{configured:false,hash:'',raw:'',source:'none'}}
function requestToken(request){const authorization=request.headers.get('authorization')||'',match=authorization.match(/^Bearer\s+(.+)$/i);return clean((match&&match[1])||request.headers.get('x-operator-token')||request.headers.get('x-admin-token')||request.headers.get('x-gnk-asg-token'))}
function cookieValue(request){for(const part of (request.headers.get('cookie')||'').split(';')){const index=part.indexOf('=');if(index>0&&part.slice(0,index).trim()===COOKIE){try{return decodeURIComponent(part.slice(index+1).trim())}catch{return''}}}return''}
async function tokenOk(request,env){const token=requestToken(request),auth=await material(env);if(!token||!auth.configured)return{ok:false,auth};return{ok:auth.raw?eq(token,auth.raw):eq(await sha(token),auth.hash),auth}}
async function sessionOk(request,env){const auth=await material(env),value=cookieValue(request),dot=value.indexOf('.');if(!auth.configured||dot<1)return{ok:false,auth};const expires=Number(value.slice(0,dot)),signature=value.slice(dot+1);if(!Number.isFinite(expires)||expires<=Math.floor(Date.now()/1000))return{ok:false,auth};return{ok:eq(signature,await mac(auth.hash,`gnk-asg-admin:${expires}`)),auth}}
async function access(request,env){const direct=await tokenOk(request,env);if(direct.ok)return{ok:true,mode:'token',auth:direct.auth};const session=await sessionOk(request,env);if(session.ok)return{ok:true,mode:'session',auth:session.auth};return{ok:false,mode:null,auth:direct.auth.configured?direct.auth:session.auth}}
async function sessionCookie(auth){const expires=Math.floor(Date.now()/1000)+MAX_AGE,signature=await mac(auth.hash,`gnk-asg-admin:${expires}`);return`${COOKIE}=${encodeURIComponent(`${expires}.${signature}`)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`}
const clearCookie=()=>`${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
function safeNext(value,fallback='/admin-center/'){try{const candidate=clean(value||fallback);if(!candidate.startsWith('/')||candidate.startsWith('//'))return fallback;const url=new URL(candidate,'https://gnk-asg.hr'),path=url.pathname.replace(/\/+$/,'')||'/';return isUi(path)?url.pathname+url.search+url.hash:fallback}catch{return fallback}}
function esc(value){return String(value||'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))}
function loginPage(next,message='',status=401){const target=safeNext(next),error=message?`<p class="error">${esc(message)}</p>`:'',action=`${LOGIN}/?next=${encodeURIComponent(target)}`;return new Response(`<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>GNK ASG — Sigurna prijava</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 20% 0%,#173257,#020812 55%);color:#fff;font-family:Arial,sans-serif}.card{width:min(440px,90%);padding:28px;border:1px solid #d7aa3c;border-radius:20px;background:#07172a;box-shadow:0 28px 80px rgba(0,0,0,.55)}h1{margin:0 0 12px;color:#ffe08a}p{color:#cbd5e1;line-height:1.5}.error{color:#ffb4b4}input,button,a{width:100%;box-sizing:border-box;padding:14px;margin-top:10px;border-radius:10px}input{border:1px solid rgba(215,170,60,.55);background:#020812;color:#fff}button{border:0;background:#e6bd57;color:#07101d;font-weight:900;cursor:pointer}.back{display:block;text-align:center;color:#fff;text-decoration:none;border:1px solid rgba(215,170,60,.35)}</style></head><body><main class="card"><h1>GNK ASG sigurna prijava</h1><p>Unesite postojeći operatorski token. Nakon provjere otvara se sigurna HttpOnly sesija koja traje 12 sati.</p>${error}<form method="post" action="${esc(action)}"><input name="token" type="password" required autofocus autocomplete="current-password" placeholder="Operatorski token"><button type="submit">PRIJAVA</button></form><a class="back" href="/">Povratak na portal</a></main></body></html>`,{status,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-gnk-asg-auth-layer':VERSION}})}
async function submittedToken(request){const type=(request.headers.get('content-type')||'').toLowerCase();try{if(type.includes('application/json'))return clean((await request.json()).token);const form=await request.formData();return clean(form.get('token'))}catch{return''}}
async function login(request,env,next,jsonMode=false){const token=await submittedToken(request),auth=await material(env);if(!auth.configured)return jsonMode?json({ok:false,error:'auth_not_configured'},503):loginPage(next,'Operatorski secret nije konfiguriran.',503);const valid=Boolean(token&&(auth.raw?eq(token,auth.raw):eq(await sha(token),auth.hash)));if(!valid)return jsonMode?json({ok:false,error:'invalid_token'},401):loginPage(next,'Token nije valjan.',401);const cookie=await sessionCookie(auth);if(jsonMode)return json({ok:true,authenticated:true,mode:'session',expiresIn:MAX_AGE},200,{'set-cookie':cookie});return new Response(null,{status:303,headers:{location:safeNext(next),'cache-control':'no-store','set-cookie':cookie,'x-gnk-asg-auth-layer':VERSION}})}
function internalToken(auth){return`gnk-auth-v14-${auth.hash}`}
function patchedEnv(env,token){return new Proxy(env,{get(target,property,receiver){if(TOKEN_NAMES.has(String(property)))return token;return Reflect.get(target,property,receiver)}})}
function patchedRequest(request,token){const headers=new Headers(request.headers);headers.set('authorization',`Bearer ${token}`);headers.set('x-operator-token',token);headers.set('x-admin-token',token);headers.set('x-gnk-asg-token',token);return new Request(request,{headers})}
function stamp(response){const headers=new Headers(response.headers);headers.set('x-gnk-asg-auth-layer',VERSION);return new Response(response.body,{status:response.status,statusText:response.statusText,headers})}
async function patchProjectCenterResponse(request,response){if(pathOf(request)!=='/enterprise/project-center'||response.status!==200||!String(response.headers.get('content-type')||'').includes('text/html'))return response;const html=await response.text(),style='<link rel="stylesheet" href="/assets/project-command-center-runtime-v2.css?v=20260705">',script='<script src="/assets/project-command-center-v2.js?v=20260705" defer></script>';const next=html.includes('project-command-center-v2.js')?html:html.replace('</head>',`${style}</head>`).replace('</body>',`${script}</body>`);const headers=new Headers(response.headers);headers.delete('content-length');headers.delete('content-encoding');headers.set('cache-control','no-store');headers.set('x-gnk-project-center-runtime','2026-07-05.project-command-center.03');return new Response(next,{status:response.status,statusText:response.statusText,headers})}
async function forwardAuthenticated(request,env,ctx,auth){const token=internalToken(auth);const response=await app.fetch(patchedRequest(request,token),patchedEnv(env,token),ctx);return stamp(await patchProjectCenterResponse(request,response))}
async function versionResponse(request,env,ctx){const response=await app.fetch(request,env,ctx);try{const payload=await response.clone().json();return json({...payload,authLayer:VERSION,publicOperationsVersion:PUBLIC_OPERATIONS_VERSION,enterpriseProjectsVersion:ENTERPRISE_PROJECTS_VERSION,marketIntelligenceVersion:MARKET_INTELLIGENCE_VERSION,mailStudioAdapterVersion:MAIL_STUDIO_ADAPTER_VERSION,deployedEntryPoint:'src/index-unified-auth-v14.js',backendStatusEndpoint:'/api/operator-backend-status',adminLogin:LOGIN,adminSessionSeconds:MAX_AGE,publicUi:PUBLIC_UI,protectedUi:UI})}catch{return stamp(response)}}
function backendStatus(env){return{ok:true,authLayer:VERSION,worker:'gnk-asg-direct-operator',bindings:{kv:Boolean(env.GNK_ASG_KV||env.GNK_ASG_CONFIG_KV),d1:Boolean(env.GNK_ASG_D1),r2:Boolean(env.GNK_ASG_MEDIA_ASSETS),email:Boolean(env.EMAIL),ai:Boolean(env.AI),assets:Boolean(env.ASSETS?.fetch)},modules:{operator:true,mobileAdmin:true,mail:true,mailStudioAdapter:true,autoEditor:true,publishing:true,media:true,market:true,news:true,campaignMailer:true,publicOperations:true,governanceBoard:true,enterpriseProjects:true,operationalWorkforce:true,marketIntelligence:true},reviewSafety:{productionDeploy:false,bulkMail:false,automaticPublication:false,publicOperationsVersion:PUBLIC_OPERATIONS_VERSION,enterpriseProjectsVersion:ENTERPRISE_PROJECTS_VERSION,mailStudioAdapterVersion:MAIL_STUDIO_ADAPTER_VERSION},time:new Date().toISOString()}}
async function protectedModule(request,env,ctx,handler){const state=await access(request,env);if(!state.ok)return json({ok:false,error:'unauthorized',message:'Unesite valjani operatorski token.',configured:state.auth.configured},401);const token=internalToken(state.auth);return stamp(await handler(patchedRequest(request,token),patchedEnv(env,token),ctx))}
async function fetchHandler(request,env,ctx){const url=new URL(request.url),path=pathOf(request);if(isPublicOperationsPath(path))return handlePublicOperations(request,env);if(isPublicOperationsAdminPath(path))return protectedModule(request,env,ctx,(next,nextEnv)=>handlePublicOperationsAdmin(next,nextEnv));if(isEnterpriseProjectApi(path))return protectedModule(request,env,ctx,(next,nextEnv)=>handleEnterpriseProjectApi(next,nextEnv));if(isNewsMarketIntelligenceApi(path))return protectedModule(request,env,ctx,(next,nextEnv)=>handleNewsMarketIntelligenceApi(next,nextEnv));if(request.method==='GET'&&path==='/data/portal-version.json')return versionResponse(request,env,ctx);if(isPublicUi(path))return stamp(await app.fetch(request,env,ctx));if(path===LOGIN){const next=safeNext(url.searchParams.get('next'));if(request.method==='POST')return login(request,env,next,false);if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{allow:'GET, HEAD, POST','cache-control':'no-store'}});const state=await access(request,env);if(!state.ok)return loginPage(next);const headers={location:next,'cache-control':'no-store','x-gnk-asg-auth-layer':VERSION};if(state.mode==='token')headers['set-cookie']=await sessionCookie(state.auth);return new Response(null,{status:303,headers})}if(LOGOUT_PATHS.has(path))return new Response(null,{status:303,headers:{location:safeNext(url.searchParams.get('next'),'/'),'cache-control':'no-store','set-cookie':clearCookie(),'x-gnk-asg-auth-layer':VERSION}});if(LOGIN_PATHS.has(path)&&request.method==='POST')return login(request,env,'/admin-center/',true);if(path==='/api/operator-auth-check'){const state=await access(request,env),headers={};if(state.ok&&state.mode==='token')headers['set-cookie']=await sessionCookie(state.auth);return json({ok:state.ok,authenticated:state.ok,mode:state.mode,configured:state.auth.configured,authLayer:VERSION,expiresIn:state.ok?MAX_AGE:0},state.ok?200:401,headers)}if(isUi(path)&&request.method==='POST'&&(request.headers.get('content-type')||'').includes('application/x-www-form-urlencoded'))return login(request,env,url.pathname+url.search,false);if(isUi(path)||isProtectedApi(path)){const state=await access(request,env);if(!state.ok)return isUi(path)&&['GET','HEAD'].includes(request.method)?loginPage(url.pathname+url.search):json({ok:false,error:'unauthorized',message:'Unesite valjani operatorski token.',configured:state.auth.configured},401);if(path==='/api/operator-backend-status')return json(backendStatus(env));if(isMailStudioApi(path)){const token=internalToken(state.auth),mail=await handleMailStudioAdapter(patchedRequest(request,token),patchedEnv(env,token));if(mail)return stamp(mail)}return forwardAuthenticated(request,env,ctx,state.auth)}return stamp(await app.fetch(request,env,ctx))}
export default{fetch:fetchHandler,scheduled(event,env,ctx){const task=Promise.allSettled([runPublicOperationsCycle(env),runEnterpriseProjectCycle(env),runNewsMarketIntelligence(env),typeof app.scheduled==='function'?app.scheduled(event,env,ctx):Promise.resolve(null)]);if(ctx?.waitUntil){ctx.waitUntil(task);return}return task},async email(message,env,ctx){if(typeof app.email==='function')return app.email(message,env,ctx)}};
