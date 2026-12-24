globalThis.AsyncLocalStorage=require('async_hooks').AsyncLocalStorage;const {spawn}=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const origin='http://127.0.0.1:35291'
const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'tha-stage-'))
const pass=crypto.randomBytes(20).toString('hex')
const env={...process.env,THA_DATA_KEY:crypto.randomBytes(32).toString('hex'),THA_ADMIN_HASH:'salt.'+crypto.scryptSync(pass,'salt',64).toString('hex'),THA_DIR:dir,THA_ORIGIN:origin,THA_SEND:'disabled',RZ_KEY:''}

Object.assign(process.env,env)
const {NextRequest}=require('next/server')
const {POST}=require('./.next-release/server/app/api/route.js').routeModule.userland
const fetch=(url,options)=>POST(new NextRequest(url,options))
;(async()=>{
 function visitor(){
 let cookie=''
 return async(action,data={},status=200)=>{
 let res=await fetch(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({action,data})})
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 let t=await res.text();assert.equal(res.status,status,t.slice(0,150))
 return JSON.parse(t)
 }}
 let a=visitor(),b=visitor(),c=visitor()
 assert.equal((await a('view')).admin,false)
 await a('login',{password:'wrong'},400)
 assert.equal((await a('login',{password:pass})).admin,true)
 const entry=await b('enquire',{course:'work',name:'Trial',email:'test@example.org',country:'India',consent:true})
 const id=entry.id
 assert.equal((await c('view')).records.length,0)
 await c('intake',{id},400)
 await b('intake',{id,context:'Example',goal:'Example',topic:'Workload and priorities',consent:true})
 await b('accept',{id},400)
 assert.equal((await a('accept',{id})).records[0].state,'agreement')
 await a('links',{id,sign:'https://example.org/sign'})
 await a('signed',{id,ref:'TEST',consent:true})
 await b('paid',{id},400)
 await a('setFee',{id,fee:625})
 assert.equal((await b('view')).testCheckoutReady,false)
 assert.match((await b('checkout',{id},400)).error,/Razorpay test credentials/)
 assert.match((await b('reserve',{id},400)).error,/Razorpay test credentials/)
 assert(!JSON.stringify(await c('checkout',{id},400)).includes('Razorpay'))
 assert(!(await b('view')).records[0].paymentLink)
 console.log('Missing credentials explained, checkout blocked, no link created')
 assert.equal((await b('view')).records[0].state,'due')
 await a('logout')
 assert.equal((await a('view')).admin,false)
 console.log('Built Next route, account isolation, login, intake, agreement, payment gates and logout passed')
 const browser=await require('playwright').chromium.launch({channel:'chrome'})
 try{const page=await browser.newPage();page.setDefaultTimeout(6500)
 page.on('pageerror',console.error)
 await page.route('**/*',async route=>{
 const req=route.request(),url=new URL(req.url()),p=url.pathname
 if(url.origin!==origin)return route.abort()
 if(p==='/api'){
 const resp=await fetch(url.href,{method:'POST',headers:await req.allHeaders(),body:req.postData()})
 return route.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:await resp.text()})
 }
 const file=p==='/'?'.next-release/server/app/index.html':!p.includes('.')?'.next-release/server/app/'+p.slice(1)+'.html':p.startsWith('/_next/')?'.next-release/'+p.slice(7):'public'+p
 if(!fs.existsSync(file))return route.abort()
 return route.fulfill({path:file})
 })
 await page.goto(origin)
 await page.waitForSelector('.programme')
 await page.click('.programme')
 await page.waitForSelector('[name=country]')
 await page.click('a[href="#admin"]')
 await page.fill('[name=password]',pass)
 await page.click('form button')
 await page.waitForSelector('#records .row')
 console.log('Founder sign-in and Next UI passed')
 }finally{await browser.close()}
 
})()

