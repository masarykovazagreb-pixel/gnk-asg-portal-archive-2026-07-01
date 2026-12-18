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
 const ready=()=>setTimeout(()=>tryOpen(8),100)
 if(document.readyState==='complete')ready()
 else window.addEventListener('load',ready,{once:true})
})()
