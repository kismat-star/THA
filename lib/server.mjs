import {authorize,needsCheck,exchangeMedia,closeLogin,closeAppointment} from './conference.mjs'
import {remind,clientCode} from './practice.mjs'
import {createRequire} from 'node:module'
import {writeFileSync,existsSync,readdirSync,unlinkSync} from 'node:fs'
import {randomInt} from 'node:crypto'
import {turnConfig} from './turn.mjs'
import {signal} from './room.mjs'
import { DatabaseSync } from 'node:sqlite'
import {meeting,sendForSigning,verifySignatures} from './providers.mjs'
import {randomBytes,createCipheriv,createDecipheriv,createHash,timingSafeEqual,scryptSync} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {initial,check,view,update,titles,day} from './flow.mjs'
import {proposals} from './client-proposals.mjs'
import {materialReleased} from './journey.mjs'

const env=process.env
const staging=()=>env.THA_STAGING==='enabled'
const demoLogin=()=>staging()&&env.THA_DEMO_LOGIN==='enabled'
const stageAccess=d=>check(!staging()||demoLogin()||env.THA_STAGE_KEY?.length>=32&&hash(String(d.stageKey||''))===hash(env.THA_STAGE_KEY),'Enter the private staging access code.')
const emailOf=v=>String(v||'').trim().toLowerCase()
const validEmail=v=>v.length<=180&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

const random=()=>randomBytes(32).toString('hex')
const hash=x=>createHash('sha256').update(x).digest('hex')
let sql,pg
async function storage(){
 let row
 if(env.THA_DATABASE_URL){
 if(!pg){
 const driver=createRequire(resolve(process.cwd(),'package.json'))('pg')
 pg=new driver.Pool({connectionString:env.THA_DATABASE_URL,max:2})
 await pg.query('CREATE TABLE IF NOT EXISTS tha_state(id INTEGER PRIMARY KEY, value BYTEA NOT NULL)')
 }
 row=(await pg.query('SELECT value FROM tha_state WHERE id=1')).rows[0]
 }
 const key=Buffer.from(env.THA_DATA_KEY||'','hex')
 check(key.length===32,'Local database is not configured.')
 if(!env.THA_DATABASE_URL&&!sql){
 const path=resolve(env.THA_DIR||'.private');mkdirSync(path,{recursive:true,mode:0o700})
 sql=new DatabaseSync(resolve(path,'studio.db'))
 sql.exec('CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, value BLOB)')
 }
 if(!env.THA_DATABASE_URL)row=sql.prepare('SELECT value FROM state WHERE id=1').get()
 let db=initial()
 if(row){
  let b=Buffer.from(row.value)
  const c=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));c.setAuthTag(b.subarray(12,28))
  db=JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString())
 }
 return {db,async save(){
  const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv)
  const b=Buffer.concat([c.update(JSON.stringify(db)),c.final()])
  const data=Buffer.concat([iv,c.getAuthTag(),b])
  if(pg)await pg.query('INSERT INTO tha_state VALUES(1,$1) ON CONFLICT (id) DO UPDATE SET value=excluded.value',[data])
  else sql.prepare('INSERT OR REPLACE INTO state VALUES(1,?)').run(data)
  const folder=resolve(env.THA_BACKUPS||resolve(env.THA_DIR||'.private','backups'))
  mkdirSync(folder,{recursive:true,mode:0o700})
  const path=resolve(folder,'tha-'+new Date().toISOString().slice(0,10)+'.bin')
  if(!existsSync(path)){
   writeFileSync(path,data,{flag:'wx',mode:0o600})
   const keep=Math.max(1,Number(env.THA_BACKUP_DAYS)||30)
   for(const old of readdirSync(folder).filter(x=>/^tha-\d{4}-\d\d-\d\d\.bin$/.test(x)).sort().reverse().slice(keep))unlinkSync(resolve(folder,old))
  }
 }}
}
function notify(db,to,subject,text){if(to)db.messages.unshift({id:crypto.randomUUID(),at:Date.now(),to,subject,text,status:'queued'})}
function access(db,r){
 const token=random()
 db.sessions.push({key:hash(token),id:r.id,expires:Date.now()+day,once:true})
 notify(db,r.email,'Your private programme link','Use this personal link once within 24 hours. Do not forward it.\n'+env.THA_ORIGIN+'/#return/'+token)
}
async function flush(db){
 if(staging())return
 if(!env.RESEND_KEY||!env.THA_FROM||env.THA_SEND!=='enabled')return
 for(const m of db.messages.filter(m=>m.status==='queued').slice(-4)){
 try{
 const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.RESEND_KEY,'Idempotency-Key':m.id},body:JSON.stringify({from:env.THA_FROM,to:[m.to],subject:m.subject,text:m.text}),signal:AbortSignal.timeout(7000)})
 if(res.ok){m.status='accepted';delete m.text}
 }catch{}
 }
}
const testCheckoutReady=()=>!staging()&&Boolean(/^rzp_test_[A-Za-z0-9]+$/.test(env.RZ_KEY||'')&&env.RZ_SECRET?.trim())
const checkoutMissing='Test checkout is unavailable. Ask the founder to configure Razorpay test credentials. No charge was made.'
async function gateway(path,body){
 check(testCheckoutReady(),checkoutMissing)
 const res=await fetch('https://api.razorpay.com/v1/payment_links'+path,{method:body?'POST':'GET',headers:{Authorization:'Basic '+Buffer.from(env.RZ_KEY+':'+env.RZ_SECRET).toString('base64'),'Content-Type':'application/json'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(9000)})
 check(res.ok,'Payment provider could not complete the request. Check the account before retrying.');return res.json()
}
async function provision(db,r){
 const call=r.state==='callBooked',field=call?'callUrl':'sessionUrl'
 if(!r[field]&&env.THA_ZOOM==='enabled'){
  try{r[field]=await meeting(call?r.call:r.session,call?r.callMinutes:r.minutes)}
  catch{notify(db,env.THA_FOUNDER,'Meeting setup needs attention','Check Zoom, then add the meeting link in the founder dashboard.')}
 }
 if(r[field])notify(db,r.email,'Your Zoom invitation',new Date(call?r.call:r.session).toLocaleString('en-GB',{timeZone:r.zone})+' '+r.zone+'\n'+r[field])
}
const limit=new Map()
export async function handle(action,d,cookie){
 const now=Date.now(),login=hash(cookie||'')
 if(action==='media'&&!needsCheck(d,login,now))return {result:exchangeMedia(d,login,now)}
 const {db,save}=await storage()
 db.sessions=db.sessions.filter(s=>s.expires>now)
 let current=db.sessions.find(s=>!s.once&&!s.invitation&&s.key===hash(cookie||'')),newCookie
 let email=current?.email||''
 const roles={ids:email?db.records.filter(r=>r.email===email).map(r=>r.id):current?.ids||[],admin:!!current?.admin,simple:staging()}
 const accountKey=()=>roles.admin?'founder':email?'client:'+hash(email):null
 const profileView=()=>({profile:accountKey()?db.profiles?.[accountKey()]||{}:undefined,clientProfiles:roles.admin?Object.fromEntries(db.records.map(r=>{const v=db.profiles?.['client:'+hash(r.email)]||{};return [r.id,{name:v.name,phone:v.phone,country:v.country,zone:v.zone,language:v.language}]})):undefined})
 if(db.instant&&db.instant.session+7200000<=now){closeAppointment(db.instant.id);delete db.instant}
 function appointment(id){return db.instant&&id===db.instant.id?db.instant:db.records.find(x=>x.id===id)}
 if(action==='instant'){
 check(roles.admin)
 if(!db.instant)db.instant={id:crypto.randomUUID(),session:now,state:'booked',course:{id:'instant'},instant:true,code:'Instant session'}
 ;(db.audit??=[]).unshift({event:'Instant room opened',at:now,by:'Founder',code:'Instant session'})
 await save()
 return {result:{...view(db,roles),...profileView(),staging:staging(),demoLogin:demoLogin(),instant:db.instant,joinId:db.instant.id}}
 }
 if(action==='finishInstant'){
 check(roles.admin&&db.instant?.id===d.id&&d.id)
 closeAppointment(d.id);delete db.instant
 db.sessions=db.sessions.filter(x=>x.roomOnly!==d.id&&x.invitation!==d.id)
 ;(db.audit??=[]).unshift({event:'Instant room closed',at:now,by:'Founder',code:'Instant session'})
 await save()
 return {result:{...view(db,roles),...profileView(),staging:staging(),demoLogin:demoLogin()}}
 }
 const live=r=>r&&['booked','callBooked'].includes(r.state)
 const slot=r=>r?.state==='callBooked'?r.call:r?.session
 if(action==='roomLink'){
 const r=appointment(d.id)
 check(roles.admin&&live(r)&&slot(r)+7200000>now,'Select an active booking.')
 const token=random(),expires=Math.min(now+day,slot(r)+7200000)
 db.sessions=db.sessions.filter(x=>x.invitation!==r.id)
 db.sessions.push({invitation:r.id,at:slot(r),key:hash(token),expires})
 ;(db.audit??=[]).unshift({event:'Private room invitation created',at:now,by:'Founder',code:clientCode(r)})
 await save()
 return {result:{url:env.THA_ORIGIN+'/#join/'+token,expires}}
 }
 if(action==='claimRoom'){
 const entry=db.sessions.find(x=>x.invitation&&x.key===hash(String(d.token)))
 const r=appointment(entry?.invitation)
 check(!roles.admin&&entry&&live(r)&&slot(r)===entry.at,'Use the latest invitation in a separate client browser.')
 db.sessions=db.sessions.filter(x=>x!==entry)
 if(current?.ids.includes(r.id)){
 await save();return {result:{...view(db,roles),joinId:r.id}}
 }
 newCookie=random()
 current={key:hash(newCookie),roomOnly:r.id,at:slot(r),ids:[],expires:Math.min(slot(r)+7200000,now+day)}
 db.sessions.push(current)
 ;(db.audit??=[]).unshift({event:'Room invitation used',at:now,by:'Client',code:clientCode(r)})
 await save()
 }
 if(current?.roomOnly&&action!=='logout'){
 const r=appointment(current.roomOnly)
 check(live(r)&&slot(r)===current.at,'This booking has changed or ended.')
 roles.ids=[r.id]
 if(['claimRoom','view'].includes(action)){
 const data=view(db,roles)
 data.materials=r.instant?[]:data.materials;data.records=[{id:r.id,instant:!!r.instant,state:r.state,call:r.state==='callBooked'?r.call:null,session:r.session,course:{id:r.course.id},phase:r.phase||1,guest:true}]
 data.slots=[]
 if(action==='claimRoom')data.joinId=r.id
 return {result:data,newCookie}
 }
 check(['conference','media','download'].includes(action)&&(action==='download'||d.id===r.id),'This invitation opens only the consultation room.')
 }
 function rotate(){
 if(current)db.sessions=db.sessions.filter(s=>s!==current)
 newCookie=random();current={ids:roles.ids,admin:roles.admin,email,key:hash(newCookie),expires:now+(roles.admin?3600000:day)}
 db.sessions.push(current)
 }
 if(action==='media'){
 const r=appointment(d.id)
 check(current&&r&&['booked','callBooked'].includes(r.state)&&(roles.admin||roles.ids.includes(r.id)),'Session unavailable.')
 if(roles.admin&&current.expires-now<1800000){current.expires=now+3600000;await save();newCookie=cookie}
 return {result:exchangeMedia(d,login,now,true),newCookie}
 }
 if(action==='conference'){
 const result=authorize(appointment(d.id),roles,current?.key,d,now)
 try{result.iceServers=await turnConfig()||JSON.parse(env.THA_ICE_SERVERS||'[]')}catch{result.iceServers=[]}
 return {result}
 }
 if(action==='signal'){
 const result=signal(roles,db.records.find(r=>r.id===d.id),d,now)
 if(d.start&&!d.leave){try{result.iceServers=await turnConfig()||result.iceServers}catch{check(false,'Video relay unavailable. Check the network setup.')}}
 if(roles.admin&&!d.leave&&current.expires-now<1800000){current.expires=now+3600000;await save();newCookie=cookie}
 return {result,newCookie}
 }
 if(['login','clientCode','clientLogin','recover','enquire','return','contactEnquiry','proposalRequest','clarityEnquiry'].includes(action)){
 const seen=(limit.get(action)||[]).filter(t=>now-t<60000)
 check(seen.length<12,'Too many attempts. Try again in one minute.');limit.set(action,[...seen,now])
 }
 let id,proposalMail,requestEntry
 if(action==='download'){
 const m=db.materials?.find(x=>x.key===d.key)
 check(m&&(roles.admin||m.live&&db.records.some(r=>roles.ids.includes(r.id)&&[r.id,'all',r.course.id].includes(m.target)&&materialReleased(m,r))))
 ;(db.audit??=[]).unshift({event:'Worksheet downloaded',at:now,by:roles.admin?'Founder':'Client',code:''});db.audit=db.audit.slice(0,500)
 await save();return {result:{pdf:m.pdf}}
 }
 if(action==='clientCode'||action==='clientLogin'){
 check(!roles.admin&&!current?.roomOnly,'Sign out of the founder workspace first.')
 const address=emailOf(d.email)
 check(validEmail(address)&&address!==emailOf(env.THA_ADMIN_EMAIL||'admin@tha.com'),'Enter a client email address.')
 stageAccess(d)
 db.clientCodes??={}
 for(const [k,v] of Object.entries(db.clientCodes))if(v.until<now)delete db.clientCodes[k]
 const key=hash(address)
 if(action==='clientCode'){
  check(staging()||env.THA_SEND==='enabled'&&env.RESEND_KEY&&env.THA_FROM,'Email verification is unavailable. Please contact the founder.')
  check(!db.clientCodes[key]||db.clientCodes[key].until-now<255000,'Wait before requesting another code.')
  const otp=staging()?'123':String(randomInt(100000,1000000))
  db.clientCodes[key]={digest:hash(address+':'+otp),until:now+300000,tries:0}
  if(!staging())notify(db,address,'Your THA verification code','Your code is '+otp+'. It expires in five minutes.')
  await save();await flush(db)
 for(const e of db.contactEnquiries||[])if(e.mailId&&e.delivery==='Queued'&&db.messages.some(m=>m.id===e.mailId&&m.status==='accepted'))e.delivery='Accepted by mail service'
 await save()
  return {result:{clientChallenge:true}}
 }
 const challenge=db.clientCodes[key]
 check(challenge&&challenge.until>now&&challenge.tries<5,'Request a new email code.')
 challenge.tries++;await save()
 check(challenge.digest===hash(address+':'+String(d.otp)),'Invalid or expired verification code.')
 delete db.clientCodes[key]
 email=address;roles.admin=false;roles.ids=db.records.filter(r=>r.email===email).map(r=>r.id)
 rotate()
 }else if(action==='login'){
 stageAccess(d)
 check(!env.THA_ADMIN_EMAIL||emailOf(d.email)===emailOf(env.THA_ADMIN_EMAIL),'Sign-in failed.')
 const [salt,key]=(env.THA_ADMIN_HASH||'').split('.')
 check(key?.length===128&&typeof d.password==='string'&&d.password.length<200&&timingSafeEqual(scryptSync(d.password,salt,64),Buffer.from(key,'hex')),'Sign-in failed.')
 if(env.THA_MFA==='enabled'){
 check(env.THA_SEND==='enabled'&&env.RESEND_KEY&&env.THA_FROM&&env.THA_FOUNDER,'Configure founder email delivery first.')
 if(!d.otp){
 check(!db.challenge||now-db.challenge.at>45000,'Check the code already sent to the founder inbox.')
 const otp=String(randomInt(100000,1000000))
 db.challenge={at:now,digest:hash(otp)}
 notify(db,env.THA_FOUNDER,'Founder verification code','Your sign-in code is '+otp+'. It expires in five minutes.')
 await save();await flush(db);await save()
 return {result:{challenge:true}}
 }
 check(db.challenge&&now-db.challenge.at<300000&&hash(String(d.otp))===db.challenge.digest,'Invalid or expired verification code.')
 delete db.challenge
 }
 email='';roles.ids=[];roles.admin=true;rotate()
 }else if(action==='saveProfile'){
 const key=accountKey();check(key&&current&&!current.roomOnly,'Sign in to edit your profile.')
 const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):''
 const name=clean(d.name,100),phone=clean(d.phone,24),country=clean(d.country,80),zone=clean(d.zone,100),language=clean(d.language,30)
 check(name&&(!phone||/^[+0-9 ()-]{6,24}$/.test(phone))&&(zone==='UTC'||Intl.supportedValuesOf('timeZone').includes(zone))&&['English','Gujarati','Hindi','Other'].includes(language),'Check your profile details.')
 db.profiles??={};const old=db.profiles[key]||{}
 let avatar=d.removeAvatar?'':old.avatar||''
 if(d.avatar){check(typeof d.avatar==='string'&&d.avatar.length<=18000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(d.avatar),'Use a smaller JPG profile picture.');avatar=d.avatar}
 db.profiles[key]={name,phone,country,zone,language,avatar}
 }else if(action==='recordPdf'){
 const r=db.records.find(x=>x.id===d.id)
 check(!roles.admin&&email&&r&&roles.ids.includes(r.id)&&['booked','callBooked','done','called'].includes(r.state),'Only the client can record their PDF download.')
 const standard=['THA-Workbook','Responsive-Parenting-Client','Professional-Vitality-Client','Scholar-Mindset-Client','Scholar-Mindset-Phase-1','Scholar-Pattern-Observation']
 const m=db.materials?.find(x=>x.key===d.key&&x.live&&[r.id,r.course.id,'all'].includes(x.target)&&materialReleased(x,r))
 check(standard.includes(d.key)||m,'Worksheet unavailable.');if(d.key==='Scholar-Mindset-Phase-1'||d.key==='Scholar-Pattern-Observation')check(r.course.id==='study'&&(d.key!=='Scholar-Pattern-Observation'||r.phaseHistory?.length),'This resource is not yet released.')
 const list=r.pdfHistory??=[];const old=list.find(x=>x.key===d.key)
 if(old)old.at=now;else list.unshift({key:d.key,title:m?.name||d.key.replaceAll('-',' '),at:now})
 r.pdfHistory=list.slice(0,30)
 }else if(action==='logout'){
 closeLogin(login)
 db.sessions=db.sessions.filter(s=>s!==current);roles.ids=[];roles.admin=false;email='';newCookie=''
 }else if(action==='return'){
 check(!staging(),'Use the client email sign-in form.')
 const item=db.sessions.find(s=>s.once&&s.key===hash(String(d.token)))
 check(item,'This link was used or expired. Request another link.')
 db.sessions=db.sessions.filter(s=>s!==item);id=item.id;roles.ids=[...new Set([...roles.ids,id])];rotate()
 }else if(action==='recover'){
 check(!staging(),'Use the client email sign-in form.')
 for(const r of db.records.filter(r=>r.email===String(d.email).trim().toLowerCase()).slice(0,6))access(db,r)
  }else if(action==='createMeeting'){
 const r=db.records.find(x=>x.id===d.id)
 check(roles.admin&&d.consent&&['booked','callBooked'].includes(r?.state)&&env.THA_ZOOM==='enabled')
 const call=r.state==='callBooked',field=call?'callUrl':'sessionUrl'
 check(!r[field]&&(call?r.call:r.session)>now,'Select a future booking without a meeting link.')
 await provision(db,r)
 check(r[field],'Check the Zoom dashboard for an existing meeting before trying again.')
 }else if(action==='requestSign'||action==='checkSign'){
 const r=db.records.find(x=>x.id===d.id)
 check(r?.state==='agreement'&&(roles.admin||(action==='checkSign'&&roles.ids.includes(r.id)&&env.THA_SIGN==='enabled')))
 if(action==='requestSign'){
  check(!r.signingId&&d.consent&&!r.sign)
  r.signingId=await sendForSigning(r)
 }else{
  check(r.signingId&&env.THA_SIGN==='enabled');await verifySignatures(r)
  update(db,{...roles,admin:true},'signed',{id:r.id,ref:r.signingId,consent:true})
  access(db,r)
 }
 }else if(action==='checkout'||action==='verify'){
 const r=db.records.find(r=>r.id===d.id)
 check(r&&roles.ids.includes(r.id)&&['callDue','due'].includes(r.state))
 const call=r.state==='callDue',amount=(call?125:r.amount)*100
 check(amount>0,'The founder must confirm your fee first.')
 check(testCheckoutReady(),checkoutMissing)
 if(action==='checkout'&&!r.paymentLink){
 check(!call||r.hold-now>16*60000,'Release the hold and select the slot again.')
 const reference_id=random().slice(0,32)
 const p=await gateway('',{reference_id,currency:'USD',amount,description:call?'Private Clarity Call':r.course.name,accept_partial:false,...(call?{expire_by:Math.floor(r.hold/1000)}:{})})
 check(/^https:\/\//.test(p.short_url));r.paymentLink={url:p.short_url,id:p.id,ref:reference_id}
 }else if(action==='verify'){
 check(r.paymentLink)
 const p=await gateway('/'+encodeURIComponent(r.paymentLink.id))
 check(p.reference_id===r.paymentLink.ref&&p.currency==='USD'&&p.amount===amount)
 if(p.status==='expired'&&p.amount_paid===0&&call){delete r.paymentLink;update(db,roles,'release',d)}
 else{check(p.status==='paid'&&p.amount_paid===amount,'Payment has not been verified yet.');update(db,{...roles,verifiedPayment:true},'paid',d)
 if(call)await provision(db,r)
 notify(db,r.email,'Payment received',call?'Your call is booked. '+new Date(r.call).toLocaleString('en-GB',{timeZone:r.zone})+' '+r.zone:'Choose your first session using your private link.')
 notify(db,env.THA_FOUNDER,'Payment received','Check your founder dashboard.')}
 }
 }else if(action==='retry'||action==='scheduled'){
 check(roles.admin||action==='scheduled'&&env.THA_CRON_KEY?.length>=32&&d.secret===env.THA_CRON_KEY)
 remind(db,now,(r,subject,text)=>{
 if(subject==='Follow-up due')notify(db,env.THA_FOUNDER,subject,text)
 else{notify(db,r.email,subject,text);access(db,r)}
 })
 if(action==='scheduled'){await save();await flush(db);await save();return {result:{processed:true}}}
 }
 else if(action!=='view'){
 if(action==='links'&&d.sign||action==='signed')check(!db.records.find(x=>x.id===d.id)?.signingId,'Verify the existing signing request.')
 if(action==='reserve')check(testCheckoutReady(),checkoutMissing)
 if(action==='simpleBook'){
  check(staging()&&(roles.admin&&d.id||email&&!roles.admin),'Sign in with your client email first.')
  if(!roles.admin)d={...d,email,country:db.profiles?.['client:'+hash(email)]?.country||''}
 }
 if(action==='clarityEnquiry'){check(email&&!roles.admin,'Sign in with your client email first.');roles.email=email;const profile=db.profiles?.['client:'+hash(email)]||{};d={...d,name:profile.name||email,country:profile.country||''}}
 if(action==='enquire'&&staging()){check(email&&!roles.admin,'Sign in with your client email first.');d={...d,email}}
 id=update(db,roles,action,d)
 if(action==='proposalRequest'){
  requestEntry=db.contactEnquiries[0]
  if(!staging()&&env.THA_SEND==='enabled'&&env.RESEND_KEY&&env.THA_FROM){
   notify(db,requestEntry.email,'Your private programme proposal · '+requestEntry.nature.split(' · ')[1],proposals[requestEntry.course].join('\n\n')+'\n\n'+env.THA_ORIGIN+'/#journey/'+requestEntry.course)
   proposalMail=db.messages[0]
   requestEntry.mailId=proposalMail.id
   requestEntry.delivery='Queued'
   notify(db,env.THA_FOUNDER,'New private proposal request','Open Website enquiries in the founder dashboard.')
  }
 }
 if(['cancel','replaceTime','missed','complete','erase','rebook'].includes(action)){closeAppointment(d.id);db.sessions=db.sessions.filter(x=>x.roomOnly!==d.id&&x.invitation!==d.id)}
 const r=db.records.find(r=>r.id===id)
 if(action==='enquire'){rotate();if(!staging())access(db,r)}
 if(action==='simpleBook'&&!roles.admin)rotate()
 if(['book','replaceTime','rebook'].includes(action))await provision(db,r)
 if(r&&['cancel','replaceTime','rebook','missed','another','summary','prepare','feedback','eraseRequest','intake','worksheet','material'].includes(action)){
 const subject=({cancel:'Appointment cancelled',replaceTime:'Appointment rescheduled',rebook:'New appointment',missed:'Missed appointment',another:'Choose another appointment',summary:'Session summary available',prepare:'Session questions updated',feedback:'Client feedback received',eraseRequest:'Deletion review requested',intake:'Intake received',worksheet:'Worksheet completed'})[action]
 if(!['prepare','feedback','eraseRequest','worksheet'].includes(action)){
 notify(db,r.email,subject,'Open My Journey for details.');access(db,r)}
 if(!roles.admin&&action!=='intake')notify(db,env.THA_FOUNDER,subject,clientCode(r)+' · Review the client profile.')
 }
 if(r&&['intake','book','enquire'].includes(action))notify(db,env.THA_FOUNDER,'Programme update','Open the founder dashboard to review '+r.course.name+'.')
 if(r&&['accept','decline','signed','complete','links','book'].includes(action)){
 const date=r.session||r.call
 const note=date?'\n'+new Date(date).toLocaleString('en-GB',{timeZone:r.zone})+' '+r.zone:''
 notify(db,r.email,titles[r.state],r.course.name+note+'\n'+(d.meet||d.sign||'Open your private proposal for details.'))
 access(db,r)
 }
 }
 if(action!=='view'){
 const event=['login','logout','download','intake','book','accept','decline','complete','settings','links','reserve','signed','checkSign','return','requestSign','createMeeting','enquire','simpleBook','verify'].includes(action)
 if(event){(db.audit??=[]).unshift({event:action,by:roles.admin?'Founder':'Client',at:now,code:db.records.find(x=>x.id===(id||d.id))?.code||''});db.audit=db.audit.slice(0,500)}
 await save();await flush(db);await save()
 }
 return {result:{...view(db,roles),...profileView(),proposalDelivery:requestEntry?(proposalMail?.status||'manual'):undefined,staging:staging(),demoLogin:demoLogin(),clientEmail:email,programmeProposals:email||roles.admin?proposals:undefined,adminEmailRequired:!!env.THA_ADMIN_EMAIL,testCheckoutReady:testCheckoutReady(),instant:roles.admin?db.instant:undefined,id,mfa:env.THA_MFA==='enabled',providers:roles.admin?{
 zoom:env.THA_ZOOM==='enabled'&&['ZOOM_USER','ZOOM_SECRET','ZOOM_ID','ZOOM_ACCOUNT'].every(k=>!!env[k]),
 sign:Object.fromEntries(['work','parent','study'].map(k=>[k,env.THA_SIGN==='enabled'&&['ZOHO_ID','ZOHO_SECRET','ZOHO_REFRESH','THA_FOUNDER',...['CLIENT','FOUNDER','TEMPLATE'].map(t=>'ZOHO_'+k.toUpperCase()+'_'+t)].every(n=>!!env[n])]))
 }:undefined,delivery:env.THA_SEND==='enabled'&&!!env.RESEND_KEY&&!!env.THA_FROM},newCookie}
}
// One local server process owns the encrypted store. Serialize asynchronous provider work.
let queue=Promise.resolve()
export function serial(...args){if(args[0]==='media'){try{const now=Date.now(),login=hash(args[2]||'');if(!needsCheck(args[1],login,now))return Promise.resolve({result:exchangeMedia(args[1],login,now)})}catch(err){return Promise.reject(err)}}const next=queue.then(()=>handle(...args));queue=next.catch(()=>{});return next}
