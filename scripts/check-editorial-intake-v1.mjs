import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { preflightContentQueue, readDeskCover } from './content-queue-preflight-v1.mjs';

const queue='content/factory-queue/queue.json';
const inputs='content/factory-queue/';
const fail=(msg)=>{throw new Error(msg);};
const sha=v=>/^[a-f0-9]{40}$/.test(v||'');
const slug=v=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v||'');
const sections=new Set(['objave','analize','komentari','kolumne']);
function dateValid(value){
  if(typeof value!=='string'||!/^20\d\d-\d\d-\d\d$/.test(value))return false;
  const d=new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function checkEditorialIntake({root=process.cwd(),base,head='HEAD'}){
  if(!sha(base)||!(head==='HEAD'||sha(head)))fail('Provide the exact production base and candidate commit.');
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:12*1024*1024});
  if(git('rev-parse',head).trim()!==git('rev-parse','HEAD').trim())fail('Check out the exact candidate before validating.');
  if(git('status','--porcelain','--untracked-files=all').trim())fail('Candidate tree must be clean.');
  try{git('merge-base','--is-ancestor',base,head);}catch{fail('Exact base is not in the candidate checkout.');}
  const entries=git('diff','--name-status','--no-renames','-z',base,head).split('\0');
  if(entries.pop()!==''||entries.length%2)fail('Invalid Git change list.');
  const changes=new Map();
  for(let i=0;i<entries.length;i+=2){
    const [status,file]=entries.slice(i,i+2);
    if(changes.has(file)||!(file===queue&&status==='M'||file.startsWith(inputs)&&status==='A'))fail('Mixed or destructive change: use the normal portal review.');
    changes.set(file,status);
  }
  if(changes.get(queue)!=='M')fail('No append-only editorial queue change.');
  const old=JSON.parse(git('show',base+':'+queue));
  const next=JSON.parse(fs.readFileSync(path.join(root,queue),'utf8'));
  if(!Array.isArray(old.items)||!Array.isArray(next.items)||!Array.isArray(old.skipped)||!Array.isArray(next.skipped)
    ||!isDeepStrictEqual({...old,items:[]},{...next,items:[]})
    ||!isDeepStrictEqual(old.items,next.items.slice(0,old.items.length)))fail('Existing queue entries, releases and holds must not be changed.');
  const rows=next.items.slice(old.items.length);
  if(!rows.length||rows.length>150)fail('The intake must add 1–150 articles.');
  const expected=new Set([queue]), ids=new Set();
  for(const row of rows){
    if(!row||!/^DESK-(?:ARCHIVE-)?[a-f0-9]{20}$/.test(row.id)||ids.has(row.id)||!sections.has(row.category)
      ||!slug(row.slug)||!dateValid(row.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time||'')
      ||typeof row.title!=='string'||!row.title.trim())fail('Invalid newsroom queue entry.');
    ids.add(row.id);
    const source=inputs+row.category+'/'+row.slug+'.html';
    if(changes.get(source)!=='A'||expected.has(source))fail('Every article must have one unique new source file.');
    const sourcePath=path.join(root,source);
    if(!fs.lstatSync(sourcePath).isFile())fail('Article source must be a regular file.');
    expected.add(source);
    const cover=readDeskCover(root,fs.readFileSync(sourcePath,'utf8'));
    if(!cover)fail('Every newsroom intake must carry a validated cover.');
    const coverFile=inputs+'assets/desk/'+path.basename(cover.target);
    if(changes.has(coverFile)){
      if(!fs.lstatSync(path.join(root,coverFile)).isFile())fail('Cover source must be a regular file.');
      expected.add(coverFile);
    }else if(!fs.existsSync(path.join(root,cover.target)))fail('Cover missing from both intake and public assets.');
  }
  if(expected.size!==changes.size||[...changes.keys()].some(file=>!expected.has(file)))fail('The batch contains files unrelated to the new articles.');
  const report=preflightContentQueue({root,intakeIds:ids});
  if(!report.ok||report.checked.length!==rows.length)fail('Editorial preflight failed: '+report.errors.join('; '));
  return {ok:true, scope:'editorial-only',articles:report.checked.map(x=>x.route),retainedQueueItems:old.items.length,deploy:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(JSON.stringify(checkEditorialIntake({base:process.argv[2],head:process.argv[3]||'HEAD'}),null,2));}
  catch(err){console.error(err.message);process.exitCode=1;}
}
