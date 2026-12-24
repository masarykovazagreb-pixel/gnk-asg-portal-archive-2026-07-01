// Render existing plain-text body safely. Only explicit HTTP(S) tokens become links.
// Never rewrite a destination with URL.href, decode query strings, or inject HTML.
function linkProse(text, escape) {
 const pattern=/(?<![\p{L}\p{N}_@:/=.-])https?:\/\/[^\s<>"'`]+/giu
 let html='',last=0
 for(const match of text.matchAll(pattern)){
  let raw=match[0],tail=''
  // A closing wrapper is punctuation only if the matching opening wrapper is
  // immediately beside this URL and the URL itself has no unmatched opener.
  const previous=text[match.index-1]
  if(previous==='('&&raw.endsWith(')')&&((raw.match(/\(/g)||[]).length<(raw.match(/\)/g)||[]).length)){tail=')';raw=raw.slice(0,-1)}
  if(previous==='['&&raw.endsWith(']')&&((raw.match(/\[/g)||[]).length<(raw.match(/\]/g)||[]).length)){tail=']';raw=raw.slice(0,-1)}
  html+=escape(text.slice(last,match.index))
  let valid=false
  try{const u=new URL(raw);valid=/^https?:\/\//i.test(raw)&&['http:','https:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password&&!/[\\\x00-\x1f\x7f]/.test(raw)}catch{}
  html+=valid?'<a rel="noopener noreferrer" href="'+escape(raw)+'">'+escape(raw)+'</a>'+escape(tail):escape(match[0])
  last=match.index+match[0].length
 }
 return html+escape(text.slice(last))
}
function inlineProse(text,escape){
 // Preserve backtick code spans as literal text, including an unmatched opener.
 let out='',last=0,open=null
 for(const m of text.matchAll(/`+/g)){
  if(!open){out+=linkProse(text.slice(last,m.index),escape);open=m;last=m.index}
  else if(open[0].length===m[0].length){const end=m.index+m[0].length;out+=escape(text.slice(last,end));last=end;open=null}
 }
 return out+(open?escape(text.slice(last)):linkProse(text.slice(last),escape))
}
export function renderBodyLinks(body,escape){
 let fence=null
 return body.split(/\n+/).map(line=>{
  const m=line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
  if(fence){if(m&&m[1][0]===fence[0]&&m[1].length>=fence.length&&!m[2].trim())fence=null;return '<p>'+escape(line)+'</p>'}
  if(m){fence=m[1];return '<p>'+escape(line)+'</p>'}
  if(/^(?: {4}|\t)/.test(line))return '<p>'+escape(line)+'</p>'
  return '<p>'+inlineProse(line,escape)+'</p>'
 }).join('')
}
