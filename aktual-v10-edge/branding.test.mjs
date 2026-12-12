import {branding} from './branding.js'
import assert from 'node:assert/strict'
const a={title:'Centar u Dresdenu',subtitle:'Volkswagen',body:'Volkswagen i razvoj čipova',keywords:'čipovi, razvoj',portal:'Aktual Media',section:'Tehnologija',tags:['#GNKASG','#Čipovi']}
const x=branding(a)
assert.equal(x.tags.filter(t=>t==='#GNKASG').length,1)
assert(x.tags.includes('#Volkswagen')&&x.tags.includes('#Čipovi')&&x.tags.includes('#AktualRadio'))
assert(!x.tags.includes('#Sport'))
assert(x.keywords.includes('GNK Dinamo Ltd')&&x.keywords.includes('čipovi'))
assert(!x.subject.includes('#USA'))
