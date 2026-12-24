import {createServer} from './generated/core.mjs'
import {initial} from '../lib/flow.mjs'
import {createHash} from 'node:crypto'

const digest=v=>createHash('sha256').update(v).digest('hex')
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...headers}})
const error=(message,status=400)=>json({error:message},status)
const validSecrets=env=>typeof env.THA_STAGE_KEY==='string'&&env.THA_STAGE_KEY.length>=32&&typeof env.THA_STAGE_SEED==='string'&&env.THA_STAGE_SEED.length>=32&&env.THA_STAGE_KEY!==env.THA_STAGE_SEED

// All calls use one SQLite-backed Durable Object. This preserves serialized
// booking updates and live room seats across requests, with encrypted records.
export class ThaStudio {
 constructor(ctx,env){
  this.ctx=ctx;this.env=env;this.server=null
  ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS state (part INTEGER PRIMARY KEY, value BLOB NOT NULL)')
 }
 create(origin){
  const {ctx,env}=this
  const keyBytes=Buffer.from(digest('stage-data\0'+env.THA_STAGE_SEED),'hex')
  let key
  const storage=async()=>{
   const rows=ctx.storage.sql.exec('SELECT value FROM state ORDER BY part').toArray()
   let db=initial()
   if(rows.length){const b=Buffer.concat(rows.map(r=>Buffer.from(r.value)));key??=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['encrypt','decrypt']);const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12)},key,Buffer.concat([b.subarray(28),b.subarray(12,28)]));db=JSON.parse(new TextDecoder().decode(plain))}
   return {db,async save(){
    key??=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['encrypt','decrypt'])
    const iv=crypto.getRandomValues(new Uint8Array(12));const payload=Buffer.from(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(db))))
    const data=Buffer.concat([iv,payload.subarray(-16),payload.subarray(0,-16)])
    ctx.storage.transactionSync(()=>{ctx.storage.sql.exec('DELETE FROM state');for(let i=0;i<data.length;i+=524288){const b=data.subarray(i,i+524288);ctx.storage.sql.exec('INSERT INTO state VALUES (?,?)',i/524288,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))}})
   }}
  }
  const settings={THA_STAGING:'enabled',THA_STAGE_KEY:env.THA_STAGE_KEY,THA_ADMIN_EMAIL:'admin@tha.com',THA_ORIGIN:origin,THA_MFA:'disabled',THA_SEND:'disabled',THA_ZOOM:'disabled',THA_SIGN:'disabled',THA_ICE_SERVERS:JSON.stringify([{urls:'stun:stun.cloudflare.com:3478'}]),THA_TURN_ID:env.THA_TURN_ID,THA_TURN_SECRET:env.THA_TURN_SECRET,THA_CRON_KEY:digest('stage-cron\0'+env.THA_STAGE_SEED)}
  return createServer(settings,storage,p=>p==='123')
 }
 async fetch(req){
  if(!validSecrets(this.env))return error('Staging configuration pending.',503)
  const origin=new URL(req.url).origin
  if(req.method!=='POST'||req.headers.get('origin')!==origin||!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:403})
  if(!this.server)this.server=this.create(origin)
  try{
   const size=Number(req.headers.get('content-length')||0);if(size>12050000)return error('Request too large.',413)
   const raw=await req.text();if(raw.length>12050000)return error('Request too large.',413)
   const {action,data}=JSON.parse(raw)
   if(typeof action!=='string'||(raw.length>(action==='media'?181000:30000)&&action!=='material'))return error('Request too large.',413)
   const cookie=(req.headers.get('cookie')||'').match(/(?:^|;\s*)tha=([a-f0-9]{64})(?:;|$)/)?.[1]
   // A DO can receive interleaved requests; serialize using its own request
   // context rather than a process-level Promise from an earlier invocation.
   const dispatched=await this.ctx.blockConcurrencyWhile(async()=>{try{return {value:await this.server.handle(action,data||{},cookie)}}catch(failure){return {failure}}})
   if(dispatched.failure)throw dispatched.failure
   const {result,newCookie}=dispatched.value
   const headers=newCookie===undefined?{}:{'Set-Cookie':`tha=${newCookie}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${newCookie?86400:0}`}
   return json(result,200,headers)
  }catch(e){
   const known=/^(Enter the private staging access code\.|Enter a client email address\.|Invalid or expired verification code\.|Request a new email code\.|Sign-in failed\.|Wait before requesting another code\.|Sign in with your client email first\.|Email verification is unavailable\.|Test checkout is unavailable\.|Too many attempts\.|Use the latest invitation)/
   if(known.test(e.message)||/at check\b/.test(e.stack||''))return error(e.message)
   console.error('THA unexpected backend error', e.name, String(e.message).slice(0,180))
   return error('Request unavailable. Check the configuration or refresh your view.')
  }
 }
}
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname!=='/api')return env.ASSETS.fetch(req)
 if(!validSecrets(env))return error('Staging configuration pending.',503)
 if(url.protocol!=='https:'||req.method!=='POST'||req.headers.get('origin')!==url.origin)return new Response(null,{status:403})
 return env.STUDIO.get(env.STUDIO.idFromName('tha-private-staging-v1')).fetch(req)
}}
