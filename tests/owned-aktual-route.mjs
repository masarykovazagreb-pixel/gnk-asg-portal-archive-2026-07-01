import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const DIR=new URL('./fixtures/aktual-runtime-route/', import.meta.url);
const HOST='gnk-asg.hr', PATH='/aktual/', OWNER='gnk-asg-aktual-v10-isolated', URL_BASE='https://'+HOST;
const CORP='gnk-asg-direct-operator';
const DEPLOY_BLOB='fbec5fc55ec56435d2a0c2e15bef6a8085f893ef',CONFIG_BLOB='ed61d013e3ee9ad57076b61b6533ed58acd72bb7';
export function readEvidence() {
  return {meta:JSON.parse(readFileSync(new URL('manifest.json',DIR),'utf8')),bindings:readFileSync(new URL('routes.log',DIR),'utf8'),deploy:readFileSync(new URL('deploy.mjs.txt',DIR)),config:readFileSync(new URL('wrangler.json.txt',DIR))};
}
function blob(bytes){return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');}
export function validateEvidence({meta,bindings,deploy,config}) {
  assert.equal(meta.schema,1);
  assert.equal(meta.repository,'masarykovazagreb-pixel/gnk-asg-portal-archive-2026-07-01');
  assert.equal(meta.isolatedBranch,'isolated/aktual-v10-edge');
  assert.match(meta.isolatedCommit,/^[0-9a-f]{40}$/); assert.equal(meta.isolatedCommit,meta.bindingAudit.head);
  assert.equal(meta.repository,meta.bindingAudit.repository);
  assert.equal(meta.bindingAudit.inspection,'success'); assert.equal(meta.bindingAudit.postDeployRouteVerification,'success');
  assert.equal(meta.bindingAudit.workflowRun,50329156590); assert.equal(meta.bindingAudit.job,155251927246);
  assert.equal(meta.bindingAudit.postDeployJob,155252090756);
  assert.equal(meta.route,URL_BASE+PATH); assert.equal(meta.worker,OWNER);
  assert.equal(meta.blobs.deploymentCode,DEPLOY_BLOB); assert.equal(blob(deploy),DEPLOY_BLOB);
  assert.equal(meta.blobs.workerConfig,CONFIG_BLOB); assert.equal(blob(config),CONFIG_BLOB);
  assert.equal(JSON.parse(config).name,OWNER); assert.equal(JSON.parse(config).main,'worker.js');
  const code=deploy.toString('utf8');
  assert(code.includes("domain='gnk-asg.hr',patterns=[domain+'/aktual/*',domain+'/aktual/',domain+'/aktual']"));
  assert(code.includes("prior.some(r=>r.pattern===p&&r.script===name)")); assert(code.includes("active.some(r=>r.script===name&&r.pattern===pattern)"));
  const lines=bindings.trim().split('\n'), routes=new Map();
  for(const line of lines){
    const row=/^(\d{4}-\d{2}-\d{2}T[\d:.]+Z) (\S+) (\S+)$/.exec(line);assert(row,'invalid evidence line');
    assert(!routes.has(row[2]),'duplicate evidence'); routes.set(row[2],row[3]);
  }
  assert.equal(routes.size,4); assert.equal(routes.get(HOST+'/*'),CORP);
  for(const p of ['/aktual/','/aktual','/aktual/*'])assert.equal(routes.get(HOST+p),OWNER,'unexpected route binding');
  assert.equal(meta.observed.httpStatus,200);assert.equal(meta.observed.canonical,URL_BASE+PATH);
  assert.equal(meta.observed.mediaType,'text/html');assert(!/noindex/i.test(meta.observed.robots));
  assert.match(meta.observed.sourceMarker,/^[0-9a-f]{40}$/); assert.match(meta.observed.title,/^Aktual Media\s*\|/i);
  // No wildcard routes or fallback routing returned to callers, regardless of the owner inventory.
  return Object.freeze({host:HOST,path:PATH,worker:OWNER});
}
export function isOwnedRoute(rawHref,origin,verified){
  // Separate origin + exact unnormalized href: reject queries, escapes, different host, dot segments, hash, and spoofed origin.
  return origin===URL_BASE && rawHref===PATH && verified?.host===HOST && verified?.path===PATH && verified?.worker===OWNER;
}
