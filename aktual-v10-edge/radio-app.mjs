export const route='/aktual/radioaktual'
export const manifestPath=route+'/manifest.webmanifest'
export const radioManifest={id:route,name:'Aktual Radio',short_name:'Aktual Radio',lang:'hr',start_url:route,scope:route,display:'standalone',background_color:'#101014',theme_color:'#b41529',icons:[192,512].map(size=>({src:'/aktual/deploy/radio-icon-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:'any'}))}
const links=[
['/aktual/','Naslovnica','Home'],
['/aktual/?country=hrvatska','Hrvatska','Croatia'],
['/aktual/svijet','Svijet','World'],
['/aktual/sport','Sport','Sports'],
['/aktual/izdanja/','Sva izdanja','Editions'],
[route,'Slušaj Aktual Radio','Listen to Aktual Radio']
]
export const nav=(en=false)=>'<nav aria-label="'+(en?'Aktual Media quick menu':'Brzi izbornik Aktual Media')+'" data-aktual-radio-menu><ul>'+links.map(([href,hr,eng])=>'<li><a href="'+href+'">'+(en?eng:hr)+'</a></li>').join('')+'</ul></nav>'
export const ui=(en=false)=>'<section id="aktual-radio-install" aria-labelledby="radio-install-heading" style="border:1px solid #d36a76;padding:1rem;margin:1.5rem 0;border-radius:1rem;background:#23191e;color:#fff">'+
'<h2 id="radio-install-heading">'+(en?'Add Aktual Radio to your Home Screen':'Dodaj Aktual Radio na početni zaslon')+'</h2>'+
'<button type="button" data-install-offer hidden style="padding:.65rem 1rem;margin:.5rem 0;background:#ffdd73;color:#201400;border-radius:.5rem;font-weight:bold">'+(en?'Install Aktual Radio':'Instaliraj Aktual Radio')+'</button>'+
'<p><strong>iPhone / Safari:</strong> '+(en?'Share → Add to Home Screen → turn on Open as Web App if offered → Add.':'Dijeli → Dodaj na početni zaslon → uključi Otvori kao web-aplikaciju ako je ponuđeno → Dodaj.')+'</p>'+
'<p><strong>Android:</strong> '+(en?'Tap Install Aktual Radio if offered. Otherwise, open the Chrome menu ⋮ and choose Add to Home Screen or Install app.':'Dodirni Instaliraj Aktual Radio ako je ponuđeno. Inače u izborniku Chromea ⋮ odaberi Dodaj na početni zaslon ili Instaliraj aplikaciju.')+'</p>'+
'<p>'+ (en?'The icon opens this radio directly. Live streams require an internet connection.':'Ikona otvara ovaj radio. Za slušanje uživo potrebna je internetska veza.')+'</p>'+
'<p><a style="color:#ffdc72" lang="'+(en?'hr':'en')+'" href="'+route+(en?'':'?lang=en')+'">'+(en?'Upute na hrvatskom':'Instructions in English')+'</a></p>'+nav(en)+'</section>'
export const promoTarget='https://gnk-asg.hr'+route
export const isRadioPromo=a=>a?.portal==='GNK Aktual'&&['Kultura','Glazba'].includes(a.section)&&a.sources?.includes(promoTarget)&&a.tags?.includes('#AktualRadioPromo')
export const renderRadioPromoCta=en=>'<p style="margin:.85rem 0 0"><a style="display:inline-flex;align-items:center;padding:.5rem 1rem;min-height:44px;background:#7527ac;color:#fff;border-radius:.65rem;font:bold 1rem system-ui;outline-offset:3px" href="'+promoTarget+'">'+(en?'Click here to listen':'Klikni ovdje i slušaj radio')+'</a></p>'
