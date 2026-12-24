const crypto=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
globalThis.AsyncLocalStorage=require('node:async_hooks').AsyncLocalStorage
const origin='https://tha.test',stageKey=crypto.randomBytes(32).toString('hex')
Object.assign(process.env,{THA_STAGING:'enabled',THA_STAGE_KEY:stageKey,THA_ADMIN_EMAIL:'admin@tha.com',THA_ADMIN_HASH:'salt.'+crypto.scryptSync('123','salt',64).toString('hex'),THA_ORIGIN:origin,THA_DATA_KEY:crypto.randomBytes(32).toString('hex'),THA_DIR:fs.mkdtempSync(path.join(os.tmpdir(),'tha-stage-login-')),THA_SEND:'disabled',THA_DATABASE_URL:'',THA_MFA:'disabled'})
const {NextRequest}=require('next/server'),{POST}=require('./.next-release/server/app/api/route.js').routeModule.userland
function visitor(){
 let cookie=''
 return async(action,data={},status=200)=>{
 const r=await POST(new NextRequest(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action,data})}))
 const j=await r.json();assert.equal(r.status,status,JSON.stringify(j).slice(0,200))
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return j
 }
}
;(async()=>{
 const admin=visitor(),alice=visitor(),bob=visitor(),outsider=visitor()
 await admin('login',{email:'admin@tha.com',password:'123'},400)
 await admin('login',{email:'other@example.org',password:'123',stageKey},400)
 assert((await admin('login',{email:'admin@tha.com',password:'123',stageKey})).admin)
 await alice('clientCode',{email:'admin@tha.com',stageKey},400)
 const details={course:'work',name:'Test Alice',email:'bob@example.org',country:'India',consent:true}
 await outsider('enquire',details,400)
 await alice('clientCode',{email:'alice@example.org'},400)
 await alice('clientCode',{email:'alice@example.org',stageKey})
 await alice('clientLogin',{email:'alice@example.org',otp:'999',stageKey},400)
 const a=await alice('clientLogin',{email:'alice@example.org',otp:'123',stageKey})
 assert.equal(a.clientEmail,'alice@example.org');assert(!a.admin)
 const r=await alice('enquire',details);assert.equal(r.records[0].email,'alice@example.org')
 await bob('clientCode',{email:'bob@example.org',stageKey})
 const b=await bob('clientLogin',{email:'bob@example.org',otp:'123',stageKey});assert.equal(b.records.length,0)
 await bob('intake',{id:r.id},400)
 await alice('logout');assert.equal((await alice('view')).records.length,0)
 await alice('clientCode',{email:'alice@example.org',stageKey})
 assert.equal((await alice('clientLogin',{email:'alice@example.org',otp:'123',stageKey})).records.length,1)
 assert.equal((await admin('view')).records.length,1)
 const instant=await admin('instant');assert(instant.joinId)
 const invitation=await admin('roomLink',{id:instant.joinId});assert(invitation.url)
 const guest=await outsider('claimRoom',{token:invitation.url.split('/').pop()});assert.equal(guest.records.length,1);assert(!guest.admin);await admin('finishInstant',{id:instant.joinId})
 console.log('Staging admin, client OTP, record isolation, sign-out, recovery and instant invitation passed')
 const browser=await require('playwright').chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage({viewport:{width:1280,height:900}})
 let cookie=''
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname
  if(u.origin!==origin)return route.abort()
  if(p==='/api'){
   const resp=await POST(new NextRequest(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:req.postData()}))
   if(resp.headers.has('set-cookie'))cookie=resp.headers.get('set-cookie').split(';')[0]
   return route.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:await resp.text()})
  }
  const f=p==='/'?'.next-release/server/app/index.html':p.startsWith('/_next/')?'.next-release/'+p.slice(7):'public'+p
  if(!fs.existsSync(f))return route.abort()
  return route.fulfill({path:f})
 })
 await page.goto(origin+'/#admin')
 await page.locator('input[name=email]').fill('admin@tha.com')
 await page.locator('input[name=password]').fill('123')
 await page.locator('input[name=stageKey]').fill(stageKey)
 await page.locator('form[data-action=login] button').click()
 await page.waitForSelector('[data-action=instant]')
 await page.locator('button[data-action=logout]').click();await page.waitForFunction(()=>location.hash==='#home')
 await page.goto(origin+'/#resume')
 const request=page.locator('form[data-action=clientCode]')
 await request.locator('input[name=email]').fill('charlie@example.org')
 await request.locator('input[name=stageKey]').fill(stageKey)
 await request.locator('button').click()
 const verify=page.locator('form[data-action=clientLogin]')
 await verify.locator('input[name=otp]').fill('123')
 await verify.locator('button').click()
 await page.waitForSelector('a[href="#programmes"]')
 await page.waitForFunction(()=>!document.querySelector('form[data-action=clientLogin]'))
 console.log('Separate admin and client login forms passed')
 }finally{await browser.close()}

})().catch(e=>{console.error(e);process.exitCode=1})
