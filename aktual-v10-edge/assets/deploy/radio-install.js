(() => {
 let offer
 let installed=false
 const selector='[data-install-offer]'
 const sync=()=>{
   const area=document.querySelector('#aktual-radio-install')
   if(!area)return
   if(installed||matchMedia('(display-mode: standalone)').matches||navigator.standalone){area.hidden=true;return}
   const button=area.querySelector(selector)
   if(button)button.hidden=!offer
 }
 window.addEventListener('beforeinstallprompt',event=>{
   if(typeof event.prompt!=='function')return
   event.preventDefault()
   offer=event
   sync()
 })
 window.addEventListener('appinstalled',()=>{installed=true;offer=undefined;sync()})
 document.addEventListener('DOMContentLoaded',sync,{once:true})
 document.addEventListener('click',async event=>{
   if(!event.target?.closest?.(selector)||!offer)return
   const current=offer;offer=undefined;sync()
   try{await current.prompt()}catch{}
 })
})()
;(() => {
 const home=location.pathname==='/aktual/'&&new URLSearchParams(location.search).get('radio')==='1'
 if(!home&&!/^\/aktual\/radioaktual\/?$/.test(location.pathname))return
 const button='button[aria-label="AKTUAL MEDIA RADIO"]'
 const expanded='button[aria-label="Pokreni radio"],button[aria-label="Zaustavi radio"]'
 let unwanted=false
 document.addEventListener('click',event=>{if(event.isTrusted&&event.target?.closest?.(button))unwanted=true},true)
 const tryOpen=(left)=>{
  if(unwanted||document.querySelector(expanded)||left===0)return
  document.querySelector(button)?.click()
  // Hydration may not yet be complete. Stop as soon as the existing player renders.
  setTimeout(()=>tryOpen(left-1),250)
 }
 const ready=()=>setTimeout(()=>tryOpen(6),450)
 if(document.readyState==='complete')ready()
 else window.addEventListener('load',ready,{once:true})
})()
;(() => {
 if(!/^\/aktual\/radioaktual\/?$/.test(location.pathname))return
 const target='/aktual/radioaktual/manifest.webmanifest'
 const icon='/aktual/deploy/radio-icon-180.png'
 const normalize=(rel,href)=>{
   const elements=Array.from(document.head.querySelectorAll('link[rel="'+rel+'"]'))
   if(!elements.length){const node=document.createElement('link');node.rel=rel;node.href=href;document.head.append(node);return}
   // Keep framework-owned nodes; after hydration every matching link must have the radio value.
   for(const node of elements)if(node.getAttribute('href')!==href)node.setAttribute('href',href)
 }
 const reconcile=()=>{normalize('manifest',target);normalize('apple-touch-icon',icon)}
 const afterHydrate=(remaining)=>{
  if(document.querySelector('button[aria-label="Pokreni radio"],button[aria-label="Zaustavi radio"]')){
   new MutationObserver(reconcile).observe(document.head,{childList:true,subtree:true,attributes:true,attributeFilter:['href']})
   setTimeout(reconcile,600);return
  }
  if(remaining>0)setTimeout(()=>afterHydrate(remaining-1),150)
 }
 if(document.readyState==='complete')afterHydrate(24)
 else window.addEventListener('load',()=>afterHydrate(24),{once:true})
})()
;(() => {
 if(!/^\/aktual\/radioaktual\/?$/.test(location.pathname)||typeof aktualRadioUi!=='string')return
 const insert=()=>{
  if(document.querySelector('#aktual-radio-install'))return
  const main=document.querySelector('main')
  if(!main)return
  const template=document.createElement('template')
  template.innerHTML=aktualRadioUi
  main.insertAdjacentElement('afterend',template.content.firstElementChild)
 }
 let pending
 const observer=new MutationObserver(()=>{
  if(!document.querySelector('#aktual-radio-install')&&!pending)pending=setTimeout(()=>{pending=undefined;insert()},25)
 })
 const start=(remaining=24)=>{
  if(!document.querySelector('button[aria-label="Pokreni radio"],button[aria-label="Zaustavi radio"]')){
   if(remaining>0)setTimeout(()=>start(remaining-1),150)
   return
  }
  setTimeout(()=>{insert();observer.observe(document.body,{childList:true,subtree:true});setTimeout(()=>observer.disconnect(),5000)},700)
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>start(),{once:true});else start()
})()
