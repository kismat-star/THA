const {spawn}=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
const origin='http://127.0.0.1:35291'
const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'tha-stage-'))
const pass=crypto.randomBytes(20).toString('hex')
const env={...process.env,THA_DATA_KEY:crypto.randomBytes(32).toString('hex'),THA_ADMIN_HASH:'salt.'+crypto.scryptSync(pass,'salt',64).toString('hex'),THA_DIR:dir,THA_ORIGIN:origin,THA_SEND:'disabled',RZ_KEY:''}
const proc=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','35291'],{env,stdio:'inherit'})
;(async()=>{
 try{
 for(let i=0;i<60;i++){
 try{if((await fetch(origin)).ok)break}catch{}
 await new Promise(r=>setTimeout(r,250))
 }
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
 assert.equal((await b('view')).records[0].state,'due')
 await a('logout')
 assert.equal((await a('view')).admin,false)
 console.log('Next production server, account isolation, login, intake, agreement, payment gates and logout passed')
 const browser=await require('playwright').chromium.launch({channel:'chrome'})
 try{const page=await browser.newPage();page.setDefaultTimeout(6500)
 page.on('pageerror',console.error)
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
 }finally{proc.kill()}
})()
