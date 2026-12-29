import worker, { ThaStudio } from './worker.mjs'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
const ctx={blockConcurrencyWhile:fn=>fn(),storage:{sql:{exec(q,...args){args=args.map(a=>a instanceof ArrayBuffer?new Uint8Array(a):a);const s=db.prepare(q);return {toArray:()=>s.all(...args),...(!/^SELECT/i.test(q)?{result:s.run(...args)}:{})}}},transactionSync(fn){db.exec('BEGIN');try{fn();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}}}
const env={THA_STAGE_SEED:randomBytes(32).toString('hex')}
const origin='https://tha.test';let studio=new ThaStudio(ctx,env)
function visitor(){let cookie='';return async(action,data={},status=200)=>{const r=await studio.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action,data})}));const j=await r.json();assert.equal(r.status,status,JSON.stringify(j).slice(0,200));if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return j}}
const admin=visitor(),client=visitor(),guest=visitor(),other=visitor()
await admin('login',{email:'admin@tha.com',password:'wrong'},400)
await admin('login',{email:'sample@example.org',password:'123'},400)
assert.equal((await other('view')).demoLogin,true)
assert((await admin('login',{email:'admin@tha.com',password:'123'})).admin)
const proposalData={name:'Test Visitor',email:'visitor@example.org',country:'India',course:'parent',consent:true}
await other('proposalRequest',{...proposalData,consent:false},400)
await other('proposalRequest',{...proposalData,course:'unknown'},400)
for(const course of ['parent','work','study']){
 const result=await other('proposalRequest',{...proposalData,course})
 assert.equal(result.proposalDelivery,'manual')
 assert.equal(result.contactEnquiries,undefined)
 assert.equal(result.records.length,0)
 assert.equal((await admin('view')).contactEnquiries[0].course,course)
}
await other('proposalRequest',proposalData,400)
await client('clientCode',{email:'sample@example.org'})
await client('clientLogin',{email:'sample@example.org',otp:'999'},400)
assert.equal((await client('clientLogin',{email:'sample@example.org',otp:'123'})).clientEmail,'sample@example.org')
const prof=await client('saveProfile',{name:'Sample Tester',phone:'+910000000000',country:'India',zone:'UTC',language:'English'});assert.equal(prof.profile.name,'Sample Tester');assert.equal((await other('view')).profile,undefined);await other('saveProfile',{name:'Unauthorised',zone:'UTC',language:'English'},400);assert(!((await admin('view')).profile||{}).phone)
const report=await client('enquire',{course:'work',name:'Fictional client',email:'sample@example.org',country:'India',consent:true});assert.equal(report.records.length,1);assert.equal((await other('view')).records.length,0)
const slot=Date.now()+48*3600000;await admin('slot',{slot})
await other('simpleBook',{course:'study',name:'Not signed in',slot,zone:'UTC',consent:true},400)
const booked=await client('simpleBook',{course:'study',name:'Fictional client',slot,zone:'UTC',consent:true})
assert.equal(booked.records.find(r=>r.id===booked.id).state,'booked');assert(!booked.records.find(r=>r.id===booked.id).paid);assert.equal(booked.records.find(r=>r.id===booked.id).country,'India');await client('recordPdf',{id:booked.id,key:'THA-Workbook'});assert.equal((await client('view')).records.find(r=>r.id===booked.id).pdfHistory[0].key,'THA-Workbook');await other('recordPdf',{id:booked.id,key:'THA-Workbook'},400)
assert.equal((await admin('view')).records.find(r=>r.id===booked.id).state,'booked')
await client('simpleBook',{course:'parent',name:'Fictional client',slot,zone:'UTC',consent:true},400)
const pending=await client('simpleBook',{course:'parent',name:'Fictional client',slot:'request',zone:'UTC',consent:true})
assert.equal(pending.records.find(r=>r.id===pending.id).state,'proposal')
await other('simpleBook',{id:pending.id,slot,zone:'UTC'},400)
await client('simpleBook',{id:pending.id,slot:'now',zone:'UTC'},400)
assert.equal((await admin('simpleBook',{id:pending.id,slot:'now',zone:'UTC'})).records.find(r=>r.id===pending.id).state,'booked')
await admin('complete',{id:pending.id})
const {joinId}=await admin('instant');const invite=await admin('roomLink',{id:joinId});assert(invite.url.startsWith(origin))
await guest('claimRoom',{token:invite.url.split('/').pop()});await other('claimRoom',{token:invite.url.split('/').pop()},400)
const a=randomUUID(),b=randomUUID();const founder=await admin('conference',{id:joinId,token:a});const remote=await guest('conference',{id:joinId,token:b});assert.equal(founder.secret,remote.secret)
await admin('media',{id:joinId,token:a,counter:1,after:0,data:'encrypted-packet'});const packet=await guest('media',{id:joinId,token:b,counter:1,after:0,data:'another-packet'});assert.equal(packet.packets[0].data,'encrypted-packet')
await admin('finishInstant',{id:joinId});await guest('conference',{id:joinId,token:b},400)
assert.equal((await other('view')).programmeProposals,undefined)
 assert((await client('view')).programmeProposals.study.length>10)
 await client('clarityEnquiry',{course:'study'})
 assert((await admin('view')).contactEnquiries.some(x=>x.message.includes('Clarity Call')))
 const parentId=pending.id
 for(let phase=2;phase<=7;phase++){
  const next=await admin('nextPhase',{id:parentId})
  assert.equal(next.records.find(r=>r.id===parentId).phase,phase)
  const scheduled=await admin('simpleBook',{id:parentId,slot:'now',zone:'UTC'})
  assert.equal(scheduled.records.find(r=>r.id===parentId).minutes,phase===7?30:75)
  await admin('complete',{id:parentId})
 }
 const complete=(await admin('issueCertificate',{id:parentId})).records.find(r=>r.id===parentId)
 assert.equal(complete.phaseHistory.length,7);assert(complete.certificate.ref)
 await other('issueCertificate',{id:parentId},400)
 studio=new ThaStudio(ctx,env);assert.equal((await admin('view')).records.length,3);assert.equal((await client('view')).records.length,3);assert.equal((await client('view')).profile.name,'Sample Tester')
assert.equal((await studio.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:'https://other.test','Content-Type':'application/json'},body:'{}'}))).status,403)
let routed;await worker.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'}),{...env,STUDIO:{idFromName(name){routed=name;return name},get(){return {fetch:()=>new Response('ok')}}}});assert.equal(routed,'tha-public-demo-v2')
console.log('Cloudflare adapter: isolated public demo, password-only admin, OTP, client isolation, invitation, two-way call packets, persistence and same-origin validation passed.')
