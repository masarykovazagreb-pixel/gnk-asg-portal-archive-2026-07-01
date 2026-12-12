import assert from 'node:assert/strict'
const sha=/^[a-f0-9]{40}$/
const versionId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const message=/^Aktual V10 ([a-f0-9]{40})$/
export function soleVersion(versions){
 assert(Array.isArray(versions)&&versions.length===1&&versions[0].percentage===100,'Expected single live Worker version')
 const id=versions[0].version_id
 assert(versionId.test(id),'Cloudflare version ID missing')
 return id
}
export function stampedSha(version,id){
 assert(version&&version.id===id,'Unexpected Cloudflare version metadata')
 const match=version.annotations?.['workers/message']?.match(message)
 assert(match,'Missing exact V10 release stamp')
 return match[1]
}
export function validateBaseline({base,current,branchTip,checkout,firstParents,changed}){
 assert(sha.test(current)&&branchTip===current&&checkout===current,'V10 branch advanced or wrong checkout')
 assert(sha.test(base)&&base!==current&&firstParents.includes(base),'Live release is not a prior first-parent V10 commit')
 const edge=path=>path.startsWith('aktual-v10-edge/')||path==='.github/workflows/aktual-v10.yml'
 const sync=path=>path.startsWith('aktual-sync/')||path==='.github/workflows/aktual-sync.yml'
 assert(changed.some(edge)&&changed.every(path=>edge(path)||sync(path)),'Unexpected changes outside V10 or no edge change')
}

export function parseBranchTip(text,ref){
 const [id,found,...other]=text.split('\t')
 assert(sha.test(id)&&found===ref&&!other.length,'Unable to confirm latest V10 branch')
 return id
}
