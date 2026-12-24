import { ThaStudio } from './worker.mjs'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
const ctx={blockConcurrencyWhile:fn=>fn(),storage:{sql:{exec(q,...args){args=args.map(a=>a instanceof ArrayBuffer?new Uint8Array(a):a);const s=db.prepare(q);return {toArray:()=>s.all(...args),...(!/^SELECT/i.test(q)?{result:s.run(...args)}:{})}}},transactionSync(fn){db.exec('BEGIN');try{fn();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}}}
const env={THA_STAGE_KEY:randomBytes(32).toString('hex'),THA_STAGE_SEED:randomBytes(32).toString('hex')}
const origin='https://tha.test';let studio=new ThaStudio(ctx,env)
function visitor(){let cookie='';return async(action,data={},status=200)=>{const r=await studio.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action,data})}));const j=await r.json();assert.equal(r.status,status,JSON.stringify(j).slice(0,200));if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return j}}
const admin=visitor(),client=visitor(),guest=visitor(),other=visitor()
await admin('login',{email:'admin@tha.com',password:'123'},400)
assert((await admin('login',{email:'admin@tha.com',password:'123',stageKey:env.THA_STAGE_KEY})).admin)
await client('clientCode',{email:'sample@example.org',stageKey:env.THA_STAGE_KEY})
assert.equal((await client('clientLogin',{email:'sample@example.org',otp:'123',stageKey:env.THA_STAGE_KEY})).clientEmail,'sample@example.org')
const report=await client('enquire',{course:'work',name:'Fictional client',email:'sample@example.org',country:'India',consent:true});assert.equal(report.records.length,1);assert.equal((await other('view')).records.length,0)
const {joinId}=await admin('instant');const invite=await admin('roomLink',{id:joinId});assert(invite.url.startsWith(origin))
await guest('claimRoom',{token:invite.url.split('/').pop()});await other('claimRoom',{token:invite.url.split('/').pop()},400)
const a=randomUUID(),b=randomUUID();const founder=await admin('conference',{id:joinId,token:a});const remote=await guest('conference',{id:joinId,token:b});assert.equal(founder.secret,remote.secret)
await admin('media',{id:joinId,token:a,counter:1,after:0,data:'encrypted-packet'});const packet=await guest('media',{id:joinId,token:b,counter:1,after:0,data:'another-packet'});assert.equal(packet.packets[0].data,'encrypted-packet')
await admin('finishInstant',{id:joinId});await guest('conference',{id:joinId,token:b},400)
studio=new ThaStudio(ctx,env);assert.equal((await admin('view')).records.length,1);assert.equal((await client('view')).records.length,1)
assert.equal((await studio.fetch(new Request(origin+'/api',{method:'POST',headers:{Origin:'https://other.test','Content-Type':'application/json'},body:'{}'}))).status,403)
console.log('Cloudflare adapter: staging access, OTP, client isolation, invitation, two-way call packets, persistence and same-origin validation passed.')
