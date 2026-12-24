// TEST ONLY. No public activation or deployment. The generated synthetic
// review interface exists solely to exercise the real local Worker+D1 binding.
import {makeLedger} from './ledger.mjs';
export default {
  async fetch(req,env) {
    if(env.FIXTURE_MODE!=='synthetic-only'||req.headers.get('authorization')!=='Bearer offline-fixture') return new Response('Not found',{status:404});
    const route=new URL(req.url).pathname;
    const secret=req.headers.get('x-fixture-wrong-key')==='yes'?'alternate-synthetic-key-never-production':env.FIXTURE_SECRET;
    try {
      const ledger=await makeLedger(env.RESERVATIONS,secret);
      if(req.method!=='POST') return new Response('Not found',{status:404});
      if(route==='/__fixture/init') { await ledger.initialize(); return Response.json({status:'INITIALIZED'}); }
      if(route==='/__fixture/review') return Response.json({status:await ledger.ingest(await req.json())});
      if(route==='/__fixture/reserve') return Response.json({status:await ledger.reserve((await req.json()).receipt)});
      if(route==='/__fixture/aggregate') return Response.json(await ledger.aggregate());
      return new Response('Not found',{status:404});
    } catch { return Response.json({status:'PRIVATE_FIXTURE_FAILURE'},{status:500}); }
  }
};
