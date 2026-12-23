import test from 'node:test';
import assert from 'node:assert/strict';
import { auditFailureCategory, summarizeAuditFailures, fullAuditReport } from './lib/editorial-audit-report-v1.mjs';

test('classification reflects the failure, not a keyword in the path', () => {
  assert.equal(auditFailureCategory('/komentari/image-cover/: registry publishedAt is missing for a published route.'),'publication-date');
  assert.equal(auditFailureCategory('/komentari/schema/: primary generated image is not a readable WebP.'),'image');
  assert.equal(auditFailureCategory('/komentari/x/: BreadcrumbList JSON-LD is missing.'),'structured-data');
  assert.equal(auditFailureCategory('apps/portal/gnk-aktual/index.html: required static newsroom navigation link missing: /objave/.'),'navigation');
  assert.equal(auditFailureCategory('/objave/x/: registry in_sitemap is false; do not mark a published route as sitemap-covered until validated.'),'sitemap');
});

test('all 914 failures counted and full report retains every entry, including repeats', () => {
  const failures = Array.from({length:914}, (_,i) => '/komentari/route-'+(i%200)+'/: '+(i%2?'primary generated image is not a readable WebP.':'registry publishedAt is missing for a published route.'));
  const warnings = Array.from({length:107}, (_,i)=>'warning '+i);
  const breakdown = summarizeAuditFailures(failures);
  assert.equal(breakdown.total,914);
  assert.equal(breakdown.affectedPaths,200);
  assert.equal(breakdown.groups.reduce((n,g)=>n+g.count,0),914);
  assert.deepEqual(breakdown.groups.map(g=>g.count),[457,457]);
  const summary={errors:914, failureBreakdown:breakdown, warnings:107, failures:failures.slice(0,250), omittedFailures:664, omittedWarnings:7};
  const full=fullAuditReport(summary,failures,warnings);
  assert.deepEqual(full.failures,failures);
  assert.deepEqual(full.warnings,warnings);
  assert.equal(full.omittedFailures,0);
  assert.equal(full.omittedWarnings,0);
  assert.equal(full.errors,914);
  assert.equal(summary.failures.length,250);
});
test('unclassified/global failures, empty inputs and duplicate path counts are not lost', () => {
  assert.deepEqual(summarizeAuditFailures([]),{total:0,affectedPaths:0,groups:[]});
  const result=summarizeAuditFailures(['Not classified','/a/: canonical mismatch','/a/: canonical mismatch','/a/: WebP invalid']);
  assert.equal(result.total,4);
  assert.equal(result.affectedPaths,1);
  assert.equal(result.groups.find(x=>x.category==='other').count,1);
  assert.equal(result.groups.find(x=>x.category==='canonical').affectedPaths,1);
});

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

test('CLI keeps failing gate and emits complete report without overwriting existing files', () => {
 const root=mkdtempSync(join(tmpdir(),'editorial-report-test-'));
 try {
  const portal=join(root,'apps','portal'); mkdirSync(join(portal,'data'),{recursive:true});
  const items=Array.from({length:300},(_,i)=>({path:'/komentari/qa-fixture-'+i+'/',status:'published',type:'komentar',language:'hr'}));
  writeFileSync(join(portal,'data','editorial-registry.json'),JSON.stringify({items}));
  writeFileSync(join(portal,'data','editorial-image-manifest.json'),'{"total":0,"items":[]}');
  writeFileSync(join(portal,'editorial-sitemap.xml'),'<urlset/>');
  const script=fileURLToPath(new URL('./audit-editorial-publication-completeness-v1.mjs',import.meta.url));
  const run=(args=[])=>spawnSync(process.execPath,[script,...args],{cwd:root,encoding:'utf8'});
  const compact=run(), target=join(root,'full-report.json'), complete=run(['--report-file',target]);
  assert.equal(compact.status,1); assert.equal(complete.status,1);
  const a=JSON.parse(compact.stdout), b=JSON.parse(complete.stdout), raw=readFileSync(target,'utf8'), full=JSON.parse(raw);
  assert.deepEqual(a,b); assert(a.errors>250);
  assert.equal(a.errors,full.failures.length); assert.deepEqual(a.failures,full.failures.slice(0,250));
  assert.equal(a.omittedFailures,a.errors-250); assert.equal(full.omittedFailures,0);
  assert.equal(run(['--report-file',target]).status,1); assert.equal(readFileSync(target,'utf8'),raw);
 } finally { rmSync(root,{recursive:true,force:true}); }
});
