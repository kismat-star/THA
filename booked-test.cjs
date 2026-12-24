globalThis.AsyncLocalStorage=require('node:async_hooks').AsyncLocalStorage
const fs=require('node:fs'),crypto=require('node:crypto'),os=require('node:os'),path=require('node:path'),{DatabaseSync}=require('node:sqlite'),{chromium}=require('playwright'),assert=require('node:assert/strict')
const origin='https://practice.test',dir=fs.mkdtempSync(path.join(os.tmpdir(),'tha-booked-')),key=crypto.randomBytes(32)
Object.assign(process.env,{THA_DIR:dir,THA_ORIGIN:origin,THA_DATA_KEY:key.toString('hex'),THA_SEND:'disabled',THA_DATABASE_URL:'',THA_TURN_ID:'',THA_ICE_SERVERS:'[]'})
const {NextRequest}=require('next/server')
const {POST}=require('./.next-release/server/app/api/route.js').routeModule.userland
;(async()=>{
const {initial,update}=await import('./lib/flow.mjs')
const db=initial(true),now=Date.now()
const tokens=[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()]
db.sessions=tokens.map((token,i)=>({ids:[],admin:i===0,key:crypto.createHash('sha256').update(token).digest('hex'),expires:now+3600000}))
const id=update(db,db.sessions[1],'enquire',{name:'Test participant',email:'test@example.org',course:'work',country:'India',consent:true})
const r=db.records[0];r.state='booked';r.session=now;r.zone='UTC';r.amount=750;r.paid=now;r.note='Founder private note'
const sql=new DatabaseSync(path.join(dir,'studio.db')),iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv)
const enc=Buffer.concat([cipher.update(JSON.stringify(db)),cipher.final()])
sql.exec('CREATE TABLE state(id INTEGER PRIMARY KEY,value BLOB)')
sql.prepare('INSERT INTO state VALUES(1,?)').run(Buffer.concat([iv,cipher.getAuthTag(),enc]));sql.close()
const api=(i,body)=>POST(new NextRequest(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:'tha='+tokens[i]},body}))
assert.equal((await api(2,JSON.stringify({action:'conference',data:{id,token:crypto.randomUUID()}}))).status,400)
const instant=process.argv.includes('--instant'),useInvitation=instant||process.argv.includes('--invite')
let invitation, invitedId
if(useInvitation)tokens[1]=crypto.randomUUID()
const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try{
const errors=[]
async function participant(i){
 const page=await browser.newPage({viewport:{width:1320,height:950}})
 page.setDefaultTimeout(35000)
 page.on('pageerror',e=>{console.log(e.message.slice(0,140));errors.push(e.message)})
 await page.addInitScript(()=>{
 window.receivedAudio=0
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer?.getChannelData(0).some(x=>x!==0))window.receivedAudio++;return start.apply(this,args)}
 })
 await page.route('**/*',async route=>{
 const req=route.request(),url=new URL(req.url()),p=url.pathname
 if(url.origin!==origin)return route.abort()
 if(p==='/api'){
 const response=await api(i,req.postData())
 const body=await response.text()
 if(response.headers.has('set-cookie'))tokens[i]=response.headers.get('set-cookie').split(';')[0].split('=')[1]
 if(useInvitation&&i===1&&req.postDataJSON().action==='claimRoom'){
 invitedId=JSON.parse(body).records[0].id;assert(invitedId);assert(!body.includes('test@example.org')&&!body.includes('"paid"'))
 assert.equal((await api(2,req.postData())).status,400)
 assert.equal((await api(1,JSON.stringify({action:'cancel',data:{id,consent:true}}))).status,400)
 console.log('Invitation consumed once. No profile, fees or cancellation access.')
 }
 if(i===1)assert(!body.includes('Founder private note'))
 return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body})
 }
 const f=p==='/'?'.next-release/server/app/index.html':p.startsWith('/_next/')?'.next-release/'+p.slice(7):'public'+p
 if(!fs.existsSync(f))return route.abort()
 return route.fulfill({path:f,...(p.endsWith('.mjs')?{contentType:'text/javascript'}:{})})
 })
 if(i&&useInvitation)await page.goto(invitation)
 else if(instant){
 await page.goto(origin+'/#admin')
 await page.waitForSelector('[data-action=instant]'); await page.screenshot({path:'start-room.jpg'});await page.click('[data-action=instant]')
 await page.waitForSelector('#join')
 await page.waitForSelector('[name=foundation_notice]');await page.screenshot({path:'private-room.jpg'});await page.click('[data-invite]')
 invitation=await page.inputValue('.invitation input')
 console.log('Founder started instant session from dashboard')
 }
 else{
 await page.goto(origin+'/#'+(i?'proposal':'admin')+'/'+id)
 if(!i&&useInvitation){
 await page.click('[data-invite]')
 invitation=await page.inputValue('.invitation input')
 assert(invitation.startsWith(origin+'/#join/'))
 }
 await page.locator('a[href^="#room/"]').first().click()
 }
 await page.waitForSelector('[name=foundation_notice]')
 if(instant&&i)await page.screenshot({path:'client-room.jpg'});await page.click('#join')
 return page
}
const f=await participant(0),c=await participant(1)
for(const p of [f,c]){
 try{await p.waitForFunction(()=>document.querySelector('#remote').videoWidth>0&&document.querySelector('#connection').textContent.startsWith('Connected'))}
 finally{console.log(await p.evaluate(()=>[document.querySelector('#connection').textContent,document.querySelector('#remote').videoWidth,window.receivedAudio]))}
 if((await p.innerText('#connection')).includes('compatibility'))await p.waitForFunction(()=>window.receivedAudio>1)
}
await f.click('#next')
await c.fill('[name=structure_notice]','Sample response')
assert.equal(await f.inputValue('[name=structure_notice]'),'')
await c.check('#share')
await f.waitForFunction(()=>document.querySelector('[name=structure_notice]')?.value==='Sample response')
await c.uncheck('#share')
await f.waitForFunction(()=>document.querySelector('[name=structure_notice]')?.value==='')
await c.check('[name=structure_flag]')
await c.selectOption('[name=structure_review]','Discussed')
await c.click('#mic');await c.click('#cam')
assert(await c.evaluate(()=>document.querySelector('#self').srcObject.getTracks().every(t=>!t.enabled)))
await c.click('#mic');await c.click('#cam')
const [d]=await Promise.all([c.waitForEvent('download'),c.click('#savepdf')])
await d.saveAs('practice-saved.pdf')
await f.click('#leave')
await c.waitForFunction(()=>!document.querySelector('#self').srcObject)
assert.equal(await c.inputValue('[name=structure_notice]'),'Sample response')
assert.equal(errors.length,0)
if(instant){
 await f.goto(origin+'/#admin/sessions')
 f.once('dialog',d=>d.accept())
 await f.click('[data-action=finishInstant]')
 await f.waitForSelector('[data-action=instant]')
 const closedId=JSON.parse(await (await api(1,JSON.stringify({action:'view',data:{}}))).text())
 assert(!closedId.records?.length&&!closedId.instant&&!closedId.admin)
 assert.equal((await api(1,JSON.stringify({action:'conference',data:{id:invitedId,token:crypto.randomUUID()}}))).status,400)
 console.log('Closed instant session and revoked client access.')
 }
 console.log('Two authenticated booking profiles, outsider denial, bidirectional media, workbook sync, consent, controls, download and hangup passed')
}finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1})
