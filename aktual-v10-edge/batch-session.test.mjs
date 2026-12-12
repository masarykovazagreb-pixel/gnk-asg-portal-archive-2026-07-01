import {readFileSync} from 'node:fs'
import {generateKeyPairSync,sign,createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const code=readFileSync(new URL('./press.js',import.meta.url),'utf8')
const helpers=code.slice(code.indexOf('const bytes='),code.indexOf('const norm='))
const validator=code.slice(code.indexOf('export async function authorize'),code.indexOf('export class Press')).replace('export ','')
const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
const key=publicKey.export({format:'der',type:'spki'}).toString('base64')
const body=JSON.stringify({title:'Private test',action:'publish'})
const device={key,agent:true,batchOnly:true,session:true,until:Date.now()+60000,approved:[createHash('sha256').update(body).digest('hex')]}
const authorize=new Function('devices',helpers+validator+';return authorize')([device])
function request(data){
 const t=String(Date.now())
 const sig=sign('sha256',Buffer.from('aktual-v2\n'+t+'\n'+data),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')
 return new Request('https://example.org/',{method:'POST',body:data,headers:{'x-time':t,'x-device':key,'x-signature':sig}})
}
for(const agent of [true,false]){
 device.agent=agent
 assert(await authorize(request(body)))
 assert(await authorize(request('{"action":"status"}')))
 assert.equal(await authorize(request(body.replace('Private','Other'))),null)
 assert.equal(await authorize(request('{"action":"withdraw"}')),null)
}
device.until=0
assert.equal(await authorize(request(body)),null)
console.log('Scoped status, original, AI, modified input, withdrawal and expiry checks passed')
