const {chromium}=require('playwright'), assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 for (let width of [1440,390,320,820]){
 const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:width>800?.7:1,reducedMotion:'reduce'})
 page.setDefaultTimeout(4200)
 page.on('pageerror',e=>console.error('ERROR',e.message))
 await page.goto(pathToFileURL(process.cwd()+'/THA-Practice.html').href+'#home')
 const click=async s=>page.locator(s).first().click()
 const route=async r=>{await page.evaluate(r=>location.hash=r,r);await page.waitForTimeout(130)}
 const screen=async n=>{const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert(!overflow,n+' '+width);if([1440,390].includes(width))await page.screenshot({path:'qa-'+width+n+'.jpg',fullPage:true,quality:80})}
 await page.waitForSelector('.programme')
 await screen('home')
 await click('.hero .action')
 await click('.programme')
 await screen('parent')
 await click('[name=consent]');await click('form button')
 await click('a[href$="/direct"]')
 await page.fill('[name=context]','Family routines');await page.fill('[name=goal]','Listen more carefully')
 await click('[name=consent]');await click('form button')
 const id=page.url().split('/').pop()
 await click('a[href^="#admin/"]')
 await click('[data-action=accept]')
 await click('a[href^="#proposal/"]')
 await click('[name=consent]');await click('form button')
 await click('a[href^="#admin/"]')
 await click('[name=consent]');await click('form button')
 await click('a[href^="#proposal/"]')
 await click('[data-action=paid]');await click('form button')
 await screen('booked')
 await route('journey/work');await click('[name=consent]');await click('form button')
 await click('a[href$="/call"]');await click('form button');await click('[data-action=paid]')
 await click('a[href^="#admin/"]');await click('[data-action=complete]');await click('a[href^="#proposal/"]')
 await page.fill('[name=context]','Workload');await page.fill('[name=goal]','Focus');await click('[name=consent]');await click('form button')
 await click('[name=consent]');await click('form button')
 await click('a[href^="#admin/"]');await click('[name=consent]');await click('form button')
 await click('a[href^="#proposal/"]');await page.waitForSelector("[data-action=paid]");assert.match(await page.locator('main').innerText(),/Amount due US\$625/)
 await route('admin');await screen('dashboard')
 await route('admin/sessions');await screen('sessions')
 assert.equal(await page.locator('main [download]').count(),4)
 if(width===1440)for(const a of await page.locator('main [download]').all()){
 const [d]=await Promise.all([page.waitForEvent('download'),a.click()])
 assert(require('fs').readFileSync(await d.path()).equals(require('fs').readFileSync('public/'+d.suggestedFilename())))
 }
 await route('admin/edit');await page.fill('[name=intro]','Edited headline');await click('form[data-action=settings] button');await route('home')
 assert.equal(await page.locator('.intro p').innerText(),'Edited headline')
 await page.reload();await page.waitForSelector('.programme');assert.equal(await page.locator('.intro p').innerText(),'Edited headline')
 for(let k of ['journey/study','framework','approach','contact','founder','privacy','terms','disclaimer','admin/calendar','admin/payments','resume']){await route(k);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),k+' width '+width)}
 console.log('Passed',width);await page.close()
 }
 }finally{await browser.close()}
})()

