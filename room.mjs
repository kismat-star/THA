import {connectPractice} from './conference.mjs'
export function openRoom(root,{offline,assets,record,founder,assigned=[],getPdf}){
 const id=record?.id||'sample', zoom=record?.sessionUrl||record?.callUrl
 const role=founder?'founder':'client',other=founder?'Client':'Founder'
 const back=record?.guest?'resume':record?.instant?'admin/sessions':id==='sample'?'home':(founder?'admin/'+id:'portal/sessions')
 const titles=['THA-Workbook','Responsive-Parenting-Client','Professional-Vitality-Client','Scholar-Mindset-Client']
 const names=['Sample session workbook','Responsive Parenting sample','Professional Vitality sample','Scholar Mindset sample']
 const phaseOne=record?.instant||record?.course?.id==='study'&&(!record.phase||record.phase===1)
 if(phaseOne){titles.push('Scholar-Mindset-Phase-1');names.push('Scholar Mindset - Phase 1: Site Survey')}
 const staticCount=titles.length
 for(const m of assigned){titles.push(m.key);names.push(m.name.replace(/[<>&]/g,'')+' · v'+m.rev)}
 const count=i=>docs[i]?.numPages||(i===0?9:i<=3?2:i===4&&phaseOne?11:1)
 const q=s=>root.querySelector(s)
 document.title='Video + workbook | THA'
 root.innerHTML=`<div class="live">
 <div class="livebar"><a href="#${back}">← Back</a><strong>The Human Architecture Framework</strong><span>${offline?'Local test · ':''}${founder?'Founder':'Client'}</span></div>
 <div class="pair">
 <aside class="callpane">
 <div class="film"><video autoplay playsinline id="remote"></video><div id="standby"><b>${other[0]}</b>${other} video</div><video autoplay muted playsinline id="self"></video></div>
 <div class="callinfo"><div id="connection" role="status">Ready to join</div>
 <div class="controls"><button id="join">Join video call</button><button id="mic" hidden>Mute</button><button id="cam" hidden>Camera off</button><button id="leave" hidden>Leave</button></div>
 <div class="devices"><button id="checkav">Check devices</button><label><input id="lite" type="checkbox"> Audio only</label><small id="timer"></small></div>
 <div class="instructions">${offline?'Two-tab preview on this device. Video only, no audio playback.':'You will join the other person in this booking. If a direct call fails, this site relays encrypted packets temporarily. No call recording is saved.'}
 ${offline?'<a target="_blank" rel="noopener" href="#room/'+id+(founder?'/client':'/founder')+'">Open '+other.toLowerCase()+' tab ↗</a>':''}
 ${zoom?'<a id="zoomlink" target="_blank" rel="noopener noreferrer">Open Zoom instead ↗</a>':''}</div></div>
 ${!offline&&founder?'<div class="roomInvite"><button type="button" data-invite="'+id+'">Create private client link</button><div class="invitation" role="status"></div><small>Single use. A new link replaces the unused one.</small></div>':''}
 <div class="privacy">${founder?'<b>Guide the session</b><p>Choose a workbook or page to guide the client. Shared answers appear here in read-only mode.</p>':'<label><input type="checkbox" id="follow" checked> Follow founder’s page</label><label><input type="checkbox" id="share" disabled> Share this page’s answers</label><small>Private by default. Sharing stops when you change pages or leave.</small>'}</div>
 </aside>
 <div class="deskpdf"><div class="docbar"><select aria-label="Workbook" id="book">${names.map((t,i)=>'<option value="'+i+'">'+t+'</option>').join('')}</select>
 <div class="steps"><button id="prev" aria-label="Previous page">‹</button><span id="count"></span><button id="next" aria-label="Next page">›</button></div>
 <button id="savepdf">${founder?'Save blank PDF':'Save my PDF'}</button></div>
 <div class="docinfo"><div id="docnote" role="status"></div><button id="magnify">Zoom in</button></div>
 <div class="markupbar"><select aria-label="Drawing tool" id="ink"><option value="type">Type answers</option><option value="pointer">Shared pointer</option><option value="pen">Shared pen</option><option value="highlight">Highlighter</option><option value="erase">Eraser</option></select><button id="wipe">Clear ink</button><small>Shared marks are temporary</small>${founder?'':'<label><input type="checkbox" id="autosave" checked> Auto-save in this tab</label>'}</div>
 <div class="scrollpdf"><div class="sheet"><canvas></canvas><div class="fields"></div><canvas id="markup" width="1000" height="1414"></canvas><i id="point" hidden></i></div></div></div>
 </div></div>`
 if(zoom)q('#zoomlink').href=zoom
 const get=s=>q('#'+s)
 const note=get('docnote'),status=get('connection'),share=get('share'),follow=get('follow'),book=get('book'),sheet=q('.sheet'),fields=q('.fields'),scroll=q('.scrollpdf')
 const docs=[],values=titles.map(()=>({})),changed=new Set()
 let pdf,idx=0,num=1,draw=0,closed=false,annotations=[],remotePage,shared={},dc,stopCall,active=false
 const availableAt=record?(record.state==='callBooked'?record.call:record.session)-900000:0
 function waiting(){
 if(offline||!availableAt)return
 const left=availableAt-Date.now()
 get('join').disabled=left>0
 get('join').textContent=left>0?'Opens in '+Math.ceil(left/60000)+' min':'Join video call'
 }
 waiting()
 const draftKey='tha:workbook:'+id+'-phase-'+(record?.phase||1)+'-'+assigned.map(x=>x.key).join('.')
 const layer=get('markup'),ctx=layer.getContext('2d')
 let tracking=false,previous,preview,startedAt=0,strokes={},pointerTimer,retries=0
 function renderMarks(){
 ctx.clearRect(0,0,layer.width,layer.height)
 for(const [x,y,u,v,mode] of strokes[idx+'-'+num]||[]){
 ctx.lineCap='round';ctx.lineWidth=mode==='highlight'?24:mode==='erase'?34:4
 ctx.globalCompositeOperation=mode==='erase'?'destination-out':'source-over'
 ctx.strokeStyle=mode==='highlight'?'rgba(246,189,49,.38)':'#ad432b'
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u===x&&v===y?u+0.5:u,v);ctx.stroke()
 }
 ctx.globalCompositeOperation='source-over'
 }
 function mark(a){
 if(!Array.isArray(a)||a.length!==5||!a.slice(0,4).every(x=>Number.isFinite(x)&&x>=0&&x<=1500))return
 if(a[4]==='pointer'){
 const dot=get('point')
 dot.style.left=(a[2]/10)+'%';dot.style.top=(a[3]/14.14)+'%';dot.hidden=false
 clearTimeout(pointerTimer);pointerTimer=setTimeout(()=>dot.hidden=true,800);return
 }
 if(!['pen','highlight','erase','clear'].includes(a[4]))return
 const key=idx+'-'+num
 if(a[4]==='clear')strokes[key]=[]
 else{const list=strokes[key]??=[];if(list.length<4000)list.push(a)}
 renderMarks()
 }
 function applyMark(a){
 mark(a);send({idx,num,mark:a})
 }
 const xy=event=>{const b=layer.getBoundingClientRect();return [Math.round((event.clientX-b.left)*1000/b.width),Math.round((event.clientY-b.top)*1414/b.height)]}
 get('ink').onchange=()=>{layer.classList.toggle('writing',get('ink').value!=='type')}
 layer.onpointerdown=ev=>{tracking=true;layer.setPointerCapture(ev.pointerId);previous=xy(ev);applyMark([...previous,...previous,get('ink').value])}
 layer.onpointermove=ev=>{if(!tracking)return;const end=xy(ev);applyMark([...previous,...end,get('ink').value]);previous=end}
 layer.onpointerup=layer.onpointercancel=()=>tracking=false
 get('wipe').onclick=()=>applyMark([0,0,0,0,'clear'])
 function stash(){
 if(founder||!get('autosave').checked)return
 try{sessionStorage.setItem(draftKey,JSON.stringify(values))}catch{note.textContent='Draft unavailable. Download a copy.'}
 }
 if(!founder){
 const saved=sessionStorage.getItem(draftKey)
 if(saved)try{JSON.parse(saved).forEach((val,i)=>{if(i<titles.length){values[i]=val;if(Object.keys(val).length)changed.add(i)}});get('autosave').checked=true}catch{}
 get('autosave').onchange=()=>{if(get('autosave').checked)stash();else sessionStorage.removeItem(draftKey)}
 }
 const clock=setInterval(()=>{
 waiting();if(!startedAt)return
 const elapsed=Math.floor((Date.now()-startedAt)/1000)
 get('timer').textContent=Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0')+' elapsed'
 },1000)
 function endCheck(){preview?.getTracks().forEach(t=>t.stop());preview=null;get('checkav').textContent='Check devices';if(!active)get('self').srcObject=null}
 get('checkav').onclick=async()=>{
 if(preview){endCheck();status.textContent='Ready to join';return}
 try{
 const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:!get('lite').checked})
 if(closed||active){stream.getTracks().forEach(t=>t.stop());return}
 preview=stream;get('self').srcObject=stream;get('checkav').textContent='Stop test'
 status.textContent=stream.getVideoTracks().length?'Camera and microphone available':'Microphone available'
 }catch{status.textContent='Allow device access, then retry.'}
 }
 function send(data){if(dc?.readyState==='open')dc.send(JSON.stringify({...data,doc:titles[idx]}))}
 function tell(){
 if(founder)send({idx,num})
 else send({idx,num,answers:share.checked?Object.fromEntries(annotations.filter(a=>a.fieldName).map(a=>[a.id,values[idx][a.id]])):null})
 }
 function clearShare(){if(share){share.checked=false;tell()}else shared={}}
 function showValues(){
 for(const el of fields.querySelectorAll('input,select,textarea')){
 const x=(founder?shared:values[idx])[el.dataset.ref]
 if(el.type==='radio'||el.type==='checkbox')el.checked=x===true
 else el.value=typeof x==='string'?x:el.dataset.initial||''
 }}
 function addField(a,vp){
 const [l,b,r,t]=vp.convertToViewportRectangle(a.rect)
 const el=document.createElement(a.fieldType==='Ch'?'select':a.fieldType==='Tx'&&a.multiLine?'textarea':'input')
 const type=a.radioButton?'radio':a.checkBox?'checkbox':'text'
 if(el.tagName==='INPUT')el.type=type
 if(a.options)for(const opt of a.options)el.add(new Option(opt.displayValue,opt.exportValue))
 el.dataset.ref=a.id;el.dataset.initial=Array.isArray(a.fieldValue)?a.fieldValue[0]||'':typeof a.fieldValue==='string'?a.fieldValue:''
 el.name=a.fieldName;el.disabled=founder
 el.setAttribute('aria-label',a.alternativeText||a.fieldName)
 if(a.maxLen)el.maxLength=a.maxLen
 Object.assign(el.style,{left:100*l/vp.width+'%',top:100*t/vp.height+'%',width:100*(r-l)/vp.width+'%',height:100*(b-t)/vp.height+'%'})
 el.oninput=()=>{
 const store=(key,value)=>{values[idx][key]=value;docs[idx].annotationStorage.setValue(key,{value})}
 if(type==='radio'){for(const o of annotations)if(o.fieldName===a.fieldName)store(o.id,a.id===o.id)}
 else store(a.id,type==='checkbox'?el.checked:el.value)
 changed.add(idx);stash();note.textContent='Unsaved changes · Save this PDF before leaving.'
 if(share.checked)tell()
 }
 fields.append(el)
 }
 async function page(i,n,local=true){
 if(!Number.isInteger(i)||!titles[i]||!Number.isInteger(n)||n<1||n>(i>=staticCount&&!docs[i]?10000:count(i)))return
 const job=++draw
 clearShare()
 if(local&&follow&&dc?.readyState==='open')follow.checked=false
 idx=i;num=n;book.value=String(i);annotations=[]
 fields.replaceChildren();sheet.hidden=true;note.textContent='Opening PDF…'
 get('savepdf').disabled=true
 get('prev').disabled=n===1;get('next').disabled=n===count(i)
 get('count').textContent=n+' / '+count(i)
 if(founder)tell()
 try{
 if(!pdf){
 const mod=await import(/* webpackIgnore: true */ assets['pdf.min.mjs']||'/pdf.min.mjs')
 if(offline)globalThis.pdfjsWorker=await import(/* webpackIgnore: true */ assets['pdf.worker.min.mjs'])
 mod.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs'
 pdf=mod
 }
 if(job!==draw)return
 if(!docs[i]){
 const src=assets[titles[i]]
 const doc=await pdf.getDocument({...(i>=staticCount?{data:await getPdf(titles[i])}:src?{data:Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0))}:{url:'/'+titles[i]+'.pdf'}),useSystemFonts:true,isEvalSupported:false}).promise
 if(job!==draw){doc.destroy();return}
 docs[i]=doc;for(const [key,value] of Object.entries(values[i]))doc.annotationStorage.setValue(key,{value})
 }
 get('next').disabled=n>=count(i);get('count').textContent=n+' / '+count(i)
 const p=await docs[i].getPage(n),vp=p.getViewport({scale:2.1})
 const canvas=document.createElement('canvas')
 canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height)
 await p.render({canvasContext:canvas.getContext('2d'),viewport:vp,annotationMode:pdf.AnnotationMode.ENABLE_FORMS}).promise
 const list=await p.getAnnotations()
 if(job!==draw)return
 annotations=list.filter(a=>a.fieldName)
 sheet.querySelector('canvas').replaceWith(canvas)
 for(const a of annotations)addField(a,vp)
 if(!i)for(let j=0;j<9;j++){
 const link=document.createElement('button')
 link.className='jump';link.style.left=(6.5+j*9.74)+'%';link.setAttribute('aria-label','Page '+(j+1));link.onclick=()=>page(0,j+1)
 fields.append(link)
 }
 renderMarks();showValues();sheet.hidden=false;scroll.scrollTop=0;scroll.scrollLeft=0
 get('savepdf').disabled=false
 note.textContent=founder?(Object.keys(shared).length?'Client is sharing this page':'Read-only · Waiting for client to share answers'):changed.has(i)?'Unsaved changes · Save this PDF before leaving.':'Fill in the PDF below. Save a copy to keep your answers.'
 }catch(e){if(job===draw){note.textContent='PDF unavailable. Choose another workbook or try again.';console.error(e)}}
 }
 get('magnify').onclick=()=>{get('magnify').textContent=sheet.classList.toggle('larger')?'Fit width':'Zoom in'}
 get('prev').onclick=()=>page(idx,num-1)
 get('next').onclick=()=>page(idx,num+1)
 book.onchange=()=>page(+book.value,1)
 if(follow)follow.onchange=()=>{if(follow.checked&&remotePage)page(remotePage.idx,remotePage.num,false)}
 if(share)share.onchange=tell
 get('savepdf').onclick=async()=>{
 const i=idx
 try{
 const bytes=founder?await docs[i].getData():await docs[i].saveDocument()
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));a.download=titles[i]+(founder?'-blank':'-session')+'.pdf';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 if(!founder&&!offline&&!record?.guest)fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'recordPdf',data:{id,key:titles[i]}})}).catch(()=>{})
 changed.delete(i);note.textContent='Download requested · Check your saved copy.'
 }catch(e){note.textContent='Save failed. Keep this page open and try again.';console.error(e)}
 }
 function attach(channel){
 dc=channel
 channel.onopen=()=>{startedAt||=Date.now();if(share)share.disabled=false;tell()}
 channel.onmessage=e=>{
 if(channel!==dc||typeof e.data!=='string'||e.data.length>15000)return
 let m;try{m=JSON.parse(e.data)}catch{return}
 if(!m)return
 if(m.doc!==titles[m.idx])return
 if(m.mark){if(m.idx===idx&&m.num===num)mark(m.mark);return}
 if(founder){
 shared=m.idx===idx&&m.num===num&&m.answers&&typeof m.answers==='object'?m.answers:{}
 showValues();note.textContent=Object.keys(shared).length?'Client is sharing this page':'Read-only · Answers private'
 }else{
 remotePage=m
 if(follow.checked&&(idx!==m.idx||num!==m.num))page(m.idx,m.num,false)
 }}
 channel.onclose=()=>{if(dc===channel){clearShare();showValues();if(share)share.disabled=true}}
 }

 function controls(on){
 get('join').hidden=on;get('checkav').hidden=on;get('lite').disabled=on
 for(const k of ['mic','cam','leave'])get(k).hidden=!on
 }
 async function join(){
 if(active)return
 endCheck();active=true;controls(true)
 const token=crypto.randomUUID()
 const audio=offline?null:new AudioContext()
 audio?.resume().catch(()=>{})
 let cancel
 get('remote').onclick=()=>{audio?.resume();get('remote').play().catch(()=>{})}
 let stream,pc,timer,bc,mirror,frameTimer,ended=false,peer,answering=false,offer,answer,last=Date.now(),connected=false
 status.textContent='Allow camera and microphone…'
 async function api(extra,action='conference'){
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,data:{id,token,...extra}}),keepalive:!!extra.leave,signal:AbortSignal.timeout(10000)})
 const v=await res.json()
 if(!res.ok)throw Error(v.error||'Session unavailable.')
 return v
 }
 function stop(message='Call ended · PDF still open'){
 if(ended)return
 ended=true;active=false;clearTimeout(timer);clearInterval(frameTimer);mirror?.getTracks().forEach(t=>t.stop())
 if(offline){bc?.postMessage({role,token,leave:true});bc?.close()}
 else{cancel?.();audio?.close().catch(()=>{});api({leave:true},'media').catch(()=>{})}
 stream?.getTracks().forEach(t=>t.stop());pc?.close();dc=null;remotePage=null
 clearShare();showValues()
 if(share)share.disabled=true
 get('self').srcObject=null;get('remote').srcObject=null;get('standby').hidden=false
 controls(false);startedAt=0;get('timer').textContent='';status.textContent=message
 if(founder)note.textContent='Read-only · Answers private'
 }
 stopCall=stop
 get('leave').onclick=()=>stop()
 try{
 stream=await navigator.mediaDevices.getUserMedia({video:get('lite').checked?false:{width:{ideal:640},height:{ideal:480}},audio:{echoCancellation:true}})
 if(ended){stream.getTracks().forEach(t=>t.stop());return}
 get('self').srcObject=stream
 for(const [key,track,on,off] of [['mic',stream.getAudioTracks()[0],'Mute','Unmute'],['cam',stream.getVideoTracks()[0],'Camera off','Camera on']]){
 const el=get(key);if(!track){el.hidden=true;continue}el.textContent=on
 el.onclick=()=>{track.enabled=!track.enabled;el.textContent=track.enabled?on:off}
 }
 if(offline){
 // Local preview works without network sockets. Never broadcast live-room data.
 const surface=document.createElement('canvas'),camera=document.createElement('canvas')
 surface.width=camera.width=480;surface.height=camera.height=360
 mirror=surface.captureStream(10)
 const paint=surface.getContext('2d'),capture=camera.getContext('2d')
 bc=new BroadcastChannel('tha-preview-'+id)
 const post=payload=>{if(!ended)bc.postMessage({role,token,...payload})}
 const transport={readyState:'open',send:data=>post({data})}
 bc.onmessage=async({data:v})=>{
 if(ended||v.role===role||peer&&peer!==v.token)return
 if(v.leave){if(peer)stop('Other tab left.');return}
 last=Date.now()
 if(!peer){
 peer=v.token;startedAt=Date.now();status.textContent='Connected · '+other+' preview'
 get('remote').muted=true;get('remote').srcObject=mirror
 attach(transport);transport.onopen();post({ready:true})
 }
 if(v.ready)tell()
 if(v.data)transport.onmessage({data:v.data})
 if(v.frame){
 const bitmap=await createImageBitmap(v.frame)
 if(!ended){paint.drawImage(bitmap,0,0);get('standby').hidden=true}
 bitmap.close()
 }
 }
 status.textContent='Waiting for '+other.toLowerCase()+' tab…'
 function beat(){
 if(peer&&Date.now()-last>25000)return stop('Other tab closed.')
 post({hello:true});timer=setTimeout(beat,1300)
 }
 beat()
 frameTimer=setInterval(()=>{
 if(!peer||ended||get('self').readyState<2)return
 capture.fillStyle='#071b2d';capture.fillRect(0,0,480,360)
 if(stream.getVideoTracks()[0].enabled)capture.drawImage(get('self'),0,0,480,360)
 camera.toBlob(frame=>post({frame}),'image/jpeg',.65)
 },110)
 return
 }
 const config=await api({start:true})
 if(ended){api({leave:true},'media').catch(()=>{});return}
 if(config.side!==role)throw Error('Please reopen your booking.')
 cancel=await connectPractice({stream,attach,remote:get('remote'),status,stop,ended:()=>ended,standby:get('standby'),audio,founder,api,config,token})
 if(ended)cancel()
 }catch(e){stop(e.name==='NotAllowedError'?'Camera or microphone blocked. Allow both and retry.':e.name==='NotFoundError'?'Camera or microphone unavailable.':e.message)}
 }
 get('join').onclick=join
 page(phaseOne?4:0,1,false)
 const quit=()=>{endCheck();stopCall?.()}
 const warn=e=>{if(changed.size){e.preventDefault();e.returnValue=''}}
 const guard=e=>{if(e.target.closest('a[href^="#"]:not([target])')&&changed.size&&!confirm('Leave without saving changes to '+[...changed].map(i=>names[i]).join(', ')+'?'))e.preventDefault()}
 window.addEventListener('pagehide',quit);window.addEventListener('beforeunload',warn);root.addEventListener('click',guard)
 return ()=>{if(closed)return;closed=true;draw++;clearInterval(clock);clearTimeout(pointerTimer);quit();for(const d of docs)d?.destroy();window.removeEventListener('pagehide',quit);window.removeEventListener('beforeunload',warn);root.removeEventListener('click',guard)}
}
