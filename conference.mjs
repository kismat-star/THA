// Direct WebRTC with a same-origin compatibility transport.
const to64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const utf=new TextEncoder()
export async function connectPractice({stream,attach,remote,status,stop,ended,standby,audio,founder,api,config,token}){
 const side=founder?1:0,secret=config.secret
 const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('')
 const keyBytes=Uint8Array.from(secret.match(/../g),s=>parseInt(s,16))
 const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['encrypt','decrypt'])
 const room=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',keyBytes)))
 const participant=token
 let pc,channel,received=0,seq=0,peer='',last=0,first=0,ice='',direct=false,relay=false,closed=false,timer,frame,audioIn,sink,processor,cursor=0,retry=0
 const events=[],samples=[]
 const label=founder?'Client':'Founder'
 
 const canvas=document.createElement('canvas'),camera=document.createElement('canvas')
 canvas.width=camera.width=400;canvas.height=camera.height=300
 const paint=canvas.getContext('2d'),capture=camera.getContext('2d')
 const me=document.querySelector('#self')
 const transit={readyState:'open',send:s=>{if(events.length>=180)events.splice(0,80);events.push(s)}}
 const options=(iv,who,number,s)=>({name:'AES-GCM',iv,additionalData:utf.encode([room,who,number,s].join('.'))})
 function cancel(){
 if(closed)return
 closed=true;clearTimeout(timer)
 if(processor)processor.onaudioprocess=null
 audioIn?.disconnect();processor?.disconnect();sink?.disconnect()
 pc?.close();frame?.getTracks().forEach(t=>t.stop())
 }
 async function post(data,leave=false){
 const result=await api({counter:seq,after:received,data,leave},'media')
 return result.packets
 }
 function startRelay(){
 if(relay||closed)return
 relay=true;direct=false
 if(pc){pc.onconnectionstatechange=null;pc.ontrack=null;pc.close()}
 channel=null
 frame=canvas.captureStream(12)
 remote.muted=true;remote.srcObject=frame;remote.play().catch(()=>{})
 standby.hidden=true
 paint.fillStyle='#112943';paint.fillRect(0,0,400,300)
 attach(transit);transit.onopen()
 status.textContent='Connected · compatibility mode'
 if(stream.getAudioTracks().length){
 audioIn=audio.createMediaStreamSource(stream)
 processor=audio.createScriptProcessor(2048,1,1)
 sink=audio.createGain();sink.gain.value=0
 processor.onaudioprocess=e=>{
 const a=e.inputBuffer.getChannelData(0),ratio=audio.sampleRate/16000,pcm=new Int16Array(Math.floor(a.length/ratio))
 for(let j=0;j<pcm.length;j++)pcm[j]=Math.max(-1,Math.min(1,a[Math.floor(j*ratio)]))*32767
 samples.push(new Uint8Array(pcm.buffer))
 if(samples.length>22)samples.shift()
 }
 audioIn.connect(processor);processor.connect(sink);sink.connect(audio.destination)
 }
 }
 function fallbackPacket(){
 const video=stream.getVideoTracks()[0]
 if(video?.enabled&&me.readyState>=2)capture.drawImage(me,0,0,400,300)
 else{capture.fillStyle='#122940';capture.fillRect(0,0,400,300);capture.fillStyle='#fff';capture.font='20px Georgia';capture.fillText('Camera paused',125,154)}
 const list=samples.splice(0)
 const pcm=new Uint8Array(list.reduce((sum,x)=>sum+x.length,0))
 let j=0;for(const item of list){pcm.set(item,j);j+=item.length}
 let photo=camera.toDataURL('image/jpeg',.47)
 if(photo.length>43000)photo=camera.toDataURL('image/jpeg',.21)
 const batch=[]
 let bytes=0
 while(events.length&&bytes+events[0].length<17000){bytes+=events[0].length;batch.push(events.shift())}
 return {photo,voice:to64(pcm),events:batch}
 }
 async function play(v){
 if(v.voice){
 const a=new Int16Array(from64(v.voice).buffer)
 if(a.length){
 const buf=audio.createBuffer(1,a.length,16000),dest=buf.getChannelData(0)
 for(let j=0;j<a.length;j++)dest[j]=a[j]/32768
 const source=audio.createBufferSource();source.buffer=buf;source.connect(audio.destination)
 if(cursor<audio.currentTime||cursor>audio.currentTime+1.6)cursor=audio.currentTime+.18
 source.start(cursor);cursor+=buf.duration
 }}
 if(v.photo?.startsWith('data:image/jpeg;base64,')){
 const im=new Image();im.onload=()=>{if(!closed)paint.drawImage(im,0,0,400,300)};im.src=v.photo
 }
 for(const data of v.events||[])transit.onmessage({data})
 }
 async function signal(){
 if(!pc)return
 await pc.setLocalDescription()
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
 pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()}
 setTimeout(resolve,2200)
 })
 ice=pc.localDescription?.sdp||''
 }
 async function receive(p){
 if(closed||p.counter<=received)return
 if(peer&&peer!==p.participant)return stop('Participant changed. Rejoin to continue.')
 const bytes=from64(p.data)
 const v=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(options(bytes.slice(0,12),p.participant,p.counter,1-side),key,bytes.slice(12))))
 if(closed)return
 received=p.counter;last=Date.now()
 if(!peer){peer=p.participant;first=last;if(!relay)status.textContent='Connecting to '+label.toLowerCase()+'…'}
 if(v.relay){startRelay();if(v.relay)await play(v);return}
 if(relay)return
 if(v.ice&&pc&&!pc.remoteDescription){
 try{await pc.setRemoteDescription({type:founder?'offer':'answer',sdp:v.ice});if(founder)await signal()}catch{startRelay()}
 }
 }
 async function cycle(){
 if(closed||ended())return
 try{
 if(last&&Date.now()-last>15000)return stop('The other person disconnected. Your workbook is still open.')
 if(first&&!direct&&!relay&&Date.now()-first>8500)startRelay()
 const msg=relay?{relay:true,...fallbackPacket()}:{ice:direct?'':ice,direct}
 const iv=crypto.getRandomValues(new Uint8Array(12));seq++
 const data=new Uint8Array(await crypto.subtle.encrypt(options(iv,participant,seq,side),key,utf.encode(JSON.stringify(msg))))
 const buf=new Uint8Array(12+data.length);buf.set(iv);buf.set(data,12)
 if(closed)return
 const packets=await post(to64(buf))
 for(const p of packets)await receive(p)
 retry=0
 }catch(e){if(closed)return;if(++retry>=3||e.message.includes('Seat'))return stop(e.message);status.textContent='Reconnecting…'}
 if(!closed)timer=setTimeout(cycle,retry?1200:relay?155:direct?2200:710)
 }
 status.textContent='Waiting for '+label.toLowerCase()+'…'
 {
 try{
 pc=new RTCPeerConnection({iceServers:config.iceServers||[]})
 stream.getTracks().forEach(track=>pc.addTrack(track,stream))
 pc.ontrack=({streams})=>{if(closed||relay)return;remote.srcObject=streams[0];remote.muted=false;standby.hidden=true;remote.play().catch(()=>{if(!relay&&!closed)status.textContent='Tap the video to play sound'})}
 function wire(c){
 channel=c
 c.onopen=()=>{if(closed||relay)return;direct=true;status.textContent='Connected · '+label;attach(c);c.onopen()}
 c.addEventListener('close',()=>{if(!closed&&!relay)startRelay()})
 }
 pc.onconnectionstatechange=()=>{if(closed)return;if(pc.connectionState==='failed')startRelay();if(pc.connectionState==='disconnected')setTimeout(()=>{if(!closed&&pc.connectionState==='disconnected')startRelay()},4500)}
 if(founder)pc.ondatachannel=e=>wire(e.channel)
 else{wire(pc.createDataChannel('workbook'));signal().catch(()=>{if(!closed)ice=''})}
 }catch{pc?.close();pc=null}
 }
 cycle()
 return cancel
}
