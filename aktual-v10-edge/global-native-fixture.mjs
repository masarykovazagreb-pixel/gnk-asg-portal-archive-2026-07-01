import worker from './worker.js'
import {TV} from './edition-rotation.js'
Date.now=()=>__TEST_CLOCK__
const rows=[
 {url:TV,lang:'en',country:'hrvatska',type:'Priopćenje',route:'tehnologija',section:'Tehnologija',date:'2026-12-20T14:00:00Z',title:'TV plans',front:true,images:[{path:'/fixture.webp'}]},
 {url:'/aktual/priopcenja/gnk-asg-limited-edition-2027-one-global-allocation-of-1-000-complimentar-74e79f838c3d/',title:'Gift guide',type:'Priopćenje',lang:'en',country:'sad',route:'biznis',section:'Gospodarstvo',date:'2026-12-24T08:30:00Z',front:true,images:[{path:'/fixture.webp'}]},
]
export default {fetch(req,env){return worker.fetch(req,{...env,PRESS:{getByName(){return {async list(){return rows}}}}})}}
