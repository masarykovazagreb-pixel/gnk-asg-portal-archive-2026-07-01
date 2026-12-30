import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {entityGraph, ORG_ASG, ORG_DINAMO, ORG_AKTUAL, PERSON} from './lib/entity-graph-v1.mjs';
import {canonicalHostRedirect} from '../workers/gnk-asg-direct-operator/src/canonical-host-redirect-v1.js';

const redirects=await readFile('apps/portal/_redirects','utf8');
assert.doesNotMatch(redirects,/^https?:\/\//m,'static redirect sources must be relative');
assert.match(redirects,/^\/visual-index\/\?lang=en \/en\/visual-index\/ 301$/m);

for(const method of ['GET','POST']){
  const response=canonicalHostRedirect(new Request('http://www.gnk-asg.hr/visual-index/?lang=en',{method}));
  assert.equal(response.status,308);
  assert.equal(response.headers.get('location'),'https://gnk-asg.hr/visual-index/?lang=en');
}

assert.equal(canonicalHostRedirect(new Request('https://gnk-asg.hr/contact/')),null);

console.log('Canonical www to non-www Worker redirect: PASS');

const legacy='/pojasnjenje-gnk-asg-i-gnk-dinamo-ltd';
for (const method of ['GET','HEAD']) for (const host of ['gnk-asg.hr','www.gnk-asg.hr']) for (const slash of ['', '/']) {
  const r=canonicalHostRedirect(new Request(`https://${host}${legacy}${slash}?ref=x`,{method}));
  assert.equal(r.status,301);
  assert.equal(r.headers.get('location'),'https://gnk-asg.hr/usa/?ref=x');
}
for (const pathname of ['/usa/','/contact/',legacy+'/other']) {
  assert.equal(canonicalHostRedirect(new Request('https://gnk-asg.hr'+pathname)),null);
}
assert.equal(canonicalHostRedirect(new Request('https://gnk-asg.hr'+legacy+'/',{method:'POST'})),null);
assert.equal(canonicalHostRedirect(new Request('https://operator.gnk-asg.hr'+legacy+'/')),null);

const target='https://gnk-asg.hr/usa/';
const stableIds=['https://gnk-asg.hr/#gnk-asg','https://gnk-asg.hr/#gnk-dinamo-ltd','https://gnk-asg.hr/gnk-aktual/#aktual-media','https://gnk-asg.hr/#nermin-sefic'];
assert.deepEqual([ORG_ASG, ORG_DINAMO, ORG_AKTUAL, PERSON],stableIds);
function verifyGraph(graph) {
  assert.deepEqual(graph['@graph'].map(node=>node['@id']),stableIds);
  const dinamo=graph['@graph'].find(node=>node['@id']===ORG_DINAMO);
  assert.equal(dinamo.url,target);
  assert.equal(dinamo.subjectOf,undefined);
  assert.doesNotMatch(JSON.stringify(graph),new RegExp(legacy));
}
for (const compact of [false,true]) verifyGraph(entityGraph({compact}));
for (const file of ["apps/portal/index.html","apps/portal/en/index.html","apps/portal/usa/index.html","apps/portal/nermin-sefic/index.html","apps/portal/en/nermin-sefic/index.html","apps/portal/autorske-objave/index.html","apps/portal/gnk-aktual/index.html","apps/portal/group-network/index.html"]) {
  const html=await readFile(file,'utf8');
  const match=html.match(/<script type="application\/ld\+json" id="network-entity-v1">([\s\S]*?)<\/script>/);
  assert.ok(match,file);
  verifyGraph(JSON.parse(match[1]));
  assert.doesNotMatch(html,new RegExp(legacy),file);
}
console.log('Entity legacy route + stable IDs + 8 targeted static graph markers: PASS');
