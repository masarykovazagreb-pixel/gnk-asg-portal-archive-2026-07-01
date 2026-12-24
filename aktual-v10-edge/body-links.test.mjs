import {renderBodyLinks as render} from './body-links.js'
import assert from 'node:assert/strict'
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const r=x=>render(x,escape), a=x=>`<a rel="noopener noreferrer" href="${escape(x)}">${escape(x)}</a>`
const cases=[
 ['plain text\n\n## heading','<p>plain text</p><p>## heading</p>'],
 ['https://example.org/a?x=a%2Bb&z=2#f','<p>'+a('https://example.org/a?x=a%2Bb&z=2#f')+'</p>'],
 ['Read https://example.org/a?item=foo. now','<p>Read '+a('https://example.org/a?item=foo.')+' now</p>'],
 ['Read (https://example.org/a?x=(foo)&lang=hr) now','<p>Read ('+a('https://example.org/a?x=(foo)&lang=hr')+') now</p>'],
 ['HTTP://example.org/ https://example.org/path','<p>'+a('HTTP://example.org/')+' '+a('https://example.org/path')+'</p>'],
 ['https://example.org/\" onclick=\"alert(1)','<p>'+a('https://example.org/')+'&quot; onclick=&quot;alert(1)</p>'],
 ['<script>alert(1)</script> javascript:alert(1) data:text/html,hi','<p>&lt;script&gt;alert(1)&lt;/script&gt; javascript:alert(1) data:text/html,hi</p>'],
 ['http://trusted.example@evil.example/ https://example.org\\@evil.example/','<p>http://trusted.example@evil.example/ https://example.org\\@evil.example/</p>'],
 ['`https://example.org/code` and https://example.org/prose','<p>`https://example.org/code` and '+a('https://example.org/prose')+'</p>'],
 ['```js\nhttps://example.org/code\n```\nhttps://example.org/ok','<p>```js</p><p>https://example.org/code</p><p>```</p><p>'+a('https://example.org/ok')+'</p>'],
 ['~~~\nhttps://example.org/code\n~~~\n    https://example.org/indented','<p>~~~</p><p>https://example.org/code</p><p>~~~</p><p>    https://example.org/indented</p>'],
 ['mailto:a@example.org /https://example.org javascript:https://example.org','<p>mailto:a@example.org /https://example.org javascript:https://example.org</p>'],
 ['https://example.org/?x=%22%3E%3Cscript%3E&x=2','<p>'+a('https://example.org/?x=%22%3E%3Cscript%3E&x=2')+'</p>']
]
for(const [input,want] of cases)assert.equal(r(input),want,input)
const ids=['synthwave-energy','usa-rock','usa-hits','lofi-lounge','usa-country-roots','usa-jazz-soul']
for(const id of ids){const url='https://gnk-asg.hr/radio/player/?lang=hr&station='+id;assert.equal(r('Poslušajte naš radio:\n'+url),'<p>Poslušajte naš radio:</p><p>'+a(url)+'</p>')}
console.log('PASS',cases.length,'security/content cases +',ids.length,'station destinations')
