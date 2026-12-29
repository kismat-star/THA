import {openTimes,operate,extras} from './practice.mjs'
import {phaseOf,phaseMinutes,phaseComplete,integrationDate} from './journey.mjs'
// Shared state machine. Offline preview and server use the same validation rules.
export const day=86400000
export const programmes=[
 {id:'parent',pillar:3,name:'Responsive Parenting',audience:'Parents',prompt:'When did a conversation with your child last take an unexpected turn?',focus:'Think of the moment just before a disagreement. What did each of you need, and what could you say differently next time?',question:'Which family routine would you like to work on?',topics:['Transitions at home','Listening during conflict','Setting a boundary']},
 {id:'work',pillar:5,name:'Professional Vitality',audience:'Professionals',prompt:'Which part of your working week takes more energy than you expect?',focus:'Map the demands of a typical day. Look for a commitment you could renegotiate or a boundary you could make clearer.',question:'What work situation is taking the most energy?',topics:['Workload and priorities','Communication at work','Recovery between tasks']},
 {id:'study',pillar:6,name:'Scholar Mindset',audience:'Scholars',prompt:'What do you do when a difficult assignment stops moving forward?',focus:'Look at a recent setback, the story you told yourself about it and one small way to return to your work.',question:'Which academic challenge would you like to address?',topics:['Starting difficult work','Responding to feedback','Sustaining study routines']}
]
export const titles={proposal:'Proposal available',callDue:'Clarity Call payment',callBooked:'Clarity Call booked',called:'Call completed',review:'Intake in review',declined:'Review complete',agreement:'Service agreement',counter:'Awaiting founder signature',due:'Programme payment',schedule:'Choose a session',booked:'Session booked',done:'Session completed',cancelled:'Cancelled',missed:'No-show'}
export function initial(demo=false){
 const slots=[]
 if(demo)for(let i=1;i<=14;i++){
 const d=new Date(Date.now()+i*day)
 if(d.getUTCDay())for(const h of [5,9,11])slots.push(d.setUTCHours(h,0,0,0))
 }
 return {settings:{intro:'Private consulting for parents, professionals and scholars.',bio:'Prof. Dr. Bhumi Sarvaiya founded The Human Architecture Framework™ and created its illustrated working toolkits.',framework:'A conversation at home, a deadline at work, a difficult exam. Each can reveal a pattern in how you think and act. Private sessions use illustrated exercises to help you notice that pattern and practise a different response.',hero:'building',phone:'',caseNote:'',courses:programmes.map((p,i)=>({...p,price:demo?[625,750,500][i]:0,structure:'Private guided video sessions. Work through an illustrated toolkit, then choose a practical step to try between sessions.'}))},slots,records:[],sessions:[],messages:[]}
}
export function check(ok,msg='This action is unavailable. Refresh your view and try again.'){if(!ok)throw Error(msg)}
function field(x,max=250){check(typeof x==='string'&&x.trim()&&x.length<=max,'Check all required fields and their length.');return x.trim()}
function httpsURL(value){let url;try{url=new URL(value)}catch{}check(url?.protocol==='https:'&&!url.username&&!url.password,'Enter an HTTPS link.');return url.href}
export function credit(r,now=Date.now()){return r.completed && now>=r.completed && now<=r.completed+14*day ? 125:0}
export function available(db,now=Date.now()){
 return openTimes(db,now)
}
export function update(db,roles,action,data={},now=Date.now(),demo=false){
 const admin=roles.admin===true, id=data.id
 const r=db.records.find(x=>x.id===id)
 const allowed=r&&(roles.ids.includes(id)||admin)
 const requireState=(...states)=>check(allowed&&states.includes(r.state))
 const move=(s)=>{r.state=s;r.events.push({at:now,state:s})}
 if(action==='nextPhase'){
  check(admin&&r?.simple&&r.state==='done'&&phaseOf(r)<7&&phaseComplete(r)===phaseOf(r),'Complete the current phase first.')
  if(!r.phaseHistory?.length)r.phaseHistory=[{phase:1,completed:r.events.findLast(e=>e.state==='done')?.at||now,session:r.session,minutes:r.minutes}];r.journeyStart??=r.session;r.phase=phaseOf(r)+1;delete r.session;delete r.sessionUrl;delete r.feedback;r.state='proposal';r.events.push({at:now,state:'proposal'});return r.id
 }
 if(action==='issueCertificate'){
  check(admin&&r?.simple&&phaseComplete(r)===7&&r.state==='done','Complete all seven phases first.')
  check(!r.certificate,'Certificate already issued.')
  r.certificate={at:now,ref:'THA-OCC-'+r.code};return r.id
 }
 if(action==='clarityEnquiry'){check(!admin&&roles.ids.length>=0&&roles.email&&['parent','work','study'].includes(data.course),'Sign in first.');(db.contactEnquiries??=[]).unshift({id:crypto.randomUUID(),name:field(data.name,100),email:roles.email,country:String(data.country||'').slice(0,90),nature:'Consulting Programme Enquiry',message:'Optional Clarity Call requested: '+data.course+' (USD 125, no payment taken in demo).',at:now});db.contactEnquiries=db.contactEnquiries.slice(0,200);return}
 if(action==='proposalRequest'){
  const course=db.settings.courses.find(c=>c.id===data.course)
  check(course&&['parent','work','study'].includes(course.id),'Select a programme.')
  check(data.consent===true||data.consent==='on','Please accept the privacy policy.')
  const address=field(data.email,180).toLowerCase()
  check(/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(address),'Enter a valid email address.')
  const entries=db.contactEnquiries??=[]
  check(!entries.some(e=>e.course===course.id&&e.email===address&&now-e.at<60000),'Please wait one minute before requesting this proposal again.')
  entries.unshift({id:crypto.randomUUID(),at:now,name:field(data.name,100),email:address,country:field(data.country,90),nature:'Private proposal · '+course.name,course:course.id,message:'Pillar '+course.pillar+' · '+course.name+' · Privacy consent recorded',consent:true,delivery:'Manual follow-up'})
  db.contactEnquiries=entries.slice(0,200)
  return
 }
 if(action==='contactEnquiry'){
  check(data.consent,'Accept the privacy notice.');const email=field(data.email,180).toLowerCase();check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email.')
  const nature=field(data.nature,100);check(['Consulting Programme Enquiry','Professional Collaboration','Research & Academic Consultation','Speaking & Professional Engagements','General Enquiry','Other'].includes(nature),'Select an enquiry type.')
  ;(db.contactEnquiries??=[]).unshift({id:crypto.randomUUID(),name:field(data.name,100),email,country:field(data.country,90),nature,message:field(data.message,1200),at:now})
  db.contactEnquiries=db.contactEnquiries.slice(0,200);return
 }
 if(action==='resolveContact'){check(admin);const e=db.contactEnquiries?.find(x=>x.id===id);check(e);e.resolved=true;return}
 if(operate(db,roles,action,data,r,now,demo))return id
 if(action==='simpleBook'){
  check(demo||roles.simple,'Simple booking is enabled only in the test environment.')
  const hasSlot=data.slot!=='request'&&data.slot!==undefined&&data.slot!==''
  const immediate=data.slot==='now'
  const slot=immediate?now:Number(data.slot)
  const zone=field(data.zone,100)
  check(zone==='UTC'||Intl.supportedValuesOf('timeZone').includes(zone),'Select a valid time zone.')
  if(immediate){
   check(admin&&r&&!db.instant,'End the instant session before starting another.')
   const duration=phaseMinutes(r.course.id,phaseOf(r))*60000
   check(!db.records.some(x=>x!==r&&['booked','callBooked'].includes(x.state)&&((x.session||x.call)<now+duration&&(x.session||x.call)+((x.minutes||x.callMinutes)||60)*60000>now)),'Another session overlaps this time.')
  }else if(hasSlot)check(available(db,now).includes(slot),'That time is no longer available. Choose another.')
  let entry=r
  if(entry){
   check(allowed&&hasSlot&&['proposal','review','agreement','counter','due','schedule','called'].includes(entry.state)&&!entry.paymentLink,'This request needs founder assistance.')
  }else{
   check(!admin&&data.consent,'Select a programme and accept the privacy notice.')
   const course=db.settings.courses.find(p=>p.id===data.course)
   check(course,'Select a programme.')
   const email=field(data.email,180).toLowerCase()
   check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email.')
   check(!db.records.some(x=>x.email===email&&x.course.id===course.id&&x.simple&&!(x.state==='done'&&phaseComplete(x)===7)),'You already have an active request for this programme.')
   entry={phase:1,id:crypto.randomUUID(),name:field(data.name,100),email,country:String(data.country||'').slice(0,80),course:{...course},at:now,state:'proposal',simple:true,events:[{at:now,state:'proposal'}]}
   db.seq=(db.seq??db.records.length)+1;entry.code='THA-'+new Date(now).getUTCFullYear()+'-'+String(db.seq).padStart(4,'0')
   db.records.unshift(entry);roles.ids.push(entry.id)
  }
  if(hasSlot){
   const minutes=phaseMinutes(entry.course.id,phaseOf(entry)), gap=(db.hours?.buffer||0)*60000
   check(immediate||phaseOf(entry)!==7||slot>=integrationDate(entry),'The integration call opens four weeks after the 90-day journey.')
   check(!db.records.some(x=>x!==entry&&['booked','callBooked'].includes(x.state)&&((x.session||x.call)<slot+minutes*60000+gap&&(x.session||x.call)+((x.minutes||x.callMinutes)||60)*60000+gap>slot)),'This phase needs a longer free appointment. Choose another time.')
   entry.zone=zone;entry.minutes=minutes;entry.session=slot;entry.state='booked';entry.journeyStart??=slot;entry.events.push({at:now,state:'booked'})
  }
  return entry.id
 }
 if(action==='enquire'){
  let course=db.settings.courses.find(p=>p.id===data.course)
  check(course&&data.consent,'Select a programme and accept the privacy notice.')
  let email=field(data.email,180).toLowerCase()
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email.')
  const record={id:crypto.randomUUID(),name:field(data.name,100),email,country:field(data.country,90),course:{...course},at:now,state:'proposal',events:[{at:now,state:'proposal'}]}
  db.seq=(db.seq??db.records.length)+1;record.code='THA-'+new Date(now).getUTCFullYear()+'-'+String(db.seq).padStart(4,'0');db.records.unshift(record);roles.ids.push(record.id);return record.id
 }
 if(action==='programmeSettings'){
 check(admin)
 for(const c of db.settings.courses){c.focus=field(data[c.id+'Focus'],1000);c.structure=field(data[c.id+'Structure'],1600);const price=Number(data[c.id+'Price']);check(Number.isInteger(price)&&price>=0&&price<=1000000&&(price===0||price>=125),'Choose a valid programme fee.');c.price=price}
 return
 }
 if(action==='settings'){
  check(admin)
  const s=db.settings
  for(let k of ['intro','bio','framework'])s[k]=field(data[k],1600)
  s.phone=(data.phone||'').trim();check(!s.phone||/^[1-9]\d{6,14}$/.test(s.phone),'Use the complete international number with digits only.')
  s.caseNote=String(data.caseNote||'').trim().slice(0,1600)
  check(['building','tools','parent','work','study','foundation','structure','tower'].includes(data.hero));s.hero=data.hero
  for(const p of s.courses){
   p.price=Number(data[p.id+'Price']);check(Number.isInteger(p.price)&&p.price>=0&&p.price<=1000000&&(p.price===0||p.price>=125),'Set a whole USD amount of at least 125 or enter 0 to leave pricing pending.')
   p.focus=field(data[p.id+'Focus'],1000);p.structure=field(data[p.id+'Structure'],1600)
  }
  return
 }
 if(action==='slot'||action==='remove'){
  check(admin);const slot=Number(data.slot)
  if(action==='slot'){check(Number.isSafeInteger(slot)&&slot>now+3600000&&slot<now+366*day&&!db.slots.some(s=>Math.abs(s-slot)<((db.hours?.minutes||60)+(db.hours?.buffer||0))*60000),'Choose a time more than an hour ahead, at least an hour from other slots, within a year.');db.slots.push(slot)}
  else{check(available(db,now).includes(slot));db.slots=db.slots.filter(s=>s!==slot)}
  return
 }
 check(allowed)
 switch(action){
 case 'reserve':
 case 'book':{
  const call=action==='reserve'
  if(call)requireState('proposal','callDue');else requireState('schedule')
  if(call&&r.state==='callDue')check(r.hold<=now&&!r.paymentLink,'This booking is already awaiting payment.')
  const s=Number(data.slot);check(available(db,now).includes(s),'That time is no longer available. Choose another.')
  r.zone=field(data.zone,100);check(Intl.supportedValuesOf('timeZone').includes(r.zone)||r.zone==='UTC','Select a listed time zone.')
  if(call){r.callMinutes=db.hours?.minutes||60;r.call=s;r.hold=now+20*60000;move('callDue')}
  else{r.minutes=db.hours?.minutes||60;r.session=s;move('booked')}
  break
 }
 case 'release':requireState('callDue');check(!r.paymentLink,'Reconcile the payment link before releasing.');delete r.call;move('proposal');break
 case 'paid':
  requireState('due','callDue');check(demo||roles.verifiedPayment)
  if(r.state==='callDue'){
   check(now<=r.hold,'This hold expired. Contact the founder if you paid.');r.callPaid=now;move('callBooked')
  }else{r.paid=now;move('schedule')}
  if(r.paymentLink){(r.receipts??=[]).push(r.paymentLink);delete r.paymentLink}
  break
 case 'complete':
  check(admin);requireState('callBooked','booked')
  check(demo||now>=(r.state==='booked'?r.session:r.call),'Wait until the appointment takes place.')
  if(r.state==='callBooked'){r.completed=now;move('called')}else{
   if(r.simple){r.phase??=1;const list=r.phaseHistory??=[];check(!list.some(x=>x.phase===phaseOf(r)),'This phase was already completed.');list.push({phase:phaseOf(r),completed:now,session:r.session,minutes:r.minutes});r.journeyStart??=r.session}
   move('done')
  }
  break
 case 'intake':
  requireState('proposal','called');check(data.consent&&r.course.topics.includes(data.topic),'Select a focus and confirm consent.')
  r.intake={topic:data.topic,context:field(data.context,1400),goal:field(data.goal,900),at:now}
  move(r.completed?'agreement':'review');break
 case 'accept':case 'decline':
  check(admin);requireState('review');move(action==='accept'?'agreement':'declined');break
 case 'links':
  check(admin)
  if(data.sign){requireState('agreement');r.sign=httpsURL(data.sign)}
  if(data.meet){requireState('booked','callBooked');r[r.state==='booked'?'sessionUrl':'callUrl']=httpsURL(data.meet)}
  break
 case 'sign':
  requireState('agreement');check(demo&&data.consent);r.clientSigned=now;move('counter');break
 case 'signed':
  check(admin);requireState(...(demo?['counter']:['agreement']))
  check(data.consent,'Confirm both signatures first.')
  r.agreementRef=field(data.ref,150);r.agreed=now
  r.credit=credit(r,now);r.amount=r.course.price?r.course.price-r.credit:null
  move(r.amount===0?'schedule':'due');break
 case 'setFee':
  check(admin&&r.course.price===0&&Number.isInteger(+data.fee)&&+data.fee>=125&&+data.fee<=1000000)
  r.course.price=+data.fee;if(r.state==='due')r.amount=r.course.price-r.credit;break
 default:check(false)
 }
 return r.id
}
export function view(db,roles,now=Date.now()){
 const {courses,...rest}=db.settings
 return {...extras(db,roles),contactEnquiries:roles.admin?db.contactEnquiries||[]:undefined,admin:roles.admin,settings:{...rest,courses:roles.admin?courses:courses.map(({price,structure,...p})=>p)},records:roles.admin?db.records:db.records.filter(r=>roles.ids.includes(r.id)).map(({agreementRef,receipts,signingId,note,follow,followText,sent,...r})=>({...r,invited:!!signingId})),slots:available(db,now),messages:roles.admin?db.messages.map(({to,status,subject,at})=>({to,status,subject,at})):[]}
}
