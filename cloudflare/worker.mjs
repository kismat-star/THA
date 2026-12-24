import {createServer} from './generated/core.mjs'
import {initial} from '../lib/flow.mjs'
import {createHash,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'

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
  const key=Buffer.from(digest('stage-data\0'+env.THA_STAGE_SEED),'hex')
  const storage=async()=>{
   const rows=ctx.storage.sql.exec('SELECT value FROM state ORDER BY part').toArray()
   let db=initial()
   if(rows.length){const b=Buffer.concat(rows.map(r=>Buffer.from(r.value)));const c=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));c.setAuthTag(b.subarray(12,28));db=JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString())}
   return {db,async save(){
    const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv),payload=Buffer.concat([iv,c.update(JSON.stringify(db)),c.final()]);
    const data=Buffer.concat([payload.subarray(0,12),c.getAuthTag(),payload.subarray(12)])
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
   const {result,newCookie}=await this.server.serial(action,data||{},cookie)
   const headers=newCookie===undefined?{}:{'Set-Cookie':`tha=${newCookie}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${newCookie?86400:0}`}
   return json(result,200,headers)
  }catch(e){
   const known=/^(Enter the private staging access code\.|Enter a client email address\.|Invalid or expired verification code\.|Request a new email code\.|Sign-in failed\.|Wait before requesting another code\.|Sign in with your client email first\.|Email verification is unavailable\.|Test checkout is unavailable\.|Too many attempts\.|Use the latest invitation)/
   return error(known.test(e.message)||/at check\b/.test(e.stack||'')?e.message:'Request unavailable. Check the configuration or refresh your view.')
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
