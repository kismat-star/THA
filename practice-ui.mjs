export function practiceUI(api){
 const {state,offline,escape:e,link,heading:h,p,form,input,area,select,consent,btn,displayDate:dt,usd,zone,figure,titles,isBooked,when,clientCode}=api
 const s=state.settings,rs=state.records
 const option=(name,title,list,v)=>select(name,title,list.map(x=>[String(x),String(x)]),String(v))
 const fold=(title,b,open=false)=>'<details class="fold" '+(open?'open':'')+'><summary>'+title+'</summary>'+b+'</details>'
 const date=n=>new Date(n).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
 const tag=t=>'<span class="tag">'+e(t)+'</span>'
 const row=(r,why)=>link('admin/'+r.id,'<span><strong>'+e(r.name)+'</strong><br>'+e(clientCode(r))+' · '+e(r.course.name)+'</span>'+tag(why),'row')
 const card=(title,text,url)=>'<a class="stat" href="#'+url+'"><span>'+title+'</span><strong>'+text+'</strong></a>'
 const upcoming=rs.filter(isBooked).sort((a,b)=>when(a)-when(b)),today=upcoming.filter(r=>date(when(r))===date(Date.now()))
 const reviews=rs.filter(r=>r.state==='review'),due=rs.filter(r=>r.follow&&r.follow<=Date.now())
 const next={proposal:'Choose how to begin',review:'Awaiting founder review',agreement:'Review your agreement',counter:'Waiting for the founder',callDue:'Confirm your call',due:'Review payment',schedule:'Choose a time',booked:'Prepare for your session',callBooked:'Prepare for your call',done:'Review your action plan',called:'Continue enrolment',declined:'Contact the founder',cancelled:'Choose another time',missed:'Choose another time'}
 function overview(){
 const queue=[...new Set([...today,...reviews,...due,...rs.filter(r=>r.eraseRequest||['agreement','counter'].includes(r.state))])]
 return '<div class="brief">'+h('Today · '+date(Date.now()))+'<div class="metrics">'+[card('New enquiries',rs.filter(r=>r.state==='proposal').length,'admin/clients'),card('Review intake',reviews.length,'admin/clients/review'),card('Appointments today',today.length,'admin/calendar'),card('Agreements',rs.filter(r=>['counter','agreement'].includes(r.state)).length,'admin/clients/agreements'),card('Payments due',rs.filter(r=>['due','callDue'].includes(r.state)).length,'admin/payments'),card('Follow-ups due',due.length,'admin/follow'),card('Active bookings',upcoming.length,'admin/sessions'),card('Completed',rs.filter(r=>r.state==='done').length,'admin/clients/done')].join('')+'</div>'+h('Needs your attention')+(queue.map(r=>row(r,r.eraseRequest?'Deletion review':today.includes(r)?dt(when(r)):due.includes(r)?'Follow-up due':titles[r.state])).join('')||p('You are up to date.'))+'</div>'
 }
 function progress(r){
 const steps=[['Proposal',true],['Intake',r.intake],['Review',r.completed||r.events.some(x=>x.state==='agreement')],['Signatures',r.agreed],['Payment',r.paid||r.amount===0],['Booking',r.session],['Session',r.state==='done'],['Summary',r.summaries?.length]]
 return '<div class="progressbox">'+tag(clientCode(r))+' '+tag(titles[r.state])+h(next[r.state])+'<ol class="rail">'+steps.map(([t,v])=>'<li class="'+(v?'checked':'')+'">'+(v?'✓ ':'')+t+'</li>').join('')+'</ol>'+(isBooked(r)?p(dt(when(r),r.zone)+' · <b data-until="'+when(r)+'"></b>'):'')+'</div>'
 }
 function actions(r){
 const blocks=(r.summaries||[]).map(item=>'<article class="memo">'+h('Session notes · '+date(item.at))+p(e(item.summary))+p(e(item.practice))+item.tasks.map((t,i)=>'<button type="button" class="row task" data-task="'+i+'" data-id="'+r.id+'" data-at="'+item.at+'" aria-pressed="'+t.done+'">'+(t.done?'✓ ':'○ ')+e(t.text)+'</button>').join('')+'</article>').join('')
 return blocks
 }
 function appointments(r){
 const times=state.slots.map(t=>[t,dt(t,r.zone)])
 const swap=times.length?form(isBooked(r)?'replaceTime':'rebook',select('slot','New time · '+e(r.zone),times),isBooked(r)?'Confirm change':'Book again',r.id):p('No alternative times are available. Contact the practice.')
 if(!isBooked(r))return ['missed','cancelled'].includes(r.state)?swap:''
 const t=when(r),mins=(r.state==='callBooked'?r.callMinutes:r.minutes)||60
 const fmt=n=>new Date(n).toISOString().replace(/[-:]/g,'').replace('.000','')
 const google='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Private consultation',dates:fmt(t)+'/'+fmt(t+mins*60000)})
 return '<p><a href="'+google+'" class="line" target="_blank" rel="noreferrer">Add to Google Calendar ↗</a></p>'+fold('Change or cancel this appointment',swap+form('cancel',consent('Release this appointment. This does not issue a refund.'),'Cancel appointment',r.id)+(state.admin?form('missed',consent('The participant did not attend.'),'Record no-show',r.id):''))
 }
 function materialList(r){
 return state.materials?.filter(m=>!r||m.live&&[r.id,r.course.id,'all'].includes(m.target)).map(m=>'<div class="memo"><b>'+e(m.name)+'</b> '+tag('v'+m.rev)+' '+tag(m.live?'Published':'Draft')+p(e(m.note))+'<button type="button" class="line" data-material="'+m.key+'">Download PDF ↓</button> '+(r?(r.worksheets?.[m.key]?tag('Completed'):'<button class="plain" data-finished="'+m.key+'" data-id="'+r.id+'">Mark complete</button>'):btn('publish',m.live?'Withdraw':'Publish',m.key,'plain')+p('Assigned to '+e(rs.find(x=>x.id===m.target)?.name||m.target)+(m.phase?' · Phase '+m.phase+' · '+(m.release==='after'?'After completion':'During phase'):' · All phases')))+'</div>').join('')||''
 }
 function client(r){
 const payments=[r.callPaid&&'Clarity Call · US$125 · '+date(r.callPaid),r.paid&&'Programme · '+usd(r.amount)+' · '+date(r.paid)].filter(Boolean)
 return '<section class="wrap extras">'+appointments(r)+actions(r)+(isBooked(r)?fold('Prepare for your session',form('prepare',area('prepare','What should we discuss?',r.prepare),'Share with founder',r.id)):'')+(materialList(r)?fold('Assigned worksheets',materialList(r),true):'')+
 fold('My documents and payments',p('Proposal · '+e(r.course.structure))+p(r.agreed?'Agreement confirmed on '+date(r.agreed)+'. Keep your signed copy from the signing service.':'Agreement pending.')+payments.map(p).join('')+(payments.length?'<button class="line" data-print>Print payment summary</button>':'')+p('Call credit applied · '+usd(r.credit||0)))+
 fold('Private reflection journal',p('Kept in this tab only. Download before closing. No entries are sent to the founder.')+'<textarea data-journal="'+r.id+'" aria-label="Personal reflection" rows="6"></textarea><button class="line" data-journal-save>Save a copy</button>')+
 (r.state==='done'?fold('How was your session?',form('feedback',option('rating','Rating out of five',[5,4,3,2,1],r.feedback?.rating||5)+area('comment','Private feedback',r.feedback?.comment,1200,true),'Submit feedback',r.id)):'')+
 fold('Activity and support',timeline(r)+link('contact','Contact the practice','line')+(r.eraseRequest?p('Deletion review requested.'):form('eraseRequest',consent('Ask the founder to review deletion of my record.'),'Request data deletion',r.id)))+'</section>'
 }
 function timeline(r){return [...(r.history||[]),...r.events].sort((a,b)=>b.at-a.at).map(x=>'<div class="history">'+dt(x.at)+' · '+e(x.event||titles[x.state])+'</div>').join('')}
 function office(r){
 return '<section class="wrap extras">'+tag(clientCode(r))+appointments(r)+(r.prepare?h('Client questions')+p(e(r.prepare)):'')+
 (r.feedback?p('Feedback · '+r.feedback.rating+'/5 · '+e(r.feedback.comment)):'')+
 fold('Private notes and follow-up',p('Only the founder sees these notes.')+form('note',area('note','Founder notes',r.note,5000,true)+input('follow','Follow up on · '+zone,'datetime-local',r.follow?localTime(r.follow):'','data-optional')+input('followText','Reminder','text',r.followText,'data-optional'),'Save privately',r.id)+(r.follow?btn('followed','Close follow-up',r.id,'plain'):''),true)+
 (['done','called'].includes(r.state)?fold('Share a session summary',form('summary',area('summary','Discussion and observations')+area('practice','Suggested practice', '',1400,true)+area('plan','Action items · one per line')+consent('These notes can be shared with the client.'),'Save and share',r.id),true):'')+
 (r.state==='done'?fold('Schedule another included session',form('another',consent('This session is included in the existing programme fee.'),'Enable next booking',r.id)):'')+
 fold('Activity and action plans',timeline(r)+(r.summaries||[]).map(x=>p(e(x.summary))+p(e(x.practice))+x.tasks.map(t=>p((t.done?'✓ ':'○ ')+e(t.text))).join('')).join('')+p('Worksheets completed · '+Object.keys(r.worksheets||{}).length)+link('admin/tools','Assign worksheet','line'))+
 fold(r.eraseRequest?'Deletion requested':'Data management',form('erase',input('code','Enter '+clientCode(r)+' to confirm')+consent('I reviewed retention requirements. Permanently remove this active record and its assigned files.'),'Delete record',r.id))+'</section>'
 }
 function localTime(t){const d=new Date(t);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
 function schedule(){
 const a=state.hours||{}
 return fold('Weekly availability',p('Generate open times in '+zone+'. Existing bookings are kept. New hours replace unbooked slots.')+form('hours',input('first','Start date','date',localTime(Date.now()+86400000).slice(0,10))+input('weeks','Number of weeks','number',6,'min="1" max="26"')+'<div class="daychecks">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((n,i)=>'<label><input type="checkbox" name="day'+i+'" '+((a.days||'12345').includes(String(i))?'checked':'')+'>'+n+'</label>').join('')+'</div>'+input('start','Start','time',a.start||'10:00')+input('end','End','time',a.end||'18:00')+option('minutes','Session length in minutes',[30,45,60,75,90],a.minutes||60)+option('buffer','Buffer in minutes',[0,10,15,30],a.buffer??15)+input('limit','Maximum appointments per day','number',a.limit||5,'min="1" max="20"')+input('off','Days off · YYYY-MM-DD, separated by commas','text',a.off?.join(', '),'data-optional')+consent('Replace all unbooked slots with this schedule.'),'Generate availability'))+h('Upcoming appointments')+(upcoming.map(r=>row(r,dt(when(r)))).join('')||p('No appointments yet.'))
 }
 function tools(){
 return h('Toolkit library')+p('Upload a blank, trusted PDF under 8 MB. Use the same title for a new version. Review the draft before publishing.')+form('material',input('title','Worksheet title')+input('file','Unencrypted PDF','file','','accept=".pdf"')+select('target','Assign to',[['all','All clients'],...s.courses.map(c=>[c.id,c.name]),...rs.map(r=>[r.id,clientCode(r)+' · '+r.name])]) +select('phase','Journey phase',[['0','All phases'],...Array.from({length:7},(_,i)=>[String(i+1),'Phase '+(i+1)])],'0')+select('release','Release timing',[['during','During phase'],['after','After phase completion']],'during')+area('note','Client instructions','',600,true)+fold('Arrange pages and add fields',input('order','Page order, for example 2,1,3','text','','data-optional')+area('fields','One field per line · page, type, left, top, width, height, name, options','','1000',true)+p('Measurements use PDF points from the top left. Types include text, check and list. Example entries')+'<pre>1,text,60,180,260,45,Goal\n1,check,60,250,16,16,Ready\n1,list,60,300,150,25,Review,Yes|No</pre>'),'Save draft')+materialList()
 }
 function reports(){
 return h('Practice reports')+p('Filter by enquiry date. Payments reflect recorded test transactions for these enquiries.')+'<div class="period">'+input('from','From','date','','data-optional')+input('to','Through','date','','data-optional')+'</div><div id="numbers"></div><button class="action" data-export>Export Excel report</button>'
 }
 function refresh(root){
 const out=root.querySelector('#numbers');if(!out)return
 const from=root.querySelector('[name=from]').value,to=root.querySelector('[name=to]').value
 const rows=rs.filter(r=>{const d=localTime(r.at).slice(0,10);return (!from||d>=from)&&(!to||d<=to)})
 const n=rows.length,paid=rows.filter(r=>r.paid).length
 const blocks=[['Enquiries',n],['Paid programmes',paid],['Conversion',n?Math.round(paid*100/n)+'%':'—'],['Received USD',rows.reduce((a,r)=>a+(r.paid?r.amount:0)+(r.callPaid?125:0),0)],['Pending USD',rows.reduce((a,r)=>a+(r.state==='due'?r.amount||0:r.state==='callDue'?125:0),0)],['Completed sessions',rows.reduce((a,r)=>a+(r.state==='done'?1:0)+(r.past||[]).filter(i=>i.result==='Completed').length,0)],['Cancellations',rows.reduce((a,r)=>a+(r.past||[]).filter(i=>i.result==='Cancelled').length,0)],['Follow-ups',rows.filter(r=>r.follow).length]]
 const groups=[]
 for(const [title,fn] of [['Programme',r=>r.course.name],['Country',r=>r.country],['Month',r=>localTime(r.at).slice(0,7)],['Feedback',r=>r.feedback?.rating?r.feedback.rating+'/5':'Unrated']]){
 const map=new Map()
 for(const r of rows){const k=fn(r);map.set(k,(map.get(k)||0)+1)}
 groups.push([title,'Count'],...map.entries())
 }
 out.innerHTML='<div class="metrics">'+blocks.map(([k,v])=>'<div class="stat">'+k+'<strong>'+v+'</strong></div>').join('')+'</div>'+groups.map(([k,v])=>v==='Count'?h(k):'<div class="barline"><span>'+e(k)+'</span><meter min="0" max="'+n+'" value="'+v+'"></meter> '+v+'</div>').join('')
 root.querySelector('[data-export]').onclick=()=>excel([['Metric','Value'],...blocks,...groups,['ID','Programme','Country','Stage','Enquiry date','Paid USD','Call USD','Credit USD'],...rows.map(r=>[clientCode(r),r.course.name,r.country,titles[r.state],date(r.at),r.paid?r.amount:0,r.callPaid?125:0,r.credit||0])])
 }
 function extraTab(tab){
 if(tab==='tools')return tools()
 if(tab==='reports')return reports()
 if(tab==='follow')return h('Follow-up list')+(rs.filter(r=>r.follow).sort((a,b)=>a.follow-b.follow).map(r=>row(r,dt(r.follow)+' · '+(r.followText||'Check in'))).join('')||p('No follow-ups scheduled. Set a reminder in a client profile.'))
 if(tab==='audit')return h('Activity log')+p('Recent founder and client actions. Private note contents are excluded.')+(state.audit||[]).map(a=>p(dt(a.at)+' · '+e(a.by)+' · '+e(a.code)+' · '+e(a.event))).join('')
 return ''
 }
 const profile=()=>fold('Founder photo, credentials and client voice',form('appearance',input('portrait','Approved photo URL on this website','url',s.portrait,'data-optional')+area('credentials','Verified credentials',s.credentials,450,true)+area('testimonial','Approved quotation',s.testimonial,600,true)+'<label class="tick"><input type="checkbox" name="consent" '+(s.testimonial?'checked':'')+'> I have permission to publish this quotation. Uncheck to remove.</label>','Update public profile'))
 function publicSite(main,route){
 if(!offline){
 const map={programmes:'programmes',founder:'about',approach:'how-it-works',contact:'contact',framework:'framework','journey/parent':'responsive-parenting','journey/work':'professional-vitality','journey/study':'scholar-mindset'}
 for(const a of document.querySelectorAll('#site a[href^="#"]')){
 const slug=a.getAttribute('href').slice(1)
 if(Object.hasOwn(map,slug))a.setAttribute('href','/'+map[slug])
 }
}
if(!route||route==='home'){
 main.querySelector('.intro').insertAdjacentHTML('beforeend',link('finder','Help me choose','line finderlink'))
 main.querySelector('#approach').insertAdjacentHTML('afterend','<section class="wrap tryit"><div>'+figure('parent','Family working together on a worksheet')+'</div><div>'+tag('Inside a session')+'<h2>Try a page together</h2>'+p('An illustration starts the conversation. Write down what you notice. Choose what you share, then save your answers for later.')+(offline?link('room/sample','Explore the session room'):'<a class="action" download="THA-Workbook.pdf" href="/THA-Workbook.pdf">Preview the workbook</a>')+'</div></section><section class="wrap faq">'+(s.testimonial?'<blockquote>“'+e(s.testimonial)+'”</blockquote>':'')+'<h2>Before we meet</h2>'+[
 ['Which programme should I choose?',p('Start with the situation you most want to change.')+link('finder','Find my programme','line')],
 ['Do I need a Clarity Call?',p('It is optional. Direct enrolment starts with a short intake. A Clarity Call costs US$125 and is credited if you enrol within 14 days of completing it.')],
 ['Can I join from another country?',p('Times are shown in your selected time zone. Use a recent browser and check your camera, microphone and internet connection before joining.')],
 ['Who sees my workbook?',p('Your answers remain in your browser unless you share a page. Save the PDF to keep your work. The founder sees the intake and any feedback you submit.')],
 ['How do I change an appointment?',p('Open My Journey, choose your booking and select Change or cancel. Contact the founder about any fee or refund questions.')]
 ].map(x=>fold(...x)).join('')+fold('ગુજરાતી · મુલાકાત માટે માર્ગદર્શન','<p lang="gu">તમારા માટે યોગ્ય કાર્યક્રમ પસંદ કરો. ટૂંકું ફોર્મ ભરો અથવા પહેલાં વાત કરવા માટે સમય નક્કી કરો. મુલાકાતના સમયે My Journey ખોલો અને Video + workbook પસંદ કરો. જવાબો સાચવવા માટે Save my PDF દબાવો.</p>')+fold('हिंदी · परामर्श के लिए मार्गदर्शन','<p lang="hi">अपना कार्यक्रम चुनें। छोटा फ़ॉर्म भरें या पहले बातचीत के लिए समय चुनें। तय समय पर My Journey खोलें और Video + workbook चुनें। अपने उत्तर सहेजने के लिए Save my PDF दबाएँ।</p>')+link('programmes','Choose a programme for a Clarity Call')+'</section>')
 }
 if(route==='finder'){
 main.innerHTML='<section class="wrap panel faq"><h1>What would you like to change?</h1>'+p('Choose the situation that feels closest. No personal details are needed.')+s.courses.map((c,i)=>fold(['A difficult moment with my child','A demanding working week','A study task I keep avoiding'][i],h(c.name)+p(e(c.focus))+link('journey/'+c.id,'Explore this programme'))).join('')+'</section>'
 }
 if(route==='founder'||!route||route==='home'){
 const x=main.querySelector('#founder p')||(route==='founder'&&main.querySelector('.columns p'))
 if(x&&s.credentials)x.insertAdjacentHTML('afterend',p(e(s.credentials)))
 if(x&&s.portrait)x.insertAdjacentHTML('beforebegin','<img class="portrait" alt="Prof. Dr. Bhumi Sarvaiya" src="'+e(s.portrait)+'">')
 }
 }
 return {overview,client,progress,office,schedule,extraTab,profile,publicSite,refresh,fold}
}
export function saveBlob(data,type,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function loadVendor(name,src){
 if(!globalThis[name])await new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=reject;document.head.append(el)})
 return globalThis[name]
}
async function excel(rows){
 const Zip=await loadVendor('JSZip','/jszip.min.js'),z=new Zip()
 const ns='http://schemas.openxmlformats.org/'
 const esc=x=>String(x).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 z.file('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
 const rel=(type,path)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/'+type+'" Target="'+path+'"/></Relationships>'
 z.file('_rels/.rels',rel('officeDocument','xl/workbook.xml'));z.file('xl/_rels/workbook.xml.rels',rel('worksheet','worksheets/sheet1.xml'))
 z.file('xl/workbook.xml','<workbook xmlns="'+ns+'spreadsheetml/2006/main" xmlns:r="'+ns+'officeDocument/2006/relationships"><sheets><sheet name="Practice" sheetId="1" r:id="rId1"/></sheets></workbook>')
 z.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+ns+'spreadsheetml/2006/main"><cols><col min="1" max="8" width="26" customWidth="1"/></cols><sheetData>'+rows.map(row=>'<row>'+row.map(x=>typeof x==='number'?'<c><v>'+x+'</v></c>':'<c t="inlineStr"><is><t>'+esc(x)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>')
 saveBlob(await z.generateAsync({type:'uint8array'}),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','THA-Report.xlsx')
}
export async function prepareData(d,action){
 if(action==='note')d.follow=d.follow?+new Date(d.follow):0
 if(action==='hours'){
 d.days=Array.from({length:7},(_,i)=>d['day'+i]?i:'').join('')
 d.zone=Intl.DateTimeFormat().resolvedOptions().timeZone
 const slots=[]
 for(let i=0;i<+d.weeks*7;i++){
 const t=new Date(d.first+'T'+d.start),end=new Date(d.first+'T'+d.end)
 t.setDate(t.getDate()+i);end.setDate(end.getDate()+i)
 if(d.days.includes(String(t.getDay())))for(let j=0;j<24&&+t+d.minutes*60000<=+end;j++){
 if(+t>Date.now()+3600000)slots.push(+t)
 t.setMinutes(t.getMinutes()+Number(d.buffer)+Number(d.minutes))
 }}
 if(!slots.length)throw Error('Choose working days and a future time range.')
 d.slots=JSON.stringify(slots)
 }
 if(action==='material'){
 if(d.file.size>8000000)throw Error('Choose a PDF under 8 MB.')
 const lib=await loadVendor('PDFLib','/pdf-lib.min.js')
 let pdf=await lib.PDFDocument.load(await d.file.arrayBuffer())
 if(d.order){
 if(pdf.getForm().getFields().length)throw Error('Keep the original page order for existing interactive forms.')
 const out=await lib.PDFDocument.create()
 const nums=d.order.split(',').map(n=>Number(n)-1)
 if(new Set(nums).size!==pdf.getPageCount()||nums.length!==pdf.getPageCount()||nums.some(i=>!Number.isInteger(i)||i<0||i>=nums.length))throw Error('List each page once.')
 for(const page of await out.copyPages(pdf,nums))out.addPage(page)
 pdf=out
 }
 for(const line of d.fields.split('\n').filter(x=>x.trim())){
 const [pg,type,l,t,w,h,key,opts]=line.split(',').map(x=>x.trim())
 const page=pdf.getPage(+pg-1),box={x:+l,y:page.getHeight()-Number(t)-Number(h),width:+w,height:+h}
 if(!key||![+l,+t,+w,+h].every(Number.isFinite)||box.y<0||+l<0||+t<0||+l+(+w)>page.getWidth()||+w<=0||+h<=0||!['check','text','list'].includes(type))throw Error('Check field name, type and page bounds.')
 const f=pdf.getForm(),a=type==='text'?f.createTextField(key):type==='check'?f.createCheckBox(key):f.createDropdown(key)
 if(type==='list')a.addOptions(opts.split('|'))
 if(type==='text')a.enableMultiline()
 a.addToPage(page,box)
 }
 d.pdf=await pdf.saveAsBase64();delete d.file
 }
 return d
}

