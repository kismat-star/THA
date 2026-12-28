import {phaseMinutes,phaseOf,integrationDate,materialReleased} from './journey.mjs'
const minute=60000
export const isBooked=r=>['booked','callBooked'].includes(r.state)
export const when=r=>r.state==='callBooked'?r.call:r.session
export const clientCode=r=>r.code||'THA-'+r.id.slice(0,8).toUpperCase()
const valid=(x,msg='Check the details or refresh the page.')=>{if(!x)throw Error(msg)}
const str=(x,max=2400)=>String(x||'').trim().slice(0,max)
const dateKey=(t,z)=>new Intl.DateTimeFormat('sv-SE',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit'}).format(t)
export function openTimes(db,now){
 const a=db.hours||{}, busy=db.records.flatMap(r=>{
 const times=[]
 if(r.call&&(r.state!=='callDue'||r.hold>=now||r.paymentLink))times.push([r.call,r.callMinutes||60])
 if(r.session)times.push([r.session,r.minutes||60])
 return times
 })
 const dur=a.minutes||60,gap=a.buffer||0
 return db.slots.filter(s=>{
 if(s<=now+3600000)return false
 if(busy.some(([t,m])=>s<t+(m+gap)*minute&&t<s+(dur+gap)*minute))return false
 if(!a.zone)return true
 const key=dateKey(s,a.zone)
 return !a.off.includes(key)&&busy.filter(([t])=>dateKey(t,a.zone)===key).length<a.limit
 }).sort((a,b)=>a-b)
}
export function operate(db,roles,action,d,r,now,demo){
 const admin=roles.admin,owner=r&&roles.ids.includes(r.id)
 const log=(event)=>{(db.audit??=[]).unshift({event,at:now,by:admin?'Founder':'Client',code:r?clientCode(r):''});db.audit.length=Math.min(db.audit.length,500)}
 const stamp=event=>{(r.history??=[]).unshift({event,at:now});log(event)}
 if(action==='hours'){
 valid(admin)
 const slots=JSON.parse(d.slots),minutes=+d.minutes,limit=+d.limit,buffer=+d.buffer
 valid([30,45,60,75,90].includes(minutes)&&[0,10,15,30].includes(buffer)&&Number.isInteger(limit)&&limit>0&&limit<=20)
 valid(Array.isArray(slots)&&slots.length<=900&&slots.every(t=>Number.isSafeInteger(t)&&t>now&&t<now+366*86400000))
 valid(d.zone==='UTC'||Intl.supportedValuesOf('timeZone').includes(d.zone))
 const off=str(d.off).split(/[,\s]+/).filter(Boolean)
 valid(off.every(v=>/^\d{4}-\d\d-\d\d$/.test(v)))
 db.hours={zone:d.zone,minutes,buffer,limit,off,days:str(d.days,30),start:str(d.start,5),end:str(d.end,5)}
 db.slots=[...new Set(slots)].sort((a,b)=>a-b);log('Availability replaced');return true
 }
 if(action==='appearance'){
 valid(admin);db.settings.portrait=str(d.portrait,400)
 valid(!db.settings.portrait||/^https:\/\/[^\s"<>]+$/.test(db.settings.portrait))
 db.settings.credentials=str(d.credentials,450);db.settings.testimonial=d.consent?str(d.testimonial,600):''
 log('Public profile updated');return true
 }
 if(action==='material'){
 valid(admin&&typeof d.pdf==='string'&&d.pdf.startsWith('JVBERi0')&&d.pdf.length<12000000)
 valid(['all','parent','study','work'].includes(d.target)||db.records.some(x=>x.id===d.target))
 const name=str(d.title,100);valid(name);const phase=Number(d.phase||0);valid(Number.isInteger(phase)&&phase>=0&&phase<=7);const release=d.release==='after'?'after':'during'
 const list=db.materials??=[]
 const rev=list.filter(x=>x.name===name).length+1
 list.unshift({name,rev,at:now,key:crypto.randomUUID(),target:d.target,phase,release,note:str(d.note,600),pdf:d.pdf,live:false})
 log('Toolkit draft added');return true
 }
 if(action==='publish'){
 valid(admin)
 const m=db.materials?.find(x=>x.key===d.id);valid(m)
 const next=!m.live
 for(const v of db.materials)if(v.name===m.name&&v.target===m.target&&(v.phase||0)===(m.phase||0)&&v.release===m.release)v.live=false
 m.live=next;log(next?'Toolkit published':'Toolkit withdrawn');return true
 }
 if(!r)return false
 const requireAdmin=()=>valid(admin)
 const requireClient=()=>valid(owner&&!admin)
 switch(action){
 case 'replaceTime':
 case 'cancel':
 case 'missed':{
 valid((admin||owner)&&isBooked(r))
 const call=r.state==='callBooked',t=when(r)
 if(action==='missed')valid(admin&&(demo||t<=now))
 else valid(t>now||admin)
 const next=+d.slot
 const phaseFree=t=>!r.simple||((phaseOf(r)!==7||t>=integrationDate(r))&&!db.records.some(x=>x!==r&&isBooked(x)&&when(x)<t+(phaseMinutes(r.course.id,phaseOf(r))+(db.hours?.buffer||0))*minute&&when(x)+((x.minutes||x.callMinutes||60)+(db.hours?.buffer||0))*minute>t))
 if(action==='replaceTime'){valid(openTimes(db,now).includes(next)&&phaseFree(next),'That appointment is no longer available.');if(r.simple)valid(phaseOf(r)!==7||next>=integrationDate(r),'Integration can only be scheduled after the core programme and four-week interval.')}
 else valid(d.consent)
 ;(r.past??=[]).unshift({t,kind:call?'Clarity Call':'Session',result:action==='missed'?'No-show':action==='cancel'?'Cancelled':'Rescheduled',at:now})
 if(call){delete r.call;delete r.callUrl}else{delete r.session;delete r.sessionUrl}
 if(action==='replaceTime'){
 if(call){r.call=next;r.callMinutes=db.hours?.minutes||60}else{r.session=next;r.minutes=r.simple?phaseMinutes(r.course.id,phaseOf(r)):db.hours?.minutes||60}
 stamp('Moved to '+new Date(next).toLocaleString('en-GB',{timeZone:r.zone,timeZoneName:'short'}))
 }else{r.pendingKind=call?'callBooked':'booked';r.state=action==='missed'?'missed':'cancelled';stamp(action==='missed'?'Marked absent':'Appointment cancelled')}
 break}
 case 'rebook':
 valid((admin||owner)&&['cancelled','missed'].includes(r.state)&&r.pendingKind&&openTimes(db,now).includes(+d.slot)&&(!r.simple||((phaseOf(r)!==7||+d.slot>=integrationDate(r))&&!db.records.some(x=>x!==r&&isBooked(x)&&when(x)<+d.slot+(phaseMinutes(r.course.id,phaseOf(r))+(db.hours?.buffer||0))*minute&&when(x)+((x.minutes||x.callMinutes||60)+(db.hours?.buffer||0))*minute>+d.slot))))
 r.state=r.pendingKind
 if(r.state==='callBooked'){r.call=+d.slot;r.callMinutes=db.hours?.minutes||60}else{r.session=+d.slot;r.minutes=r.simple?phaseMinutes(r.course.id,phaseOf(r)):db.hours?.minutes||60}
 delete r.pendingKind;stamp('New appointment booked');break
 case 'another':
 requireAdmin();valid(r.state==='done'&&d.consent&&!r.simple,'Use the next-phase action for a seven-phase journey.')
 ;(r.past??=[]).unshift({t:r.session,kind:'Session',result:'Completed',at:now})
 delete r.session;delete r.sessionUrl;r.state='schedule';stamp('Additional included session authorised');break
 case 'note':
 requireAdmin();r.note=str(d.note,5000);r.follow=+d.follow||null;r.followText=str(d.followText,250);log('Private notes updated');break
 case 'followed':
 requireAdmin();r.follow=null;r.followText='';log('Follow-up closed');break
 case 'summary':
 requireAdmin();valid(['done','called'].includes(r.state)&&str(d.summary)&&str(d.plan)&&d.consent)
 ;(r.summaries??=[]).unshift({at:now,summary:str(d.summary),practice:str(d.practice),tasks:str(d.plan).split('\n').filter(x=>x.trim()).slice(0,20).map(text=>({text,done:false}))})
 stamp('Summary shared');break
 case 'task':{
 requireClient();const t=r.summaries?.find(x=>x.at===+d.at)?.tasks[+d.index];valid(t);t.done=!t.done;stamp(t.done?'Action completed':'Action reopened');break}
 case 'prepare':
 requireClient();r.prepare=str(d.prepare);stamp('Session questions updated');break
 case 'feedback':
 requireClient();valid(r.state==='done'&&[1,2,3,4,5].includes(+d.rating))
 r.feedback={rating:+d.rating,comment:str(d.comment),at:now};stamp('Feedback submitted');break
 case 'eraseRequest':
 requireClient();valid(d.consent);r.eraseRequest=now;log('Deletion review requested');break
 case 'erase':
 requireAdmin();valid(d.code===clientCode(r)&&d.consent&&!isBooked(r)&&!r.paymentLink)
 db.records=db.records.filter(x=>x!==r);db.sessions=db.sessions.filter(x=>x.id!==r.id&&!x.ids?.includes(r.id))
 db.messages=db.messages.filter(m=>m.to!==r.email);db.materials=db.materials?.filter(x=>x.target!==r.id)
 log('Record removed');break
 case 'worksheet':
 requireClient();valid(db.materials?.some(m=>m.live&&m.key===d.key&&[r.id,r.course.id,'all'].includes(m.target)&&materialReleased(m,r)))
 ;(r.worksheets??={})[d.key]=now;stamp('Worksheet completed');break
 default:return false
 }
 return true
}
export function extras(db,roles){
 return {hours:roles.admin?db.hours:undefined,duration:db.hours?.minutes||60,audit:roles.admin?db.audit||[]:undefined,
 materials:(db.materials||[]).filter(m=>roles.admin||m.live&&db.records.some(r=>roles.ids.includes(r.id)&&[r.id,'all',r.course.id].includes(m.target)&&materialReleased(m,r))).map(({pdf,...m})=>m)}
}
export function remind(db,now,send){
 for(const r of db.records){
 const sendOnce=(key,subject,text)=>{
 if((r.sent??={})[key])return
 send(r,subject,text);r.sent[key]=now
 }
 if(isBooked(r)){
 const t=when(r),left=t-now
 if(left>0&&left<=86400000){
 const h=left<=3600000?1:24
 sendOnce(t+'-'+h,'Upcoming appointment',new Date(t).toLocaleString('en-GB',{timeZone:r.zone,timeZoneName:'short'})+' · Open My Journey to join.')
 }}
 if(r.state==='proposal'&&now-r.at>=86400000&&now-r.at<7*86400000)sendOnce('intake','Continue your proposal','Resume your intake in My Journey if you would like to proceed.')
 if(r.completed&&!r.agreed&&now-r.completed>=12*86400000&&now-r.completed<14*86400000)sendOnce('credit','Call credit expires soon','Check the expiry time in your proposal.')
 if(r.follow&&r.follow<=now)sendOnce('follow'+r.follow,'Follow-up due',clientCode(r)+' · Review the client profile in the founder dashboard.')
 }
}
