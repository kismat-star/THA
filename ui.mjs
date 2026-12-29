import {initial,update,view,credit,titles,day} from './lib/flow.mjs'
import {openRoom} from './room.mjs'
import {practiceUI,prepareData,saveBlob} from './practice-ui.mjs'
import {isBooked,when,clientCode} from './lib/practice.mjs'
import {website,publicProgrammes} from './lib/client-content.mjs'
import {phases,phaseOf,phaseMinutes,phaseComplete,integrationDate,phaseResources,materialReleased} from './lib/journey.mjs'
export function mount(root,offline=false,assets={}){
const original=root.innerHTML, storageKey='tha-practice-5'
let panels,ticker,closeRoom,db,roles={ids:[],admin:false},state,loading=false,flash='',dirty=false,stagingSeen=false,chosenCourse=''
if(offline){
 try{const saved=JSON.parse(localStorage.getItem(storageKey));db=saved?.db;roles.ids=saved?.ids||[]}catch{}
 db??=initial(true)
}
const $=s=>root.querySelector(s)
root.addEventListener('click',e=>{const b=e.target.closest('[data-certificate]');if(b)certificatePrint(b.dataset.certificate)})
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const img=k=>assets[k]||'/'+k+'.webp'
const link=(route,text,cls='action')=>`<a class="${cls}" href="#${route}">${text} <span aria-hidden="true">→</span></a>`
const label=t=>`<div class="label">${t}</div>`
const btn=(action,text,id='',cls='action')=>`<button class="${cls}" type="button" data-action="${action}" data-id="${id}">${text}</button>`
const input=(key,title,type='text',val='',extra='')=>`<label>${title}<input name="${key}" type="${type}" value="${escape(val)}" ${extra} ${extra.includes('optional')?'':'required'}></label>`
const area=(key,title,val='',limit=1400,optional=false)=>`<label>${title}<textarea name="${key}" rows="4" maxlength="${limit}" ${optional?'':'required'}>${escape(val)}</textarea></label>`
const consent=t=>`<label class="tick"><input type="checkbox" name="consent" required>${t}</label>`
const select=(key,title,options,current='')=>`<label>${title}<select name="${key}" required>${options.map(([v,t])=>`<option value="${escape(v)}" ${v===current?'selected':''}>${escape(t)}</option>`).join('')}</select></label>`
const form=(act,fields,submit,id='')=>`<form data-action="${act}" data-id="${id}">${fields}<button class="action">${submit} <span>→</span></button></form>`
const displayDate=(n,z)=>new Date(n).toLocaleString('en-GB',{timeZone:z,weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'})
const usd=x=>'US$'+x.toLocaleString('en-US')
const p=t=>`<p>${t}</p>`
const heading=t=>`<h3>${t}</h3>`
const ext=(url,t)=>`<a class="line" target="_blank" rel="noopener noreferrer" href="${escape(url)}">${t} ↗</a>`
const notice=()=>offline?'<p class="warn">Offline demonstration · Use fictional details only. Saved in this browser. No messages, signatures, bookings or payments leave this device.</p>':state.demoLogin?'<p class="warn">Public test demo · Shared test credentials. Use fictional information only; never enter private client records.</p>':'<p class="warn">Private staging · Test information only. Payment links are in test mode.</p>'
const sub=(eyebrow,title,left,right)=>`<section class="wrap panel">${label(eyebrow)}<h1>${title}</h1><div class="columns"><div>${left}</div><div>${right}</div></div></section>`
const figure=(k,alt)=>`<img class="art" src="${img(k)}" alt="${alt}">`
let zone=Intl.DateTimeFormat().resolvedOptions().timeZone
const zones=Intl.supportedValuesOf('timeZone')
const kit=()=>practiceUI({state,offline,escape,link,heading,p,form,input,area,select,consent,btn,displayDate,usd,zone,figure,titles,isBooked,when,clientCode})
if(!zones.includes(zone))zone='UTC'
function unavailableCheckout(){return p('Test checkout is unavailable. Please contact the founder. No payment has been taken by this page.')}
function booking(r,call){
 if(call&&!offline&&!state.testCheckoutReady)return heading('Private Clarity Call')+unavailableCheckout()
 const opts=state.slots.map(t=>[t,displayDate(t,zone)])
 return heading(call?'Choose a Private Clarity Call':'Book your first guided session')+(call?p('US$125 · We hold your selection for 20 minutes while you complete payment.'):'')+(opts.length?form(call?'reserve':'book',select('zone','Your time zone',['UTC',...zones].map(v=>[v,v.replaceAll('_',' ')]),zone)+select('slot','Available appointments',opts),call?'Hold appointment':'Confirm appointment',r.id):p('There are no open times. Please check again later.'))
}
function intake(r){
 return heading('Your intake')+form('intake',select('topic','Focus for the session',r.course.topics.map(x=>[x,x]))+area('context',r.course.question)+area('goal','What would you like to change?','',900)+consent('I agree to share this intake with the founder for programme planning.'),r.completed?'Continue to agreement':'Submit for review',r.id)
}
const copyLine=(t)=>t.length<115&&t===t.toUpperCase()&&/[A-Z]/.test(t)?'<h3>'+escape(t)+'</h3>':p(escape(t))
const clientCopy=(lines)=>lines.filter(t=>!/^Explore (Your Journey|Approach & Expertise|Responsive Parenting|Professional Vitality|Scholar Mindset)$/.test(t)).map(copyLine).join('')
function editorial(lines){let groups=[],group=null;for(const line of lines){if(line.length<115&&line===line.toUpperCase()&&/[A-Z]/.test(line)){group={title:line,body:[]};groups.push(group)}else{if(!group){group={title:'',body:[]};groups.push(group)}group.body.push(line)}}return groups.map((g,i)=>i<2?'<section class="editorial-block">'+(g.title?'<h2>'+escape(g.title)+'</h2>':'')+clientCopy(g.body)+'</section>':'<details class="editorial-section"><summary>'+escape(g.title||'More details')+'</summary>'+clientCopy(g.body)+'</details>').join('')}
const editorialPage=(labelText,title,subtitle,lines,cta='')=>'<section class="wrap editorial"><div class="editorial-intro">'+label(labelText)+'<h1>'+escape(title)+'</h1>'+p(escape(subtitle))+'</div>'+editorial(lines)+cta+'</section>'
function programProposal(c){const copy=state.programmeProposals?.[c];if(!copy)return '';return '<details class="editorial-section"><summary>Private programme proposal</summary>'+clientCopy(copy.slice(0,6))+'<div class="proposal-copy">'+editorial(copy.slice(6))+'</div>'+p('The optional Clarity Call is a separate request. No payment will be taken in the demo.')+btn('clarityEnquiry','Request initial Clarity Call',c,'plain')+'</details>'}
const policy={
 privacy:['Privacy policy','The enquiry uses your name, email, country and selected programme. Intake responses are intended only for you and the founder. Avoid naming a child or including sensitive medical details.','This is a draft for review. The offline demonstration saves fictional records in this browser until reset. The staging service uses a session cookie and a local database. Data retention, provider disclosures and privacy contacts require founder approval.'],
 terms:['Website terms','This demonstration is for evaluation. It cannot create a paid appointment or a binding service agreement.','The programme proposal and signed service agreement will set out fees, scheduling and cancellation terms. These terms await the founder’s review.'],
 disclaimer:['Professional disclaimer','The examples demonstrate reflective consulting exercises. They do not offer a diagnosis, treatment or a guaranteed outcome.','The final scope of professional services must be confirmed in the client agreement.'],
 insights:['Client experiences','Client stories will appear here only after approval and permission to publish.','']
}
function payment(r,call){
 const amount=call?125:r.amount
 return heading(call?'Confirm your Clarity Call':'Programme payment')+(call?p(displayDate(r.call,r.zone)+' · Hold ends '+displayDate(r.hold,r.zone)):p('Programme fee '+(r.course.price?usd(r.course.price):'pending')+' · Call credit '+usd(r.credit)))+
 (amount?p('<strong>Amount due '+usd(amount)+'</strong>')+(offline?btn('paid','Simulate payment',r.id):!state.testCheckoutReady?(r.paymentLink?p('Payment verification is unavailable. Contact the founder before trying again.'):unavailableCheckout()):r.paymentLink?ext(r.paymentLink.url,'Open Razorpay test checkout')+btn('verify','Verify payment',r.id):btn('checkout','Create test payment link',r.id)):p('The founder needs to confirm your fee.'))+
 (call&&!r.paymentLink?btn('release','Release this time',r.id,'plain'):'')
}
function journey(r,path){
 let k=r.state, body=''
 if(k==='proposal'||k==='called'){
 if(path==='direct'||k==='called')body=(k==='called'?p(credit(r)?'US$125 credit available through '+displayDate(r.completed+14*day,r.zone)+'.':'Your call credit period has ended.'):'')+intake(r)
 else if(path==='call')body=booking(r,true)
 else body=heading('How would you like to begin?')+p('Submit a short intake for review within 24 hours.')+link('proposal/'+r.id+'/direct','Direct enrolment')+'<hr>'+p('Talk through your questions first. Enrol within 14 days of the completed call to receive a US$125 credit.')+link('proposal/'+r.id+'/call','Private Clarity Call · US$125','secondary')
 }else if(k==='review')body=p('Your intake is ready for the founder’s review. Allow up to 24 hours.')+btn('view','Refresh status',r.id)
 else if(k==='declined')body=p('The founder has not accepted this request. Please contact the founder for further guidance.')+link('contact','Contact')
 else if(k==='agreement')body=heading('Client Service Agreement')+(offline?form('sign',p('Sample only. The agreed programme covers guided sessions and illustrated exercises. This step demonstrates the signing order and has no legal effect.')+consent('Simulate the client signature on this example.'),'Simulate client signature',r.id):r.invited||r.signingId?p('Check your inbox for the Zoho Sign invitation. Both signatures are required.')+btn('checkSign','Refresh signature status',r.id):r.sign?ext(r.sign,'Open signing invitation'):p('Your signing invitation is being prepared.'))
 else if(k==='counter')body=p('Waiting for the founder to countersign.')
 else if(['due','callDue'].includes(k))body=payment(r,k==='callDue')
 else if(k==='schedule')body=booking(r,false)
 else if(['booked','callBooked'].includes(k)){
 const call=k==='callBooked',url=call?r.callUrl:r.sessionUrl
 body=heading(offline?'Sample confirmation':'Appointment confirmed')+p(displayDate(call?r.call:r.session,r.zone)+' · '+escape(r.zone))+p(call?'Clarity Call · US$125':r.course.name+' · '+usd(r.amount))+(url?ext(url,'Join Zoom session'):(offline?'<details><summary>Preview Zoom invitation</summary>'+p('Private consultation · '+((call?r.callMinutes:r.minutes)||60)+' minutes · '+displayDate(call?r.call:r.session,r.zone)+' '+escape(r.zone))+p('Sample only. No meeting was created.')+'</details>':p('Use Video + workbook at the scheduled time.')))+btn('calendar','Save calendar event',r.id,'secondary')
 }else body=p('Your guided session has finished. Keep your completed toolkit for your own reference.')
 if(['booked','callBooked'].includes(k))body=link('room/'+r.id,'Video + workbook')+body
 if(['booked','done'].includes(k))body+=resources(r.course.id)
 if(['missed','cancelled'].includes(k))body=p('Choose a new time below. Your existing payment is still on record.')
 const left=panels.progress(r)+notice()+heading('Private programme proposal')+p(escape(r.course.structure))+p('<strong>'+(r.course.price?usd(r.course.price)+(offline?' · Illustrative price':''):'Fee awaiting confirmation')+'</strong>')+p('Prepared for '+escape(r.name))+'<hr>'+link('resume','My Journey','line')
 return sub('Pillar 0'+r.course.pillar,r.course.name,left,label(titles[k])+body+(offline?'<hr>'+link('admin/'+r.id,'Switch to founder view','line'):''))
}
function manage(r){
 let k=r.state
 let acts=''
 if(k==='review')acts=btn('accept','Accept intake',r.id)+btn('decline','Decline',r.id,'plain')
 if(!offline&&k==='agreement')acts=form('links',input('sign','Zoho Sign invitation URL','url',r.sign),'Save signing invitation',r.id)
 if(k==='counter'||!offline&&k==='agreement')acts+=form('signed',input('ref','Agreement reference','text',offline?'DEMO-AGREEMENT':'')+consent(offline?'Simulate countersigning.':'I verified both signatures in the signing service.'),'Confirm agreement',r.id)
 if(!offline&&k==='agreement')acts=r.signingId?btn('checkSign','Check both signatures in Zoho',r.id):(!r.sign?form('requestSign',consent('Send the approved Zoho Sign template to both parties.'),'Request signatures',r.id)+'<hr>':'')+acts
 if(k==='booked'||k==='callBooked')acts=p(displayDate(r.session||r.call,r.zone))+(offline?'':form('links',input('meet','Zoom meeting URL','url',k==='booked'?r.sessionUrl:r.callUrl),'Save meeting link',r.id))+btn('complete',k==='booked'?'Mark session complete':'Mark call complete',r.id)
 if(!offline&&isBooked(r))acts+='<div class="memo"><button type="button" class="line" data-invite="'+r.id+'">Create private client link</button><p>Single use. Send only to the booked client. A new link replaces any unused one.</p><div class="invitation" role="status"></div></div>'
 if(!r.course.price)acts+=form('setFee',input('fee','Programme USD','number','','min="125"'),'Set fee for enquiry',r.id)
 if(!offline&&['booked','callBooked'].includes(k)&&state.providers?.zoom&&!(k==='booked'?r.sessionUrl:r.callUrl))acts+=form('createMeeting',consent('I checked Zoom and found no existing meeting for this booking.'),'Create Zoom meeting',r.id)
 if(['booked','callBooked'].includes(k))acts=link('room/'+r.id+'/founder','Video + workbook')+acts
 if(compact())acts=sessionCard(r,true)
 return sub('Founder workspace',escape(r.name),link('admin','All enquiries','line')+heading(r.course.name)+p(escape(r.email)+' · '+escape(r.country))+p(compact()?statusFor(r):titles[k])+(state.clientProfiles?.[r.id]?p(escape([state.clientProfiles[r.id].phone,state.clientProfiles[r.id].country,state.clientProfiles[r.id].zone,state.clientProfiles[r.id].language].filter(Boolean).join(' · '))):'')+(r.intake?heading(escape(r.intake.topic))+p(escape(r.intake.context))+p('Goal · '+escape(r.intake.goal))+p('Received '+displayDate(r.intake.at)):'')+(r.callPaid?p('Call received · US$125'):'')+(r.agreed?p('Agreed · '+escape(r.agreementRef)+' · Credit '+usd(r.credit)):'')+(r.paid?p('Programme paid · '+usd(r.amount)):'')+r.events.map(e=>'<div class="history">'+displayDate(e.at)+' · '+titles[e.state]+'</div>').join(''),heading('Next action')+(acts||p('No action required from the founder.'))+(offline?'<hr>'+link('proposal/'+r.id,'Return to client view'):''))
}
function resources(course){
 const download=(key,title)=>'<p><a class="line" download="'+key+'.pdf" href="'+(assets[key]||'/'+key+'.pdf')+'">'+title+' ↓</a></p>'
 return '<hr>'+heading('Sample toolkits')+p('Open in Acrobat Reader and save a copy to keep your answers. Your entries stay in the PDF.')+download('THA-Workbook','Illustrated workbook · 9 pages')+state.settings.courses.filter(c=>!course||course===c.id).map(c=>download(c.name.replaceAll(' ','-')+'-Client',c.name+' · 2 pages')).join('')
}
function dashboard(tab,filter){
 const s=state.settings
 const nav=`<div class="tabs">${[['','Overview'],['clients','Clients'],['follow','Follow-ups'],['tools','Toolkits'],['reports','Reports'],['audit','Activity'],['calendar','Calendar'],['sessions','Sessions & PDFs'],['programmes','Programmes'],['edit','Website management'],['payments','Payments'],['mail','Email log'],['notifications','Updates'],['settings','Settings'],['profile','My profile']].map(([k,v])=>`<a class="${(tab||'')===k?'active':''}" href="#admin/${k}">${v}</a>`).join('')}</div>`
 let html=''
 if(tab==='profile')html=accountProfile()
 else if(tab==='programmes')html=heading('Programme management')+p('90-day core programme: Phase 1 is 90 minutes; Phases 2–6 are 75 minutes for parenting or 50 minutes for professional and scholar. Phase 7 is a 30-minute integration call four weeks later.')+form('programmeSettings',s.courses.map(c=>heading(escape(c.name))+input(c.id+'Price','Future programme fee (USD)','number',c.price,'min="0" max="1000000"')+area(c.id+'Focus','Public description',c.focus,1000)+area(c.id+'Structure','Programme details',c.structure,1600)).join(''),'Save programmes')
 else if(tab==='notifications')html=heading('Website enquiries')+((state.contactEnquiries||[]).length?state.contactEnquiries.map(e=>'<article class="simple-session">'+heading(escape(e.name)+' · '+escape(e.nature))+p(escape(e.email)+' · '+escape(e.country))+p(escape(e.message))+(e.delivery?p(escape(e.delivery)):'')+(e.resolved?p('Resolved'):btn('resolveContact','Mark resolved',e.id,'plain'))+'</article>').join(''):p('No general enquiries.'))+'<hr>'+heading('Recent activity')+((state.audit||[]).length?state.audit.slice(0,30).map(a=>'<div class="row"><span>'+escape(a.event)+' &middot; '+escape(a.by)+'</span><small>'+displayDate(a.at,zone)+'</small></div>').join(''):p('No recent activity.'))
 else if(tab==='settings')html=heading('Account & integrations')+p((state.demoLogin?'Public test demo. Shared test credentials are not secure. Use fictional client information only.':'Private staging.')+' Email, signatures and payments are disabled for the current simplified consultation flow.')+p('Video consultations and interactive toolkits use the built-in room.')+link('admin/profile','Manage your profile','line')+link('admin/edit','Website management','line')+link('admin/calendar','Availability','line')
 else if(panels.extraTab(tab))html=panels.extraTab(tab)
 else if(tab==='edit')html=panels.profile()+form('settings',area('intro','Homepage introduction',s.intro,1600)+'<input type="hidden" name="hero" value="'+escape(s.hero)+'">'+area('bio','Founder biography',s.bio,1600)+area('framework','About the framework',s.framework,1600)+input('phone','WhatsApp number with country code','tel',s.phone,'data-optional')+area('caseNote','Approved case insight (leave blank to hide)',s.caseNote,1600,true)+s.courses.map(c=>heading(c.name)+input(c.id+'Price','USD · future proposals','number',c.price,'min="0" max="1000000"')+area(c.id+'Focus','Public introduction',c.focus,1000)+area(c.id+'Structure','Private proposal and inclusions',c.structure,1600)).join(''),'Save website changes')
 else if(tab==='sessions'&&compact()){
 const active=state.records.filter(r=>isBooked(r)||canSchedule(r)||r.simple&&r.state==='done').sort((a,b)=>(when(a)||Infinity)-(when(b)||Infinity))
 html=heading('Sessions & requests')+(active.length?active.map(r=>sessionCard(r,true)).join(''):p('No active sessions or requests.'))+'<hr>'+link('admin/calendar','Manage availability','line') +resources()+heading('Scholar Mindset: actual Phase 1')+p('<a class="line" href="/Scholar-Mindset-Phase-1.pdf" download>Site Survey · 11 fillable pages</a>')+p('<a class="line" href="/Scholar-Pattern-Observation.pdf" download>Pattern Observation Tool · 2 fillable pages</a>')
 }
 else if(tab==='sessions'){
 const status=ok=>offline?'Offline simulation':ok?'Configuration present · connection unverified':'Setup required'
 html=(offline?link('room/sample','Try video + workbook'):'')+heading('Zoom')+p(status(state.providers?.zoom))+p('Open a booking to review its invitation. Check Zoom for an existing meeting before creating another.')+heading('Zoho Sign')+s.courses.map(c=>p(c.name+' · '+status(state.providers?.sign[c.id]))).join('')+heading('Agreements and bookings')
 const list=state.records.filter(r=>['agreement','counter','booked','callBooked'].includes(r.state))
 html+=(list.length?list.map(r=>link('admin/'+r.id,escape(r.name)+' · '+titles[r.state],'row')).join(''):p('No active agreements or bookings.')) +resources()+heading('Scholar Mindset: actual Phase 1')+p('<a class="line" href="/Scholar-Mindset-Phase-1.pdf" download>Site Survey · 11 fillable pages</a>')+p('<a class="line" href="/Scholar-Pattern-Observation.pdf" download>Pattern Observation Tool · 2 fillable pages</a>')
 }
 else if(tab==='calendar')html=panels.schedule()+heading('Availability')+form('slot',input('slot','New time · '+zone,'datetime-local'),'Add appointment')+state.slots.map(t=>`<div class="row">${displayDate(t)} ${btn('remove','Remove',t,'plain')}</div>`).join('')+heading('Reserved appointments')+state.records.map(r=>[r.call,r.session].filter(Boolean).map(x=>link('admin/'+r.id,displayDate(x)+' · '+escape(r.name),'row')).join('')).join('')
 else if(tab==='mail')html=heading('Delivery activity')+(offline?p('Email is disabled in this demonstration.'):btn('retry','Process reminders and retry mail'))+state.messages.map(m=>p(escape(m.to)+' · '+escape(m.subject)+' · '+m.status)).join('')
 else{
 const pay=tab==='payments'
 html=(pay&&!offline&&!state.testCheckoutReady?p('Test checkout is off. Set RZ_KEY and RZ_SECRET in the server environment using Razorpay test credentials, then restart the server.'):'' )+(!tab?panels.overview():'')+heading(pay?'Payments & credits':'Programme enquiries')+select('stage','Stage',[['any','All stages'],['agreements','All agreements'],...Object.entries(titles)],filter||'any')+input('search','Filter by client ID, name, email or programme','search','','data-optional')+'<div id="records">'+state.records.map(r=>compact()&&!pay?'<div class="row" data-stage="'+r.state+'"><a href="#admin/'+r.id+'"><small>'+clientCode(r)+'</small><br><b>'+escape(r.name)+'</b><br>'+escape(r.email)+'</a><span>'+escape(r.course.name)+'<br>'+statusFor(r)+'</span>'+quickSession(r)+'</div>':`<a class="row" data-stage="${r.state}" href="#admin/${r.id}"><span><small>${clientCode(r)}</small><br><b>${escape(r.name)}</b><br>${escape(r.email)}</span><span>${r.course.name}<br>${pay?'Call '+usd(r.callPaid?125:0)+' · Credit '+usd(r.credit||0)+' · Programme '+usd(r.paid?r.amount:0):titles[r.state]}</span>↗</a>`).join('')+'</div>'+(!state.records.length?p('No enquiries yet. Select a programme to try the client journey.')+link('programmes','Explore programmes','line'):'')
 }
 return `<section class="wrap panel desk">${label('Founder workspace')}<h1>Practice overview</h1>${notice()}${!offline&&(!tab||tab==='sessions')?(state.instant?link('room/'+state.instant.id+'/founder','Resume instant session')+' '+btn('finishInstant','End instant session',state.instant.id,'plain'):btn('instant','Start instant session')):''}${offline&&!state.records.length?btn('seed','Load five sample journeys'):''}<div class="officegrid">${nav}<div class="workspace">${html}</div></div>${offline?btn('reset','Reset sample workspace','','plain'):btn('logout','Sign out','','plain')}</section>`
}


 // Staging: one-page booking and session management. Legacy signed/payment records remain intact.
 const compact=()=>offline||state.staging||stagingSeen
 const slotOptions=()=>state.slots.map(t=>[String(t),displayDate(t,zone)])
 const zoneField=()=>'<input type="hidden" name="zone" value="'+escape(zone)+'">'
 const card=(title,body)=>'<article class="simple-card"><h2>'+title+'</h2>'+body+'</article>'
 const top=(title,desc,body,logout=true)=>'<section class="wrap simple-panel"><div class="simple-heading"><div><h1>'+title+'</h1>'+p(desc)+'</div>'+(logout&&!offline?btn('logout','Sign out','','plain'):'')+'</div>'+body+'</section>'
 const canSchedule=r=>['proposal','review','agreement','counter','due','schedule','called'].includes(r.state)&&!r.paymentLink
 const statusFor=r=>isBooked(r)?'Booked':r.state==='done'?(r.simple&&phaseComplete(r)<7?'Phase completed':'Completed'):r.state==='called'?'Completed call':r.state==='cancelled'?'Cancelled':r.state==='missed'?'Missed':canSchedule(r)?'Awaiting booking':'Needs assistance'
 const slotsFor=r=>slotOptions().filter(([t])=>phaseOf(r)!==7||Number(t)>=integrationDate(r));const scheduling=r=>slotsFor(r).length?form('simpleBook',zoneField()+select('slot','Choose an available time',slotsFor(r)),'Confirm booking',r.id):p(phaseOf(r)===7?'Integration call: four weeks after the 90-day programme. Waiting for eligible times.':'Waiting for available times.')
 function quickSession(r){
  if(canSchedule(r))return '<form data-action="simpleBook" data-id="'+r.id+'" style="margin:0">'+zoneField()+'<input type="hidden" name="slot" value="now"><button type="submit" class="plain">Start now</button></form>'
  if(isBooked(r)&&(offline||Date.now()>=when(r)-900000&&Date.now()<when(r)+7200000))return link('room/'+r.id+'/founder','Join video + PDF','line')
  return link('admin/'+r.id,'View','line')
 }
 function phaseProgress(r){if(!r.simple)return '';const n=phaseComplete(r);return '<div class="phase-progress"><div class="phase-head"><strong>'+n+' of 7 phases completed</strong><span>'+Math.round(n/7*100)+'%</span></div><div class="phase-track">'+phases.map(([verb,stage],i)=>'<div class="phase-step '+(i<n?'done':i+1===phaseOf(r)?'current':'')+'"><b>'+(i+1)+'</b><span>'+verb+'</span></div>').join('')+'</div>'+p('Phase '+phaseOf(r)+' - '+escape(phases[phaseOf(r)-1][1])+' · '+phaseMinutes(r.course.id,phaseOf(r))+' min')+(r.certificate?'<p><strong>Occupancy Certificate issued</strong> · '+escape(r.certificate.ref)+'</p>':'')+'</div>'}
 function phaseDownloads(r){return phaseResources(r).map(m=>m.pending?p(escape(m.name)+' — awaiting founder upload'):'<p><a class="line" href="/'+m.key+'.pdf" download>'+escape(m.name)+' ↓</a></p>').join('')}
 function cert(r){if(!r.certificate)return '';return '<button class="plain" type="button" data-certificate="'+escape(r.id)+'">Print Occupancy Certificate</button>'}
 function sessionCard(r,admin=false){
  const at=when(r),booked=isBooked(r),ready=booked&&(offline||Date.now()>=at-900000&&Date.now()<at+7200000)
  const title=escape(r.course.name||'Private session')
  const name=admin?p('<strong>'+escape(r.name)+'</strong> &middot; '+escape(r.email)):''
  let controls=''
  if(booked){
   controls=p('<strong>'+displayDate(at,zone)+'</strong>')+(ready?link('room/'+r.id+(admin?'/founder':''),'Join video + PDF'):p(Date.now()>=at+7200000?'Session time has passed.':'Join opens 15 minutes before the session.'))
   if(admin&&!offline&&at+7200000>Date.now())controls+='<div class="simple-invite"><button type="button" class="plain" data-invite="'+r.id+'">Copy client invite</button><div class="invitation" role="status"></div></div>'
   if(admin&&(offline||Date.now()>=at))controls+=btn('complete','Mark complete',r.id,'plain')
   if(at>Date.now())controls+='<details><summary>Change or cancel</summary>'+(state.slots.length?form('replaceTime',select('slot','New time',slotOptions()),'Reschedule',r.id):'')+form('cancel',consent('Confirm cancellation'),'Cancel booking',r.id)+'</details>'
  }else if(canSchedule(r))controls=(admin?form('simpleBook',zoneField()+'<input type="hidden" name="slot" value="now">','Start now',r.id):'')+scheduling(r)
  else if(r.state==='done'&&r.simple){controls=admin?(phaseComplete(r)<7?btn('nextPhase','Release next phase',r.id):!r.certificate?btn('issueCertificate','Issue completion certificate',r.id):cert(r)):phaseComplete(r)<7?p('Your guide will release the next phase.'):cert(r);controls+=phaseDownloads(r)}
  else if(['cancelled','missed'].includes(r.state)&&r.pendingKind&&state.slots.length)controls=form('rebook',select('slot','New time',slotOptions()),'Book again',r.id)
  else if(!['done','called','cancelled','missed'].includes(r.state))controls=p('Contact the founder about this earlier booking.')
  return '<article class="simple-session"><div class="simple-session-head"><h3>'+title+'</h3><span class="simple-status">'+statusFor(r)+'</span></div>'+name+phaseProgress(r)+controls+'</article>'
 }
 function clientHome(course){
  const records=state.records.filter(r=>!r.guest)
  const available=slotOptions()
  const eligible=state.settings.courses.filter(c=>!records.some(r=>r.simple&&r.course.id===c.id&&!(r.state==='done'&&phaseComplete(r)===7)))
  const fields=eligible.length?form('simpleBook',input('name','Your name','text',profile().name||records[0]?.name||'','maxlength="100"')+select('course','Programme',eligible.map(c=>[c.id,c.name]),eligible.some(c=>c.id===course)?course:eligible[0].id)+zoneField()+select('slot','Appointment',available.length?[...available,['request','Request another time']]:[['request','Request a time']])+consent('I agree to the use of my details for this session.')+link('privacy','Privacy policy','line'),available.length?'Book session':'Request session'):p('Your active programmes are listed here.')
  return top('My Journey',offline?'Sample consultations':'Welcome, '+escape(accountName()),(state.demoLogin?'<p class="warn">Test demo only. Do not enter real or sensitive information.</p>':'')+'<div class="portal-stats"><div><strong>'+records.filter(r=>isBooked(r)).length+'</strong><span>Booked</span></div><div><strong>'+records.filter(r=>canSchedule(r)).length+'</strong><span>Awaiting booking</span></div><div><strong>'+records.filter(r=>r.state==='done').length+'</strong><span>Completed</span></div></div><div class="simple-grid">'+card('Book a session',fields+(course?programProposal(course):''))+card('My sessions','<div id="portal-session-list">'+portalSessions()+'</div>'+(!offline?btn('view','Refresh sessions','','plain'):''))+'</div>',false)
 }
 function clientSignIn(mode=''){
  const register=mode==='register',continuing=mode==='continue'
  const fields=input('email','Email address','email','','autocomplete="email"')+(state.staging&&!state.demoLogin?input('stageKey','Private staging access code','password','','autocomplete="off"'):'')
  const title=register?'Register':continuing?'Continue Journey':'Your Journey'
  const description=register?'Verify your email to start a new journey.':continuing?'Verify your email to access your client dashboard.':'Register or sign in using your email.'
  const switchLink=register?'<a class="line" href="#resume/continue">Already registered? Continue Journey</a>':'<a class="line" href="#resume/register">New to HAF? Register</a>'
  return top(title,description,'<div class="simple-login journey-login">'+card('Email verification',(state.demoLogin?'<p class="warn">Test only: use a fictional email, request OTP and enter 123. No email is sent.</p>':state.staging?'<p class="warn">Use a fictional email. Test OTP: 123.</p>':'')+'<form data-action="clientLogin">'+fields+'<button class="secondary" name="mode" value="request" formnovalidate>Request OTP</button>'+input('otp','OTP','text','','inputmode="numeric" autocomplete="one-time-code"')+'<button class="action">'+(register?'Verify & register':'Continue Journey')+'</button></form><div class="journey-login-links">'+switchLink+'</div>')+'</div>',false)
 }
 function compactJourney(course,mode){
  if(course&&state.settings.courses.some(c=>c.id===course)){chosenCourse=course;try{sessionStorage.setItem('tha-selected-programme',course)}catch{}}
  if(!chosenCourse){try{const saved=sessionStorage.getItem('tha-selected-programme');if(state.settings.courses.some(c=>c.id===saved))chosenCourse=saved}catch{}}
  const guest=state.records.find(r=>r.guest)
  if(guest)return top('Your consultation','Private invitation',card('Video + interactive PDF',link('room/'+guest.id,'Join session')+btn('logout','Leave guest session','','plain')),false)
  if(state.admin&&!offline)return top('Signed in as founder','Open the founder dashboard or use another browser for client access.',card('Founder account',link('admin','Founder dashboard')+btn('logout','Sign out','','plain')),false)
  if(!offline&&!state.clientEmail)return clientSignIn(mode)
  return clientHome(course||chosenCourse)
 }


 const profile=()=>state.profile||{}
 const accountName=()=>profile().name||(state.admin?'Founder':state.records.find(r=>r.name)?.name||'Client')
 const avatar=()=>profile().avatar&&/^data:image\/jpeg;base64,\/9j\//.test(profile().avatar)?'<img class="account-avatar" alt="" src="'+escape(profile().avatar)+'">':'<span class="account-avatar initials">'+escape(accountName().trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('')||'TH')+'</span>'
 const portalLinks=[['resume','Dashboard'],['portal/programmes','My programmes'],['portal/sessions','My sessions'],['portal/toolkits','My toolkits'],['portal/notifications','Updates'],['portal/profile','My profile'],['portal/help','Help & support']]
 const profileField=()=>input('name','Full name','text',profile().name||(state.admin?'Prof. Dr. Bhumi Sarvaiya':state.records.find(r=>r.name)?.name||''),'maxlength="100"')+input('phone','Mobile number (optional)','tel',profile().phone||'','data-optional maxlength="24"')+input('country','Country (optional)','text',profile().country||'','data-optional maxlength="80"')+select('zone','Time zone',['UTC',...zones].filter((v,i,a)=>a.indexOf(v)===i).map(z=>[z,z.replaceAll('_',' ')]),profile().zone||zone)+select('language','Preferred language',['English','Gujarati','Hindi','Other'].map(v=>[v,v]),profile().language||'English')+input('avatarFile','Profile picture (optional)','file','','data-optional accept="image/jpeg,image/png,image/webp"')+(profile().avatar?'<label class="tick"><input type="checkbox" name="removeAvatar"> Remove profile picture</label>':'')
 function accountProfile(){
  const email=state.admin?'admin@tha.com':state.clientEmail||''
  return card('Personal details','<div class="profile-summary">'+avatar()+'<div><strong>'+escape(accountName())+'</strong>'+p(escape(email))+'</div></div>'+form('saveProfile',profileField(),'Save profile')+p('Your sign-in email is managed separately. Use fictional details on this test site.'))
 }
 function canonical(route,key,path){
  if(offline)return
  const role=route==='admin'||route==='room'&&(state.admin||path==='founder')?'admin':['resume','portal','proposal','return','book','room'].includes(route)?'portal':''
  const publicPaths={founder:'about',programmes:'programmes',framework:'framework',approach:'how-it-works',contact:'contact'}
  const slug=route==='journey'?state.settings.courses.find(c=>c.id===key)?.name.toLowerCase().replaceAll(' ','-'):publicPaths[route]
  const target='/'+(role||slug?((role||slug)+'/'):'')
  if(location.pathname!==target)history.replaceState(null,'',target+location.search+location.hash)
 }
 function workspaceShell(route,key){
  if(offline||!['admin','portal','resume','book','proposal','return'].includes(route))return
  const admin=route==='admin',signed=admin?state.admin:!!state.clientEmail&&!state.admin
  const header=$('header'),main=$('main'),foot=$('footer')
  header.className='account-header';header.innerHTML='<div class="wrap account-bar"><a class="logo" href="#'+(admin?'admin':'resume')+'"><img src="/THA-Clean-Pillars.png" alt="The Human Architecture Framework"></a><span class="account-product">'+(admin?'Founder workspace':'Client portal')+'</span><div class="account-right"><a class="line" href="#home">Visit website</a>'+(signed?'<a class="account-person" href="#'+(admin?'admin/profile':'portal/profile')+'">'+avatar()+'<span>'+escape(accountName())+'</span></a>':'')+'</div></div>'
  if(foot)foot.remove()
  main.classList.add('account-main')
  if(!admin&&signed){
   const current=route==='portal'?'portal/'+key:'resume'
   const nav='<aside class="portal-nav"><nav aria-label="Client portal">'+portalLinks.map(([r,n])=>'<a class="'+(current===r?'active':'')+'" href="#'+r+'">'+n+'</a>').join('')+'</nav>'+btn('logout','Sign out','','plain')+'</aside>'
   main.innerHTML='<div class="portal-layout">'+nav+'<div class="portal-workspace">'+main.innerHTML+'</div></div>'
  }
 }
 function portalSessions(){
  return state.records.length?state.records.map(r=>sessionCard(r)+(r.state==='done'&&!r.feedback?'<details><summary>Share feedback</summary>'+form('feedback',select('rating','How was the session?',[['5','Excellent'],['4','Good'],['3','Okay'],['2','Fair'],['1','Poor']])+area('comment','Comments (optional)','',800,true),'Submit feedback',r.id)+'</details>':'')).join(''):p('Your bookings will appear here.')
 }
 function portalUpdates(){
  const updates=state.records.flatMap(r=>[...(r.events||[]).map(e=>({at:e.at,text:e.state==='proposal'?'Session requested':e.state==='booked'||e.state==='callBooked'?'Session booked':e.state==='done'?'Session completed':titles[e.state],name:r.course.name})),...(r.history||[]).map(e=>({at:e.at,text:e.event,name:r.course.name}))]).sort((a,b)=>b.at-a.at).slice(0,30)
  return updates.length?updates.map(x=>'<div class="simple-session">'+heading(escape(x.text))+p(escape(x.name)+' &middot; '+displayDate(x.at,zone))+'</div>').join(''):p('There are no updates yet.')
 }
 function portalPage(tab){
  const records=state.records
  if(tab==='profile')return top('My profile','Manage your account details',accountProfile(),false)
  if(tab==='programmes')return top('My programmes','Your seven-phase journey and private programme details','<div class="portal-cards">'+state.settings.courses.map(c=>{const list=records.filter(r=>r.course.id===c.id);return card(escape(c.name),p(escape(publicProgrammes[c.id][3]))+(list.length?list.map(r=>phaseProgress(r)+phaseDownloads(r)+cert(r)).join(''):link('book/'+c.id,'Start journey'))+programProposal(c.id))}).join('')+'</div>',false)
  if(tab==='sessions')return top('My sessions','View or join your consultations',card('Appointments','<div id="portal-session-list">'+portalSessions()+'</div>'+btn('view','Refresh sessions','','plain')),false)
  if(tab==='toolkits'){
   const downloads=records.flatMap(r=>(r.pdfHistory||[]).map(x=>({...x,programme:r.course.name}))).sort((a,b)=>b.at-a.at),assigned=(state.materials||[]).filter(m=>m.live)
   return top('My toolkits','Your worksheets and recent PDF download activity',card('Toolkit library',(assigned.length?assigned.map(m=>'<div class="row"><span>'+escape(m.name)+'</span><button class="plain" type="button" data-material="'+escape(m.key)+'">Download PDF</button></div>').join(''):p('Your programme toolkits are available inside the session room.'))+records.map(r=>phaseDownloads(r)).join('')+p('Additional phase toolkits will appear when your guide releases them.'))+card('Recent PDF downloads',downloads.length?downloads.map(x=>'<div class="row"><span>'+escape(x.title)+'<br><small>'+escape(x.programme)+'</small></span><span>'+displayDate(x.at,zone)+'</span></div>').join('')+p('Your answers are saved in the PDF on your device, not uploaded to this history.'):p('No PDF downloads recorded yet.')),false)
  }
  if(tab==='notifications')return top('Updates','Your latest session activity',card('Recent updates',portalUpdates()),false)
  if(tab==='help')return top('Help & support','Need help with your appointment or workbook?',card('Contact the practice',p('Monday to Saturday, 10 am to 7 pm IST.')+(state.settings.phone?ext('https://wa.me/'+state.settings.phone,'WhatsApp the practice'):p('Contact details will be added by the founder.'))+p('Use the device check inside the consultation room before joining.')),false)
  return clientHome(chosenCourse)
 }
 let lastSessionStamp=''
 const sessionStamp=v=>JSON.stringify([v.records.map(r=>[r.id,r.state,r.phase,r.phaseHistory,r.certificate,r.session,r.call,r.feedback,Date.now()>=(when(r)||0)-900000,Date.now()<(when(r)||0)+7200000]),v.slots])
 async function pollSessions(){
  if(loading||document.hidden||!$('#portal-session-list'))return
  try{const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'view',data:{}})});if(!res.ok)return;const v=await res.json();if(!v.clientEmail||v.admin||!$('#portal-session-list'))return;const stamp=sessionStamp(v);if(stamp===lastSessionStamp)return
   if($('#portal-session-list').contains(document.activeElement))return
   const prev=$('form[data-action=simpleBook] select[name=slot]'),value=prev?.value
   state=v;lastSessionStamp=stamp;$('#portal-session-list').innerHTML=portalSessions()
   if(prev&&prev.isConnected){prev.innerHTML=[...slotOptions(),['request','Request a time']].map(([k,t])=>'<option value="'+escape(k)+'">'+escape(t)+'</option>').join('');if([...prev.options].some(o=>o.value===value))prev.value=value;const submit=prev.form.querySelector('button.action');if(submit)submit.textContent=state.slots.length?'Book session':'Request session'}
  }catch{}
 }
 async function avatarData(file){
  if(!file||!file.size)return ''
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5000000)throw Error('Choose a JPG, PNG or WebP under 5 MB.')
  const bitmap=await createImageBitmap(file),c=document.createElement('canvas');c.width=112;c.height=112
  const ctx=c.getContext('2d'),side=Math.min(bitmap.width,bitmap.height)
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,112,112);ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,112,112);bitmap.close()
  const data=c.toDataURL('image/jpeg',.65);if(data.length>18000)throw Error('Choose a smaller profile picture.');return data
 }

function certificatePrint(id){const r=state.records.find(x=>x.id===id&&x.certificate);if(!r)return;const el=document.createElement('section');el.className='certificate-print';el.innerHTML='<h2>THE HUMAN ARCHITECTURE FRAMEWORK™</h2><h1>Occupancy Certificate</h1><p>Recognition of completion</p><h2>'+escape(r.name)+'</h2><p>has completed all seven phases of the '+escape(r.course.name)+' Consulting journey.</p><p>Reshaping Thinking. Building Lasting Change.</p><p>Issued '+displayDate(r.certificate.at,zone)+' · '+escape(r.certificate.ref)+'</p><p>Prof. Dr. Bhumi Sarvaiya · Founder</p><p>Demo certificate — founder signature and illustration pending.</p>';document.body.append(el);window.print();el.remove()}
 
// Public editorial composition. Existing consultation components and routes are not changed.
const architecturePhoto=()=>assets['architecture-editorial']||'/architecture-editorial.webp'
const founderPhoto=()=>assets['founder-placeholder']||'/founder-placeholder.webp'
const pillarData=[
 ['Mindset Engineering','Mindset Engineering & Addictive Habit Deconstruction',11,13,null],
 ['Relational Realignment','Relational Realignment & Marital Anchoring',14,16,null],
 ['Responsive Parenting','Child Behaviour, Habits & Oral Health Guidance',18,23,'parent'],
 ['Family Ecosystem','Family Ecosystem Architecture & Lifespan Transitions',24,27,null],
 ['Professional Vitality','Clinical Stress Resilience & Professional Vitality',29,34,'work'],
 ['Scholar Mindset','Academic Resilience & Scholar Development',35,40,'study']
]
const pillarGroups=['Individual & executive','Generational family','Healthcare & academic']
const columnDrawing=(i,active=false)=>'<div class="column-drawing column-'+(i+1)+(active?' column-active':'')+'" aria-hidden="true"><i class="column-top"></i><i class="column-capital"></i><i class="column-neck"></i><i class="column-shaft"><b></b><b></b><b></b></i><i class="column-foot"></i><i class="column-base"></i></div>'
function pillarDisplay(full=false){
 const f=website.framework
 return '<div class="pillars-grid tw-grid tw-items-stretch">'+pillarGroups.map((g,j)=>'<section class="pillar-domain tw-min-w-0"><h3>'+g+'</h3><div class="pillar-pair">'+pillarData.slice(j*2,j*2+2).map((item,k)=>{
 const i=j*2+k,[name,complete,from,to,id]=item
 return '<article class="architect-pillar pillar-color-'+(i+1)+' '+(id?'available':'conceptual')+'">'+columnDrawing(i,!!id)+'<div class="pillar-number">Pillar 0'+(i+1)+'</div><h4>'+escape(name)+'</h4><p class="pillar-availability">'+(id?'Available consulting':'Framework only')+'</p>'+(id?link('journey/'+id,'Explore programme','pillar-link'):'')+'</article>'
 }).join('')+'</div></section>').join('')+'</div>'
}
const pillarDetails=()=>'<div class="pillar-detail-grid">'+pillarData.map(([name,complete,from,to,id],i)=>'<details id="pillar-'+(i+1)+'"><summary><span>0'+(i+1)+'</span> '+escape(complete)+'</summary><div>'+clientCopy(website.framework.slice(from,to))+(id?link('journey/'+id,'View programme','line'):'')+'</div></details>').join('')+'</div>'
const portrait=(cls='')=>{let approved='';try{const u=new URL(state.settings.portrait||'',location.href);if(state.settings.portrait&&u.origin===location.origin&&u.protocol==='https:')approved=u.href}catch{};return '<figure class="founder-portrait '+cls+'"><div class="portrait-frame"><img src="'+escape(approved||founderPhoto())+'" alt="'+(approved?'Prof. Dr. Bhumi Sarvaiya':'Fictional temporary portrait, not a photograph of Dr. Bhumi Sarvaiya')+'" width="720" height="900" loading="lazy"></div>'+(approved?'':'<figcaption>Temporary portrait · not Dr. Bhumi Sarvaiya</figcaption>')+'</figure>'}
const phaseDisplay=()=>'<ol class="phase-display tw-grid tw-relative" aria-label="The seven phases of The Human Architecture Journey">'+phases.map(([verb,stage],i)=>'<li class="phase-public"><span class="phase-index">'+String(i+1).padStart(2,'0')+'</span><div class="phase-public-copy"><strong>'+escape(verb)+'</strong><small>'+escape(stage)+'</small></div></li>').join('')+'</ol>'
function publicProgrammeCards(){
 return '<div class="designed-programmes tw-grid tw-items-stretch">'+state.settings.courses.map(c=>'<article class="journey-card pillar-color-'+c.pillar+'"><div class="journey-card-top tw-relative tw-overflow-hidden">'+columnDrawing(c.pillar-1,true)+'<span>Pillar 0'+c.pillar+'</span></div><div class="journey-card-body tw-flex tw-flex-col tw-min-w-0"><h3>'+escape(c.name)+'</h3><p class="journey-subtitle">'+escape(publicProgrammes[c.id][2])+'</p>'+p(escape(publicProgrammes[c.id][3]))+link('journey/'+c.id,'Explore programme','pillar-link')+'</div></article>').join('')+'</div>'
}
function consultationPreview(){
 return `<section class="wrap public-section consultation-preview"><div class="consultation-copy">${label('The guided experience')}<h2>Video consultation.<br><em>Interactive toolkit.</em></h2><p>Talk with your guide and write in your workbook on the same screen. Follow your guide’s page or revisit an earlier exercise.</p>${link('approach','Explore our approach','line')}</div>
 <figure class="room-demo"><div class="room-frame" role="img" aria-label="Sample consultation room with video controls beside a guided reflection worksheet">
 <div class="room-bar"><strong>Consultation room</strong><span>● &nbsp; 12:48</span></div>
 <div class="room-columns"><div><div class="room-film"><b>F</b>Founder video<span>You</span></div>
 <div class="room-tools"><span>Mute</span><span>Camera off</span><span>Leave</span></div><div>☑ &nbsp;Follow founder’s page</div></div>
 <div class="room-sheet"><small>01 &nbsp; / &nbsp; OBSERVE</small><strong>Notice a pattern</strong>What happened?<div>I put off starting my notes.</div>What did you notice?<div>I felt unsure where to begin.</div><center>‹ &nbsp; Page 1 &nbsp; ›</center></div></div></div><figcaption>Sample session · Interactive PDF and video call</figcaption></figure></section>`
}
function journeyFacts(){
 return '<section class="journey-facts"><div class="wrap public-section"><h2>Frequently asked questions</h2><div class="journey-facts-grid tw-grid tw-gap-x-10"><details><summary>Which languages are available?</summary>'+p('English, Hindi and Gujarati. Written programme resources are provided in English.')+'</details><details><summary>Is there a commitment to enrol?</summary>'+p(escape(website.programmes[38]))+'</details></div>'+link('contact','Get in Touch','line')+'</div></section>'
}
function programmeTiles(){
 const marks={parent:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',work:'M2 12h5l3-9 4 18 3-9h5',study:'M2 9l10-5 10 5-10 5Z M6 11v6q6 5 12 0v-6 M22 9v7'}
 const summaries={parent:'For parents and caregivers helping children up to 12 manage habits and emotions.',work:'For clinicians and healthcare educators balancing work pressure and personal priorities.',study:'For postgraduate medical and dental scholars managing exams, research and deadlines.'}
 return '<div class="paths tw-grid tw-gap-5">'+state.settings.courses.map(c=>'<a class="path-tile tw-flex tw-flex-col tw-items-start tw-transition-all tw-duration-300" href="#journey/'+c.id+'"><svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+marks[c.id]+'"/></svg><h3>'+escape(c.name)+'</h3><p>'+escape(summaries[c.id] || publicProgrammes[c.id][3])+'</p><span>Learn More ↗</span></a>').join('')+'</div>'
}
const pillarNotes=[
 'Notice recurring thoughts and habits, and explore what keeps them going.',
 'Explore how expectations and communication shape close relationships.',
 'Understand your child’s habits, behaviour and emotional needs.',
 'Navigate changing roles and responsibilities across family life.',
 'Find ways to handle the pressures of clinical and academic work.',
 'Work through exam pressure, procrastination and research demands.'
]
function pillarCaption(i){
 const [name,,,,id]=pillarData[i]
 return '<div><small>PILLAR 0'+(i+1)+' / 06</small><h3>'+escape(name)+'</h3><p>'+escape(pillarNotes[i])+'</p>'+(id?link('journey/'+id,'Learn More','model-link'):link('framework/'+(i+1),'Explore this pillar','model-link'))+'</div>'
}
function headModel(){
 const tones=['#6288b5','#a38abb','#d6a849','#da987b','#87a666','#718ba4']
 const coords=[[148,189],[223,145],[306,121],[394,121],[477,145],[552,189]]
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const controls=(numbers)=>pillarData.map(([name],i)=>{
  const [x,y]=numbers?coords[i]:[196+i*62,364]
  return `<button type="button" class="${numbers?'dial-number':'dial-pillar'}" data-caption="${name}" data-model="${i}" aria-label="${numbers?'Select':'Explore'} pillar ${i+1}, ${name}" aria-pressed="${i===2}" style="left:${x/7}%;top:${y/7.2}%;--tone:${tones[i]}">${numbers?'0'+(i+1):`<svg aria-hidden="true" viewBox="0 0 60 180" stroke="#273951" stroke-opacity=".68" stroke-width="1.1" fill="currentColor" stroke-linejoin="round">
 <path id="shaft${i}" d="M4 3H56V9H4ZM7 9H53L48 16H12ZM12 16H48V20H12ZM15 20H45V25H15ZM16 25H44L46 151H14ZM12 151H48V156H12ZM9 156H51L54 163H6ZM6 163H54V169H6ZM3 169H57V177H3Z"/>
 <use href="#shaft${i}" fill="url(#dial-light)" stroke="none"/>
 ${repeat(5,k=>'<path d="M'+(19+5.5*k)+' 29v118" stroke="#fff" stroke-opacity=".78" stroke-width="2.2"/><path d="M'+(20.6+5.5*k)+' 29v118" stroke-opacity=".42"/>')}
 <path d="M5 5H55M12 12H48M15 18H45M14 153H46M10 159H50M8 165H52M4 172H56" stroke="white" stroke-opacity=".7"/></svg>`}</button>`
 }).join('')
 return `<section class="haf-model atlas" aria-label="Explore the six pillars"><div class="dial">
 <svg class="dial-face" viewBox="0 0 700 720" aria-hidden="true" fill="none" stroke="#926d2a">
 <defs><linearGradient id="dial-light"><stop stop-color="#273951" stop-opacity=".25"/><stop offset=".32" stop-color="white" stop-opacity=".75"/><stop offset=".63" stop-color="white" stop-opacity=".22"/><stop offset=".9" stop-color="#102640" stop-opacity=".32"/><stop offset="1" stop-color="white" stop-opacity=".55"/></linearGradient>
 <path id="profile-line" d="M243 666C269 583 239 528 189 536C131 545 120 539 127 503Q131 485 120 480Q114 470 131 462Q105 456 120 441Q131 422 103 421Q80 418 96 397L131 343C143 325 129 307 159 260C240 122 464 139 537 264C596 366 559 452 503 496Q436 550 497 628"/>
 <clipPath id="dial-cut"><circle cx="350" cy="363" r="307"/></clipPath></defs>
 <circle cx="350" cy="363" r="332" stroke-width="1.6"/><circle cx="350" cy="363" r="310" stroke-width="1.5"/>
 ${repeat(300,i=>'<path d="M350 36v'+(i%5?7:13)+'" transform="rotate('+(i*1.2)+' 350 363)" stroke="#4f5c6d" opacity=".66"/>')}
 <circle cx="350" cy="363" r="285" stroke-dasharray="2 4" opacity=".6"/>
 ${repeat(20,i=>'<path d="M350 54V363" transform="rotate('+i*18+' 350 363)" stroke-dasharray="2 3" opacity=".46"/>')}
 ${repeat(4,i=>'<g transform="rotate('+i*90+' 350 363)"><path d="M350 14V71" stroke-width="1.5"/><circle cx="350" cy="53" r="7" stroke-width="2"/><circle cx="350" cy="31" r="3" fill="#926d2a"/></g>')}
 <path d="M148 189Q350 46 552 189" stroke-width="1.5"/>
 <g clip-path="url(#dial-cut)"><use href="#profile-line" fill="#fafaf8" stroke-width="2.6"/>
 ${repeat(13,i=>'<use href="#profile-line" transform="translate('+(i*4.5)+' '+(i*3.1)+') scale('+(1-i*.012)+' '+(1-i*.004)+')" stroke="#526883" opacity=".22" stroke-width=".8"/>')}
 <path d="M169 279Q350 87 531 279M226 277Q350 183 474 277" stroke-dasharray="2 3" opacity=".67"/>
 <path d="M350 165V673M151 456H538M151 461H538M183 462Q320 475 350 588Q378 478 517 462" stroke-width="1.25"/>
 ${repeat(17,i=>'<path d="M150 '+(465+i*4)+'Q'+(312-i*4)+' '+(490+i*6)+' 350 '+(596+i*5)+'Q'+(397+i*4)+' '+(490+i*6)+' 507 '+(465+i*4)+'" opacity=".18" stroke="#667995"/>')}
 <circle cx="350" cy="588" r="4" fill="#fafafa"/><path d="M350 467l-8 14h16Z" fill="#926d2a"/>
 <path d="M350 184l3 15 13 4-13 3-3 15-3-15-13-3 13-4Z" fill="#926d2a"/></g></svg>
 ${controls(true)}${controls(false)}</div>
 <div class="model-info"><div aria-live="polite" aria-atomic="true" class="model-copy">${pillarCaption(2)}</div><div class="model-steps"><button type="button" data-step="-1" aria-label="Previous pillar">←</button><button type="button" data-step="1" aria-label="Next pillar">→</button></div></div></section>`
}
function homePage(){
 return '<section class="wrap light-intro tw-grid tw-items-center"><div class="tw-min-w-0"><span class="practice-badge">The Human Architecture Framework™</span><h1>Reshaping thinking.<br>Building lasting change.</h1><p>An original seven-phase architectural approach to personal growth and development.</p><div class="haf-byline">A signature guided experience with <strong>Prof. Dr. Bhumi Sarvaiya</strong><small>Global Human Transformation Strategist</small></div><div class="intro-links tw-flex tw-flex-wrap tw-gap-3">'+link('programmes','Explore Programmes')+link('framework','About the framework','ghost-link')+'</div></div>'+headModel()+'</section>'+
 '<div class="wrap hero-facts tw-grid tw-grid-cols-2 md:tw-grid-cols-4"><div><b>6</b><span>Foundational pillars</span></div><div><b>7</b><span>Guided phases</span></div><div><b>90</b><span>Day core journey</span></div><div><b>3</b><span>Consulting programmes</span></div></div>'+
 '<section class="programme-showcase" id="programmes"><div class="wrap public-section"><div class="haf-origin tw-grid md:tw-grid-cols-2 tw-gap-6"><h2>Your existing architecture is where the journey begins.</h2><p>Start with the strengths, habits and relationships that shape your daily life. Together, we identify what supports you, where pressure builds and what you can practise differently.</p></div><div class="section-heading tw-min-w-0"><div>'+label('Explore your journey')+'<h2>Find your<br><em>starting point.</em></h2></div></div>'+programmeTiles()+'</div></section>'+

 founderSpread(true)+
 '<section id="approach" aria-labelledby="phase-title"><div class="wrap seven"><div><a class="seven-label" href="#approach">The Human Architecture Journey™</a><h2 id="phase-title">Seven phases.<em>Growth you can<br>carry forward.</em></h2><p>Six private guided sessions over 90 days, followed by a 30-minute architectural integration call four weeks later.</p><a class="seven-cta" href="#programmes">Explore Programmes <span aria-hidden="true">↗</span></a></div><div class="seven-track">'+phases.map(([verb],i)=>'<details name="haf-phase" '+(i===2?'open':'')+'><summary><span>0'+(i+1)+'</span>'+escape(verb)+'</summary>'+p(escape(website.framework[55+i*2]||''))+'</details>').join('')+'</div></div></section>'+consultationPreview()+journeyFacts()
}
function countryList(){
 const regions=new Intl.DisplayNames(['en'],{type:'region'})
 const codes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
 return '<datalist id="haf-countries">'+codes.split(' ').map(c=>regions.of(c)).sort().map(n=>'<option value="'+escape(n)+'"></option>').join('')+'</datalist>'
}
function outcomes(){
 return `<section class="haf-paper"><div class="wrap public-section"><div class="haf-kicker">Your guided experience</div><h2>What you take <em>with you.</em></h2>
 <div class="haf-grid tw-grid md:tw-grid-cols-3 tw-gap-6">${[
 ['Practice tools','After each of the first six phases, use a focused exercise in daily life. Responsive Parenting also offers optional parent–child activities.'],
 ['Personal blueprint','Bring the responses that worked for you into a personal plan you can revisit after the sessions.'],
 ['Integration call','Four weeks after the 90 days, review your progress and refine your blueprint with your guide.']
 ].map(([title,body],i)=>`<article><small>0${i+1}</small><h3>${title}</h3><p>${body}</p></article>`).join('')}</div>
 <details class="haf-cert"><summary>Final milestone · Symbolic key handover and Occupancy Certificate</summary><div><small>Sample · The Human Architecture Framework™</small><h3>Occupancy Certificate</h3><p>Presented to [Participant name] for completing The Human Architecture Journey™ and taking ownership of their personal blueprint.</p><small>Programme · Completion date · Certificate reference</small></div></details></div></section>`
}
function toolkitStory(){
 return `<section class="haf-paper"><div class="wrap public-section tw-grid md:tw-grid-cols-2 tw-gap-8 tw-items-center"><div><div class="haf-kicker">Inside the toolkit</div><h2>From reflection<br><em>to practice.</em></h2><p>Original hand-drawn architectural illustrations guide the conversation. You and your guide use the same workbook to explore an everyday situation and choose a response to try.</p></div>
 <div class="haf-sheet"><small>Illustrative exercise · 01 / Observe</small><h3>What happened today?</h3><p>I put off writing because I wanted the first draft to be perfect.</p><h3>What could you try tomorrow?</h3><p>Start with ten minutes of rough notes before editing.</p></div></div></section>
 <section class="wrap public-section haf-grid tw-grid md:tw-grid-cols-2 tw-gap-8"><article><small>01</small><h3>Your guide</h3><p>Asks questions, explains the tools and helps you adapt them to your circumstances.</p></article><article><small>02</small><h3>Your role</h3><p>Bring real situations, practise between sessions and share what worked and what felt difficult.</p></article></section>`
}
function requestScreen(key,receipt=false){
 const courses=state.settings.courses
 const selected=courses.find(c=>c.id===key)
 const demo=offline||state.staging
 const title=receipt?'Thank you for your interest':'Begin your journey'
 const intro=receipt?'Your journey begins with <em>understanding.</em>':'Your chosen direction.<br><em>Your first step.</em>'
 const info=receipt?'We received your request for '+escape(selected?.name||'programme information')+'.':'Share a few details to request your private programme proposal. No account is needed.'
 const status=demo?'Test request saved. Email delivery is disabled on this staging site.':state.proposalDelivery==='accepted'?'Your proposal is on its way to the email address you provided.':state.proposalDelivery==='queued'?'Your proposal is queued for email delivery.':'Your request is saved for follow-up by the founder. No automatic email was sent.'
 const fields=select('course','Preferred consulting journey',[['','Select your programme'],...courses.map(c=>[c.id,c.name+' Consulting · Pillar '+c.pillar])],key)+input('name','Full name','text','','autocomplete="name" maxlength="100"')+input('email','Email address','email','','autocomplete="email" maxlength="180"')+input('country','Country of residence','text','','list="haf-countries" autocomplete="country-name" maxlength="90"')+countryList()+
 '<p>We use your details to respond to this enquiry, provide programme information and follow up. <a href="#privacy" target="_blank" rel="noopener">Privacy Policy ↗</a></p>'+consent('I have read the Privacy Policy and agree to the use of my information for this enquiry.')
 return '<section class="wrap pr-page tw-grid tw-items-start"><div>'+label(title)+'<h1>'+intro+'</h1>'+p(info)+p('Your proposal covers the programme structure, guided sessions, inclusions, investment and enrolment options.')+'<strong>Complimentary request · No payment or enrolment commitment required.</strong></div><div class="pr-panel">'+(receipt?'<div role="status"><b aria-hidden="true">✓</b><h2>Request received</h2>'+p(status)+link('home','Return to Home')+'</div>':(demo?p('Staging preview · Use fictional details only. No email will be sent.'):'')+form('proposalRequest',fields,'Request Private Programme Proposal'))+'</div></section>'
}
function proposalBrief(){
 return `<div class="haf-proposal"><div class="haf-kicker">Take the first step</div><h3>Discover what your chosen journey offers.</h3><p>Choose a programme and share a few details. Review the structure, personalised sessions, inclusions, investment and enrolment options in your private proposal before you decide.</p><strong>Complimentary request · No commitment to enrol</strong></div>`
}
function frameworkJournal(f){
 const prose=(a,b)=>f.slice(a,b).map(t=>p(escape(t))).join('')
 const routes=['parent','work','study']
 const stair=Array.from({length:7},(_,i)=>{
  const x=39+i*29,y=345-i*28
  return `<path d="M${x} ${y}l54 -20h29l-54 20z" fill="#f6e6c3" stroke="#c6a15f"/><path d="M${x} ${y}h29v28h-29z" fill="#264461"/><path d="M${x+29} ${y}l54 -20v28l-54 20z" fill="#102b46"/>`
 }).join('')
 const art=`<svg class="folio-art" viewBox="0 0 400 410" aria-hidden="true" fill="none" stroke="#a8bfd1" stroke-width=".85">
 <defs><pattern id="folioGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#aec6d7" opacity=".14"/></pattern></defs>
 <path fill="url(#folioGrid)" stroke="none" d="M0 0h400v410H0z"/>
 <path stroke-dasharray="3 5" d="M230 12v380M18 157h363M25 345L355 25M26 373h350"/>
 <path stroke="#e0be79" d="M140 246V146a90 90 0 0 1 180 0v227M152 236v-90a78 78 0 0 1 156 0v227"/>
 <path d="M164 225v-79a66 66 0 0 1 132 0v227M176 212v-66a54 54 0 0 1 108 0v227M188 200v-54a42 42 0 1 1 84 0v227"/>
 <circle cx="230" cy="117" r="17" fill="#f3d49a" stroke="none"/>
 <path d="M39 373V345h29v-28h29v-28h29v-28h29v-28h29v-28h29v-28h29v196z" fill="#183651"/>
 ${stair}
 <path stroke="#daba7a" d="M35 373H366M350 57v315m-5-310 10-10m-10 326 10-10M330 56h35M27 345h-10"/>
 <g fill="#e5ca92" stroke="none" font-size="11" letter-spacing="2"><text x="24" y="326">01</text><text x="197" y="157">07</text></g></svg>`
 return `<div class="folio">
 <section class="wrap folio-split"><div><small>Programme availability</small><h2>The framework<br><em>in practice.</em></h2>${prose(41,42)}${prose(44,45)}</div>
 <div class="folio-sets">${[[3,5,6],[1,2,4]].map((nums,i)=>`<div><div aria-hidden="true">${nums.map(n=>`<b>0${n}</b>`).join('')}</div>${prose(42+i,43+i)}</div>`).join('')}</div></section>
 <section class="folio-journey"><div class="wrap folio-split"><figure>${art}<figcaption>01 — 07 &nbsp; / &nbsp; 90 days</figcaption></figure>
 <div><small>${escape(f[45])}</small><h2>Seven phases.<br><em>A personal architecture to carry forward.</em></h2><h3>${escape(f[47])}</h3>${prose(48,50)}<details><summary>How personal guidance works</summary>${prose(50,53)}</details></div></div></section>
 <section class="wrap folio-split"><div><small>Beyond the sessions</small><h2>From guided development to <em>personal ownership.</em></h2><blockquote>${escape(f[74])}</blockquote></div>
 <div class="folio-path">${['Guided sessions','Architectural toolkit','Independent practice','Integration call','Key handover'].map((t,i)=>`<article><h3>${t}</h3>${prose(69+i,70+i)}</article>`).join('')}</div></section>
 <section class="folio-evidence"><div class="wrap folio-split"><div><svg width="94" height="68" viewBox="0 0 94 68" fill="none" stroke="#9d7b39" aria-hidden="true"><circle cx="33" cy="34" r="28"/><circle cx="61" cy="34" r="28"/><path d="M47 10V58M0 34H94" stroke-dasharray="2 3"/><circle cx="47" cy="34" r="4" fill="#102640"/></svg><h2>A personalised, <em>evidence-informed experience.</em></h2></div><div>${prose(76,77)}${['Research and practice','Your guide’s role','Applying what you learn','Programme details'].map((t,i)=>`<details><summary>${t}</summary>${prose(77+i,78+i)}</details>`).join('')}</div></div></section>
 <section class="wrap folio-split"><div><small>Explore your journey</small><h2>A personal journey begins with <em>a relevant direction.</em></h2>${prose(83,84)}</div><div class="folio-links">${routes.map((id,i)=>`<a href="#journey/${id}"><b>0${[3,5,6][i]}</b>${escape(f[84+i])}<span aria-hidden="true">↗</span></a>`).join('')}</div></section>
 <aside class="wrap folio-scope"><h2>Professional scope</h2><div>${prose(89,92)}</div></aside></div>`
}
function frameworkPage(){
 const f=website.framework
 return '<section class="wrap public-section framework-head"><div class="framework-intro tw-min-w-0"><div class="framework-title">'+label('About HAF')+'<h1>Six pillars.<br><em>One architectural philosophy.</em></h1></div><div class="framework-intro-copy">'+p(escape(f[4]))+'<a class="framework-jump" href="#programmes">Explore the available programmes <span aria-hidden="true">↗</span></a></div></div><div class="framework-pillar-heading"><h2>The pillars of human architecture</h2><div><span class="available-key"></span> Available consulting programmes</div></div>'+pillarDisplay(true)+'<div class="framework-summary">'+p(escape(f[5]))+p(escape(f[6]))+p(escape(f[7]))+'</div><div class="pillar-details-heading"><h2>Explore each pillar</h2><p>Learn about the focus of each part of the framework.</p></div>'+pillarDetails()+'</section>'+
 '<section class="public-journey"><div class="wrap public-section"><div class="section-heading tw-min-w-0"><div>'+label('The Human Architecture Journey™')+'<h2>Seven phases.<br><em>A personal architecture to carry forward.</em></h2></div><div>'+p('A 90-day guided experience, followed by an integration call four weeks later.')+'</div></div>'+phaseDisplay()+'<div class="phase-explanations">'+phases.map(([verb,stage],i)=>'<details><summary><b>'+String(i+1).padStart(2,'0')+'</b> '+escape(verb)+' — '+escape(stage)+'</summary>'+p(escape(f[55+i*2]||''))+'</details>').join('')+'</div></div></section>'+
 outcomes()+frameworkJournal(f)
}
function founderSpread(home=false){
 const heading=home?'h2':'h1'
 return '<section class="founder-spread" aria-label="Meet the founder"'+(home?' id="founder"':'')+'><div class="spread-page"><span class="spread-word" aria-hidden="true">Team</span>'+portrait('spread-photo')+'<'+heading+' class="spread-title">Meet<br>The Founder</'+heading+'><div class="spread-bio"><h3>Prof. Dr. Bhumi Sarvaiya</h3><em>Founder · Global Human Transformation Strategist</em>'+p('Professor of Pediatric Dentistry · Postgraduate Educator &amp; Researcher with over 15 years of academic and clinical experience.')+'</div>'+link(home?'founder':'approach',home?'Meet Dr. Sarvaiya':'Explore her approach','spread-more')+'</div></section>'
}
function founderPage(){
 const f=website.founder
 return founderSpread()+
 '<section class="founder-proof"><div class="wrap founder-stats"><div><b>15+</b><span>Years of academic and clinical experience</span></div><div><b>40+</b><span>Research publications and textbook contributions</span></div><div><b>02</b><span>Registered patents as co-inventor</span></div></div></section>'+
 '<section class="wrap public-section founder-story"><div>'+label('Her professional journey')+'<h2>At the intersection of <em>science &amp; human transformation.</em></h2></div><div>'+clientCopy(f.slice(6,9))+clientCopy(f.slice(10,14))+'</div></section>'+
 '<section class="credential-band"><div class="wrap public-section"><div class="section-heading tw-min-w-0"><div>'+label('Education & expertise')+'<h2>Experience, grounded in <em>research.</em></h2></div><div>'+p('Academic practice, clinical experience and continuing professional development.')+'</div></div><div class="credentials-grid tw-grid tw-items-start"><article><h3>Academic & clinical</h3><ul>'+f.slice(16,21).map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul></article><article><h3>Research</h3><ul>'+f.slice(22,25).map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul></article><article><h3>Recognition & training</h3><ul>'+f.slice(26,28).map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul></article></div></div></section>'+
 '<section class="wrap public-section founder-story"><div>'+label('The inspiration')+'<h2>Human architecture begins <em>with understanding.</em></h2></div><div>'+clientCopy(f.slice(29,34))+'</div></section>'+
 '<section class="founder-quote"><div class="wrap"><blockquote>“The architecture you develop should ultimately become your own.”</blockquote><p>Prof. Dr. Bhumi Sarvaiya</p>'+link('programmes','Explore your journey')+'</div></section>'+
 '<section class="wrap editorial modern-long">'+editorial(f.slice(34,43))+link('approach','Explore approach & expertise')+'</section>'
}
function approachPage(){
 const a=website.approach
 return '<section class="wrap public-section approach-head"><div class="section-heading tw-min-w-0"><div>'+label('Approach & expertise')+'<h1>Professional insight.<br><em>Personal architecture.</em></h1></div><div>'+p(escape(a[4]))+p(escape(a[5]))+'</div></div><div class="approach-principles tw-grid">'+['Clinical & academic perspective','Evidence-informed guidance','Original guided toolkit','Personalised application','Continuity & ownership'].map((x,i)=>'<article><b>'+String(i+1).padStart(2,'0')+'</b><h3>'+escape(x)+'</h3></article>').join('')+'</div></section><section class="public-journey"><div class="wrap public-section"><div class="section-heading tw-min-w-0"><div>'+label('The journey')+'<h2>Seven phases.<br><em>One guided experience.</em></h2></div><div>'+p('Structured reflection, practical application and continuity.')+link('framework','See the framework','line')+'</div></div>'+phaseDisplay()+'</div></section>'+toolkitStory()+'<section class="wrap editorial modern-long">'+editorial(a.slice(3))+link('programmes','Explore your journey')+'</section>'
}
function programmeDetail(c){
 const copy=publicProgrammes[c.id]
 return '<section class="wrap public-section programme-detail"><div class="programme-detail-copy">'+label('Pillar 0'+c.pillar)+'<h1>'+escape(c.name)+'<br><em>Consulting.</em></h1><p class="detail-subtitle">'+escape(copy[2])+'</p>'+p(escape(copy[3]))+link('request/'+c.id,'Request Programme Details')+'</div><div class="programme-detail-graphic tw-relative tw-overflow-hidden">'+columnDrawing(c.pillar-1,true)+'<p>'+escape(copy[1])+'</p></div></section><section class="wrap public-section programme-detail-body"><div>'+label('Your guided experience')+'<h2>Understanding.<br><em>Practical application.</em></h2></div><div>'+clientCopy(copy.slice(4,-1))+proposalBrief()+link('request/'+c.id,'Request Programme Details')+'</div></section><section class="public-journey"><div class="wrap public-section"><div class="section-heading tw-min-w-0"><div>'+label('The Human Architecture Journey™')+'<h2>Seven phases.<br><em>Personally guided.</em></h2></div><div>'+p('Six private sessions over 90 days, concluding with an integration call four weeks later.')+'</div></div>'+phaseDisplay()+'</div></section>'
}
function programmePage(){
 return '<section class="wrap public-section programme-head"><div class="section-heading tw-min-w-0"><div>'+label('Explore your journey')+'<h1>Your architecture.<br><em>Your direction.<br>Your journey.</em></h1></div><div>'+p(escape(website.programmes[2]))+p(escape(website.programmes[3]))+'</div></div>'+publicProgrammeCards()+'<div class="programmes-language"><strong>Available languages</strong><span>English · Hindi · Gujarati</span><small>Written programme resources are provided in English.</small></div></section>'+
 '<section class="public-journey"><div class="wrap public-section"><div class="section-heading tw-min-w-0"><div>'+label('One architectural approach')+'<h2>Three journeys.<br><em>Seven guided phases.</em></h2></div><div>'+p(escape(website.programmes[4]))+link('framework','Explore the framework','line')+'</div></div>'+phaseDisplay()+'<div class="programme-next">'+proposalBrief()+link('request','Select Your Pillar & Request Programme Details')+'</div></div></section>'
}

 function journeyAccess(){
  if(state.admin&&!offline)return '<a class="journey-trigger" href="#admin">Founder workspace <span aria-hidden="true">&#8594;</span></a>'
  if(offline||state.clientEmail||state.records.some(r=>r.guest))return '<a class="journey-trigger" href="#resume">Your Journey <span aria-hidden="true">&#8594;</span></a>'
  return '<details class="journey-access"><summary class="journey-trigger">Your Journey <span class="journey-chevron" aria-hidden="true"></span></summary><div class="journey-dropdown"><a href="#resume/register"><span class="journey-option-icon" aria-hidden="true">+</span><span><strong>Register</strong><small>New to HAF? Start your journey.</small></span><span class="journey-arrow" aria-hidden="true">&#8594;</span></a><a href="#resume/continue"><span class="journey-option-icon" aria-hidden="true">&#8599;</span><span><strong>Continue Journey</strong><small>Already registered? Sign in.</small></span><span class="journey-arrow" aria-hidden="true">&#8594;</span></a></div></details>'
 }
 function render(){
 clearInterval(ticker);panels=kit();closeRoom?.();closeRoom=null
 const [route,key,path]=location.hash.slice(1).split('/')
 const publicPage=!['admin','portal','resume','book','proposal','return','room'].includes(route);root.classList.toggle('public-site',publicPage);root.classList.toggle('public-home',!route||route==='home')
 canonical(route,key,path)
 if(compact()&&state.clientEmail&&profile().zone&&zones.includes(profile().zone))zone=profile().zone
 const s=state.settings,c=s.courses.find(x=>x.id===key)
 const record=state.instant&&state.instant.id===key?state.instant:state.records.find(x=>x.id===key)
 if(route==='room'&&((offline&&key==='sample')||['booked','callBooked'].includes(record?.state))){
 const assigned=record?.instant?[]:(state.materials||[]).filter(m=>record&&m.live&&[record.id,record.course.id,'all'].includes(m.target)&&materialReleased(m,record))
 closeRoom=openRoom(root,{offline,assets,record,assigned,getPdf:retrieve,founder:offline?path==='founder':state.admin})
 return
 }
 root.innerHTML=original
 root.querySelectorAll('nav[aria-label=Main],nav[aria-label=Mobile]').forEach(n=>{n.innerHTML='<a href="#home">Home</a><a href="#framework">About HAF</a><a href="#founder">Founder</a><a href="#approach">Approach</a><a href="#programmes">Explore Your Journey</a><a href="#contact">Contact</a>'})
 if(publicPage){
  const items=[['framework','About HAF'],['programmes','Programmes'],['founder','Founder'],['approach','Our Approach'],['contact','Contact']]
  const nav=items.filter(([r])=>r!=='approach').map(([r,n])=>'<a href="#'+r+'">'+n+'</a>').join('')
  $('header').innerHTML='<div class="wrap bar architecture-nav"><a class="logo" href="#home"><img src="/THA-Clean-Pillars.png" alt="The Human Architecture Framework, home"></a><nav aria-label="Main" class="architecture-links tw-items-center">'+nav+'</nav><div class="architecture-actions">'+journeyAccess()+'</div><details class="menu"><summary aria-label="Navigation menu"><i></i><i></i></summary><nav aria-label="Mobile">'+nav+'</nav></details></div>'
 }
 const main=$('main');main.dataset.route=route
 const pages={request:'Programme enquiry',framework:'Framework',programmes:'Explore your journey',founder:'Meet the founder',approach:'Approach',contact:'Contact',resume:'My Journey',admin:'Founder workspace'}
 document.title=(c?.name||pages[route]||'Home')+' | The Human Architecture Framework™'
 $('.intro h1').innerHTML='Reshaping Thinking.<br><em>Building Lasting Change.</em>';$('.intro p').textContent=website.home[5];$('.intro p').insertAdjacentHTML('afterend',p('A signature guided experience with Prof. Dr. Bhumi Sarvaiya · Global Human Transformation Strategist')+p('Original hand-drawn illustrations are used in the private guided workbooks.'))
 $('#founder p').textContent=website.founder[6]||s.bio
 $('#framework h2').textContent='Your existing architecture is where the journey begins.';$('#framework p').textContent=website.home[8]||s.framework;$('#framework p').insertAdjacentHTML('afterend',website.home.slice(9,12).map(x=>p(escape(x))).join(''))
 const contact=heading('WhatsApp enquiries')+p('Monday to Saturday, 10 am to 7 pm IST. We reply within 24 hours, excluding Sundays.')+(s.phone&&!offline?ext('https://wa.me/'+s.phone,'Open WhatsApp'):p('WhatsApp details are pending.'))+link('resume','Return to a proposal','line')
 const choices=s.courses.map(x=>`<a class="programme" href="#journey/${x.id}"><small>0${x.pillar}</small>${x.name}<span>↗</span></a>`).join('')
 $('.programmes .choices').innerHTML=choices
 if(compact()){$('#approach h2').textContent='How it works';$('#approach .choices').innerHTML=p('A 90-day guided personal architecture experience. Six private sessions, then a concluding integration call four weeks later.')+link('framework','Explore the seven phases')+link('resume','Get started','line')}
 const paths=$('#approach .choices').innerHTML
 $('#approach .choices').insertAdjacentHTML('beforeend',link('programmes','Choose a programme','line'))
 const about=$('#framework').outerHTML
 const story='<section class="wrap story">'+[
 ['foundation','Notice the starting point','Recall one specific moment. What was happening around you?'],
 ['structure','Find the pattern','Think back to similar moments. What usually happens next?'],
 ['tower','Look ahead','Choose one response you can try and decide when to review it.']
 ].map(([k,t,b],i)=>'<article>'+figure(k,t)+label('0'+(i+1))+heading(t)+p(b)+'</article>').join('')+'</section>'
 const footer=$('footer')
 footer.id='foot';footer.querySelector('.end span').textContent='© 2026 Dr. Bhumi Sarvaiya. All rights reserved.';footer.querySelector('p').textContent='Enquiries · Monday to Saturday, 10 am to 7 pm IST. Replies generally within 24 hours, excluding Sundays.'
 footer.querySelector('.note').innerHTML=p('The Human Architecture Framework™ provides evidence-informed educational and consulting guidance and is not a substitute for appropriate clinical assessment, diagnosis or treatment.')+p('Based in India | Available for international online consulting')+link('contact','Contact the practice','line')
 footer.querySelector('.end').insertAdjacentHTML('beforebegin',`<div class="links"><a href="#resume">My Journey</a><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#disclaimer">Disclaimer</a>${s.caseNote?'<a href="#insights">Client insights</a>':''}<a href="#admin">Founder dashboard</a>${offline?'<a href="#room/sample">Video + workbook</a><a href="#admin/sessions">Sample PDFs</a>':''}</div>`)
 if(publicPage){
  const footLinks=items=>items.map(([r,n])=>'<a href="#'+r+'">'+escape(n)+'</a>').join('')
  const general=[['home','Home'],['framework','About HAF'],['programmes','Programmes'],['founder','Founder'],['approach','Our Approach'],['contact','Contact']]
  const programmes=s.courses.map(c=>['journey/'+c.id,c.name])
  const policies=[['privacy','Privacy'],['terms','Terms'],['disclaimer','Disclaimer'],...(s.caseNote?[['insights','Client insights']]:[])]
  footer.className='architecture-footer'
  footer.innerHTML='<div class="wrap footer-main"><div class="footer-brand"><a href="#home" class="footer-logo"><img src="/THA-Clean-Pillars.png" alt="The Human Architecture Framework, home"></a><p>Based in India.<br>Available for international online consulting.</p><a class="footer-text-link" href="#resume">Your Journey <span aria-hidden="true">&#8594;</span></a></div><div class="footer-column"><h2>Explore HAF</h2><nav aria-label="Footer navigation">'+footLinks(general)+'</nav></div><div class="footer-column"><h2>Consulting programmes</h2><nav aria-label="Footer programmes">'+footLinks(programmes)+'</nav><a class="footer-text-link" href="#programmes">View all programmes <span aria-hidden="true">&#8594;</span></a></div><div class="footer-column footer-contact"><h2>Programme enquiries</h2><p><strong>Monday to Saturday</strong><br>10 am – 7 pm IST<br>Sunday: Closed</p><p class="footer-response">Replies generally within 24 hours, excluding Sundays.</p><a class="footer-contact-link" href="#contact">Contact the practice <span aria-hidden="true">&#8599;</span></a></div></div><div class="wrap footer-disclaimer"><p>The Human Architecture Framework™ provides evidence-informed educational and consulting guidance and is not a substitute for appropriate clinical assessment, diagnosis or treatment.</p></div><div class="footer-bottom"><div class="wrap footer-bottom-content"><p>© 2026 Dr. Bhumi Sarvaiya. All rights reserved.</p><nav aria-label="Legal and account links">'+footLinks(policies)+footLinks(offline?[['admin','Founder dashboard'],['room/sample','Video + workbook'],['admin/sessions','Sample PDFs']]:[])+'</nav><a class="footer-top" href="#home" aria-label="Back to top">Back to top <span aria-hidden="true">&#8593;</span></a></div></div>'
 }
 if(!route||route==='home')main.innerHTML=homePage()
 else if(compact()&&['resume','portal','book','proposal','return'].includes(route))main.innerHTML=route==='portal'&&state.clientEmail&&!state.admin?portalPage(key):compactJourney(c?.id,route==='resume'?key:undefined)
 else if(route==='journey'&&c)main.innerHTML=programmeDetail(c)
 else if(compact()&&route==='finder')main.innerHTML=sub('Find a programme','Choose your programme',p('Choose the situation you most want to work on.'),choices)
 else if(route==='framework')main.innerHTML=frameworkPage()
 else if(route==='request')main.innerHTML=requestScreen(key)
 else if(route==='programmes')main.innerHTML=programmePage()
 else if(route==='founder')main.innerHTML=founderPage()
 else if(compact()&&route==='approach')main.innerHTML=approachPage()
 else if(route==='approach')main.innerHTML=sub('Approach & expertise','Two ways to <em>begin.</em>',p('Choose the programme closest to your current situation. Read the private proposal before deciding whether to enrol directly or speak to the founder first.')+link('programmes','Explore programmes'),'<div class="choices">'+paths+'</div>')
 else if(route==='contact')main.innerHTML=sub('Contact','Get in touch',p('Ahmedabad, Gujarat, India · International online consulting')+p('Monday–Saturday, 10 AM–7 PM IST. Replies generally within 24 hours, excluding Sundays.')+p('For programme questions, collaborations and speaking invitations, use the enquiry form.')+(s.phone?ext('https://wa.me/'+s.phone,'WhatsApp the practice'):'')+'<div class="haf-start"><h3>Ready to begin your journey?</h3><p>Already chosen a programme? Sign in to start enrolment.</p>'+link('resume','Begin Your Journey')+'</div>',heading('Send an enquiry')+notice()+p('Do not share sensitive personal or medical information. Email delivery is disabled; your demo enquiry appears in the founder dashboard.')+form('contactEnquiry',input('name','Full name','text','','maxlength="100"')+input('email','Email address','email')+input('country','Country','text','','maxlength="90" list="haf-countries" autocomplete="country"')+countryList()+select('nature','Nature of enquiry',['Consulting Programme Enquiry','Professional Collaboration','Research & Academic Consultation','Speaking & Professional Engagements','General Enquiry','Other'].map(x=>[x,x]))+area('message','Your message','',1200)+consent('I have read and agree to the Privacy Policy.')+link('privacy','Privacy policy','line'),'Send enquiry'))
 else if(route==='journey'&&c&&!offline&&state.staging&&!state.clientEmail)main.innerHTML=sub('Client access','Sign in to continue',p('Register or sign in with your email before opening a proposal.'),link('resume','Client sign in'))
 else if(route==='journey'&&c)main.innerHTML=sub('Pillar 0'+c.pillar+' · '+c.audience,c.name+' <em>Consulting</em>',figure(c.id,c.name)+heading(c.prompt)+p(escape(c.focus))+c.topics.map(t=>'<div class="history">'+t+'</div>').join(''),heading('View your private proposal')+p('See what is included, review the fee and compare both enrolment options.')+notice()+form('enquire',input('name','Name','text',offline?'Sample Client':'','maxlength="100"')+input('email','Email address','email',offline?'client@example.com':state.clientEmail||'','maxlength="180"'+(state.clientEmail?' readonly':''))+input('country','Country','text',offline?'India':'','maxlength="90"')+consent('I agree to the use of these details for my enquiry.'),'Open proposal',c.id)+link('privacy','Privacy policy','line')+'<hr>'+link('resume','Return to my proposal','line'))
 else if(record?.guest)main.innerHTML=sub('Private consultation','Your session',p('This invitation opens only the consultation room.'),link('room/'+record.id,'Enter the room'))
 else if(route==='proposal'&&record)main.innerHTML=journey(record,path)+panels.client(record)
 else if(['resume','proposal','return'].includes(route)){
 const guest=!offline&&state.records.find(r=>r.guest)
 if(guest)main.innerHTML=sub('Private consultation','Your session',p('You joined using a private invitation. No email verification is needed for this session.')+link('room/'+guest.id,'Return to consultation')+btn('logout','Leave guest session','','plain'),p('To access a registered client account, leave the guest session, then sign in with your email.'))
 else if(!offline&&state.admin)main.innerHTML=sub('Founder access','Signed in as founder',p('Sign out or open a private browser window to sign in as a client.')+btn('logout','Sign out','','plain'),link('admin','Open founder dashboard'))
 else if(!offline&&!state.clientEmail&&!state.records.length){
 const fields=input('email','Client email','email','','autocomplete="email"')+(state.staging&&!state.demoLogin?input('stageKey','Private staging access code','password','','autocomplete="off"'):'')
 main.innerHTML=sub('Client access',key==='register'?'Register':key==='continue'?'Continue Journey':'Register or sign in',p(state.demoLogin?'Demo only. Enter a fictional email, request OTP, then enter 123. No email is sent.':state.staging?'Test environment only. Enter a fictional email and the private staging access code, request an OTP, then enter 123. No email is sent.':'Enter your email to receive a verification code.'),form('clientCode',fields,'Request OTP')+'<hr>'+form('clientLogin',fields+input('otp','Verification code','text','','inputmode="numeric" autocomplete="one-time-code"'),'Verify and continue')+link('admin','Founder sign-in','line'))
 }else main.innerHTML=sub('Personal access','My Journey',notice()+(!offline&&state.clientEmail?p('Signed in as '+escape(state.clientEmail)):'')+(state.records.length?state.records.map(r=>link('proposal/'+r.id,r.course.name+' &middot; '+escape(r.name)+' &middot; '+titles[r.state],'row')).join(''):p('No saved proposals yet.'))+(offline?'':btn('logout','Sign out','','plain')),link('programmes','Choose a programme')+(!offline&&state.staging&&state.clientEmail?p(state.demoLogin?'You can sign in on another device with the same fictional email and test OTP.':'You can sign in on another device with the same email, private staging access code and test OTP.'):!offline&&!state.clientEmail&&state.delivery?form('recover',input('email','Enquiry email','email'),'Request a fresh link'):!offline&&!state.clientEmail?p('To access a registered client account, sign out and sign in with your email.'):''))
 }
 else if(route==='admin')main.innerHTML=offline||state.admin?record?manage(record)+panels.office(record):dashboard(key,path):sub('Restricted access','Founder sign-in',p(state.demoLogin?'Demo only. Use the founder email and password. Do not enter real client records.':'Use your private founder credentials.'),form('login',(state.adminEmailRequired?input('email','Founder email','email','','autocomplete="username"'):'')+(state.staging&&!state.demoLogin?input('stageKey','Private staging access code','password','','autocomplete="off"'):'')+input('password','Password','password','','autocomplete="current-password"')+(state.mfa?input('otp','Email code · leave blank to request one','text','','autocomplete="one-time-code" data-optional'):''),'Sign in'))
 else if(Object.hasOwn(policy,route)){const [title,a,b]=policy[route];main.innerHTML=sub('The Human Architecture Framework™',title,p(escape(route==='insights'&&s.caseNote?s.caseNote:a))+p(b),link('contact','Contact'))}
 if(!compact()&&!['','home','framework','programmes','founder'].includes(route))panels.publicSite(main,route)
 if(publicPage){main.querySelectorAll('img.art, img.building').forEach(el=>el.remove());root.querySelectorAll('nav a,.architecture-explore,.architecture-nav>.logo').forEach(a=>{if(a.getAttribute('href')==='#'+(route==='journey'?'programmes':route||'home'))a.setAttribute('aria-current','page')})}
 workspaceShell(route,key)
 panels.refresh(root)
 if($('[name=stage]'))filterRecords()
 const journal=$('[data-journal]')
 if(journal)journal.value=sessionStorage.getItem('journal-'+journal.dataset.journal)||''
 const draft=$('[data-action=intake]')
 if(draft){
 const v=JSON.parse(sessionStorage.getItem('intake-'+draft.dataset.id)||'{}')
 for(const k of ['context','goal','topic'])if(v[k])draft.elements[k].value=v[k]
 }
 const tick=()=>{for(const el of root.querySelectorAll('[data-until]')){
 const mins=Math.ceil((+el.dataset.until-Date.now())/60000)
 el.textContent=mins<=0?'Scheduled start has passed':mins>=1440?Math.floor(mins/1440)+' days to go':Math.floor(mins/60)+'h '+mins%60+'m to go'
 }}
 tick()
 if(isBooked(record||{})||record?.state==='review')ticker=setInterval(()=>{tick();if(!offline&&record?.state==='review'&&!document.hidden&&!root.querySelector('textarea:focus'))run()},60000)
 if(!['admin','portal','resume','book','proposal','return'].includes(route)&&route&&route!=='home')main.insertAdjacentHTML('afterbegin','<div class="wrap crumb"><a href="#home">← Home</a> &nbsp; / &nbsp; '+escape(pages[route]||c?.name||policy[route]?.[0]||'My Journey')+'</div>')
 main.insertAdjacentHTML('afterbegin','<div class="wrap status" role="status">'+escape(flash)+'</div>')
 flash=''
 if(!offline&&state.clientEmail&&$('#portal-session-list')){lastSessionStamp=sessionStamp(state);clearInterval(ticker);ticker=setInterval(pollSessions,12000)}
 const target=route==='framework'&&/^[124]$/.test(key)?document.getElementById('pillar-'+key):null
 if(target){target.open=true;target.querySelector('summary').focus({preventScroll:true});target.scrollIntoView({block:'center'})}
 else window.scrollTo({top:0,behavior:'instant'})
}
async function run(act='view',data={}){
 if(loading)return
 loading=true
 const offlineAdmin=location.hash.startsWith('#admin')
 try{
 let id
 if(offline){
 roles.admin=offlineAdmin
 if(act==='material'&&data.pdf.length+JSON.stringify(db).length>4400000)throw Error('The offline demo has limited storage. Use a smaller sample here. Hosted uploads accept up to 8 MB.')
 if(act==='seed'){
 const test=structuredClone(db)
 const now=Date.now()
 for(const [i,stage] of ['review','agreement','booked','done','proposal'].entries()){
 const rid=update(test,roles,'enquire',{course:['parent','work','study'][i%3],name:['Riya · Demo','Sam · Demo','Ira · Demo','Noah · Demo','Asha · Demo'][i],country:['India','Canada','India','UK','India'][i],email:'demo'+i+'@example.org',consent:true},now-i*86400000,true)
 const entry=test.records.find(x=>x.id===rid)
 if(stage!=='proposal')update(test,roles,'intake',{id:rid,consent:true,topic:entry.course.topics[0],context:'A busy week with competing priorities.',goal:'Agree on one practical change.'},now,true)
 if(['agreement','booked','done'].includes(stage))update(test,roles,'accept',{id:rid},now,true)
 if(['booked','done'].includes(stage)){
 for(const act of ['sign','signed','paid','book'])update(test,roles,act,{id:rid,ref:'DEMO',consent:true,slot:test.slots.find(t=>!test.records.some(x=>x.session===t)),zone},now,true)
 if(stage==='done'){
 entry.session=now-86400000;update(test,roles,'complete',{id:rid},now,true)
 update(test,roles,'summary',{id:rid,consent:true,summary:'We explored a recurring difficulty.',practice:'Pause before responding.',plan:'Try a five-minute check-in.\nWrite down what changed.'},now,true)
 entry.follow=now-10000
 }
 }
 }
 db=test
 }else if(act==='reset'){
 if(!confirm('Clear all sample records and website edits on this device?'))return
 db=initial(true);roles.ids=[]
 }else if(act!=='view'){
 const next=structuredClone(db)
 id=update(next,roles,act,data,Date.now(),true);db=next
 }
 try{localStorage.setItem(storageKey,JSON.stringify({db,ids:roles.ids}))}catch{flash='Storage unavailable. This demonstration will reset when closed.'}
 state=view(db,roles)
 }else{
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:act,data})})
 const json=await res.json()
 if(!res.ok)throw Error(json.error||'Please refresh and try again.')
 if(json.clientChallenge){
 const verify=$('form[data-action=clientLogin]');verify.elements.email.value=data.email;if(verify.elements.stageKey)verify.elements.stageKey.value=data.stageKey;$('.status').textContent=state.staging?'Test OTP requested. Use 123.':'Check your email for the verification code.';verify.elements.otp.focus();return
 }
 if(json.challenge){$('.status').textContent='Check your founder email and enter the six-digit code below.';$('[name=otp]').focus();return}
 state=json;stagingSeen=stagingSeen||!!json.staging;id=json.id
 if(json.joinId)history.replaceState(null,'','#room/'+json.joinId)
 }
 if(act==='clientLogin'||act==='simpleBook'&&!state.admin)history.replaceState(null,'','#resume')
 if(act==='simpleBook'&&state.admin&&data.slot==='now')history.replaceState(null,'','#room/'+id+'/founder')
 if(act==='clarityEnquiry')flash='Your Clarity Call request was recorded. No payment was taken.'
 if(act==='proposalRequest'&&location.hash.startsWith('#request')){
  $('main').innerHTML=requestScreen(data.course,true)
  window.scrollTo(0,0)
  return
 }
 if(act==='contactEnquiry')flash='Your demo enquiry was received. Email delivery is not enabled.'
 if(act==='nextPhase')flash='Next phase released.'
 if(act==='issueCertificate')flash='Completion certificate issued. The founder can print it and send it manually.'
 if(act==='simpleBook')flash=state.records.find(r=>r.id===id)?.state==='booked'?'Session booked.':'Session request saved.'
 if(act==='finishInstant')history.replaceState(null,'','#admin/sessions')
 if(act==='erase')history.replaceState(null,'','#admin/clients')
 if(act==='intake')sessionStorage.removeItem('intake-'+data.id)
 if(['summary','prepare','feedback','hours','note','material','publish','appearance','followed','worksheet','task','another','rebook','cancel','replaceTime','missed','eraseRequest'].includes(act))flash='Changes saved.'
 if(act==='settings'||act==='programmeSettings')flash='Changes saved. Existing proposals keep their original terms.'
 if(act==='saveProfile')flash='Profile saved.'
 if(act==='recover')flash='If the enquiry is on file, a fresh access link has been requested.'
 if(act==='enquire'||act==='return'||act==='intake'||act==='release')history.replaceState(null,'','#proposal/'+id)
 if(['logout','reset'].includes(act))for(const k of Object.keys(sessionStorage))if(/^(intake-|journal-|tha:workbook:)/.test(k))sessionStorage.removeItem(k)
 if(act==='logout')history.replaceState(null,'','#resume')
 render()
 root.removeAttribute('data-booting')
 }catch(err){
 if(act==='claimRoom'){history.replaceState(null,'','#resume');flash=err.message;loading=false;return run()}
 if(act==='return'){history.replaceState(null,'','#resume');flash='Link unavailable. Request a fresh link.';loading=false;return run()}
 if(root.hasAttribute('data-booting')){const boot=root.nextElementSibling;if(boot?.id==='tha-boot'){boot.setAttribute('role','alert');boot.querySelector('p').textContent='Unable to load the website. Please refresh and try again.'}return}
 const target=$('.status')||$('main')
 const line=document.createElement('p');line.className='warn';line.setAttribute('role','alert');line.textContent=err.message
 if(target.classList.contains('status'))target.replaceChildren(line);else target.prepend(line)
 line.scrollIntoView({block:'center'})
 }finally{loading=false}
}
async function retrieve(key){
 const result=offline?db.materials.find(m=>m.key===key):await (await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'download',data:{key}})})).json()
 if(!result?.pdf)throw Error('Worksheet unavailable.')
 return Uint8Array.from(atob(result.pdf),c=>c.charCodeAt(0))
}
async function click(e){
 const control=e.target.closest('.haf-model button')
 if(control){
  const model=control.closest('.haf-model'),buttons=[...model.querySelectorAll('[data-model]')]
  const current=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')
  const next=control.hasAttribute('data-model')?Number(control.dataset.model):(current+Number(control.dataset.step)+6)%6
  if(control.classList.contains('dial-pillar')){
   const programme=pillarData[next][4]
   location.hash=programme?'journey/'+programme:'framework/'+(next+1)
   return
  }
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i%6===next)))
  model.querySelector('.model-copy').innerHTML=pillarCaption(next)
  return
 }
 const t=e.target.closest('button')
 if(t?.dataset.action==='finishInstant'&&!confirm('End this instant session for both participants and invalidate the link?'))return
 if(t?.dataset.invite){
 t.disabled=true
 const box=t.parentElement.querySelector('.invitation')||$('.invitation');box.textContent='Creating link…'
 try{
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'roomLink',data:{id:t.dataset.invite}})})
 const data=await res.json()
 if(!res.ok)throw Error(data.error||'Refresh your sign-in.')
 box.innerHTML='<label>Room only · expires '+displayDate(data.expires)+'<input readonly value="'+escape(data.url)+'"></label><button type="button" class="action" data-copy-room>Copy invitation</button>'
 }catch(err){box.textContent=err.message}
 t.disabled=false;return
 }
 if(t?.hasAttribute('data-copy-room')){
 const field=t.closest('.invitation')?.querySelector('input')||$('.invitation input');field.select()
 try{await navigator.clipboard.writeText(field.value);t.textContent='Copied'}catch{t.textContent='Use Ctrl+C to copy'}
 return
 }
 if(t?.hasAttribute('data-print'))return window.print()
 if(t?.dataset.task)return run('task',{id:t.dataset.id,index:t.dataset.task,at:t.dataset.at})
 if(t?.dataset.finished)return run('worksheet',{id:t.dataset.id,key:t.dataset.finished})
 if(t?.hasAttribute('data-journal-save'))return saveBlob($('[data-journal]').value,'text/plain','My-reflection.txt')
 if(t?.dataset.material){
 try{
 saveBlob(await retrieve(t.dataset.material),'application/pdf','Worksheet.pdf')
 }catch{alert('Unable to open worksheet. Refresh your access.')}
 return
 }
 const el=e.target.closest('button[data-action]')
 const d=$('.journey-access')
 if(d&&(!d.contains(e.target)||e.target.closest('a')))d.open=false
 const m=$('.menu')
 if(m&&(!m.contains(e.target)||e.target.closest('a')))m.open=false
 if(e.target.closest('a')?.getAttribute('href')===location.hash){window.scrollTo(0,0)};if(!el)return
 const {action,id}=el.dataset
 if(action==='calendar'){
 const r=state.records.find(x=>x.id===id)
 const t=r.session||r.call
 const fmt=n=>new Date(n).toISOString().replace(/[-:]/g,'').replace('.000','')
 const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//THA//EN','BEGIN:VEVENT','UID:'+r.id+'-'+t+'@tha','DTSTAMP:'+fmt(Date.now()),'DTSTART:'+fmt(t),'DTEND:'+fmt(t+((r.session?r.minutes:r.callMinutes)||60)*60000),'SUMMARY:'+(offline?'DEMO - ':'')+(r.session?r.course.name:'Private Clarity Call'),...((r.session?r.sessionUrl:r.callUrl)?['URL:'+new URL(r.session?r.sessionUrl:r.callUrl).href]:[]),'END:VEVENT','END:VCALENDAR',''].join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/calendar'}));a.download='THA-appointment.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);return
 }
 run(action,{id,slot:id,...(action==='clarityEnquiry'?{course:id}:{})})
}
async function submit(e){
 e.preventDefault();const f=e.target
 try{const fields=Object.fromEntries(new FormData(f));if(f.dataset.action==='saveProfile'){fields.avatar=await avatarData(fields.avatarFile);delete fields.avatarFile}const action=f.dataset.action==='clientLogin'&&e.submitter?.value==='request'?'clientCode':f.dataset.action;await run(action,await prepareData({...fields,id:f.dataset.id,course:f.dataset.id||fields.course,...(action==='slot'?{slot:new Date(f.elements.slot.value).getTime()}:{})},action))}catch(err){alert(err.message)}
}
function filterRecords(){
 const stage=$('[name=stage]').value,query=$('[name=search]').value.toLowerCase()
 root.querySelectorAll('#records .row').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(query)||!(stage==='any'||row.dataset.stage===stage||stage==='agreements'&&['agreement','counter'].includes(row.dataset.stage)))
}
function onInput(e){
 if(['stage','search'].includes(e.target.name))filterRecords()
 if(e.target.closest('.period'))panels.refresh(root)
 if(e.target.dataset.journal)sessionStorage.setItem('journal-'+e.target.dataset.journal,e.target.value)
 const f=e.target.form
 if(f?.dataset.action==='intake')sessionStorage.setItem('intake-'+f.dataset.id,JSON.stringify(Object.fromEntries(new FormData(f))))
 if(e.target.name==='zone'&&e.target.form?.elements.slot){zone=e.target.value;const opts=e.target.form.elements.slot.options;for(const o of opts)if(Number(o.value))o.textContent=displayDate(+o.value,zone)}
}
function key(e){if(e.key!=='Escape')return;const d=$('.journey-access[open]')||$('.menu[open]');if(d){d.open=false;d.querySelector('summary').focus()}}
function navigate(){
 const claim=location.hash.match(/^#join\/([a-f0-9]{64})$/)?.[1]
 if(claim&&!offline){history.replaceState(null,'','#resume');return run('claimRoom',{token:claim})}
 const token=location.hash.match(/^#return\/([a-f0-9]{64})$/)?.[1]
 if(token){history.replaceState(null,'','#resume');run('return',{token})}
 else run()
}
window.addEventListener('hashchange',navigate)
root.addEventListener('click',click)
root.addEventListener('submit',submit)
root.addEventListener('input',onInput)
window.addEventListener('keydown',key)
navigate()
return ()=>{clearInterval(ticker);closeRoom?.();window.removeEventListener('hashchange',navigate);window.removeEventListener('keydown',key);root.removeEventListener('click',click);root.removeEventListener('submit',submit);root.removeEventListener('input',onInput)}
}
