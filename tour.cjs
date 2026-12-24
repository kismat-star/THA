const {chromium}=require('playwright'),{pathToFileURL}=require('url'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
 p.setDefaultTimeout(24000)
 p.on('pageerror',e=>console.error(e.message))
 const dest=pathToFileURL(process.cwd()+'/THA-Practice.html').href
 await p.goto(dest)
 const snap=async(n,top=0)=>{
 await p.evaluate(async top=>{window.scrollTo({top,behavior:'instant'});await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})))},top)
 await p.waitForTimeout(180)
 await p.screenshot({path:'tour-'+n+'.jpg',quality:88})
 }
 const route=async r=>{await p.evaluate(r=>location.hash=r,r);await p.waitForTimeout(250)}
 await p.waitForSelector('.programme')
 await snap(1)
 await snap(2,750)
 await route('admin')
 await p.click('[data-action=seed]')
 await p.waitForSelector('#records .row')
 assert.equal(await p.locator('#records .row').count(),5)
 await snap(3,170)
 const rs=await p.evaluate(()=>JSON.parse(localStorage.getItem('tha-practice-5')).db.records)
 const id=rs.find(r=>r.state==='booked').id,done=rs.find(r=>r.state==='done').id
 await route('proposal/'+id);await snap(4,170)
 await route('room/'+id)
 await p.waitForSelector('textarea')
 await snap(5)
 await route('proposal/'+done)
 await p.waitForSelector('.task')
 await p.locator('.task').first().click()
 await p.waitForSelector('.task[aria-pressed=true]')
 await p.locator('.memo').first().evaluate(el=>el.scrollIntoView({behavior:'instant'}))
 await p.screenshot({path:'tour-6.jpg',quality:86})
 await route('admin/reports');await snap(7,420)
 await route('admin/calendar');await p.locator('summary').filter({hasText:'Weekly availability'}).click();await snap(8,422)
 console.log('Sample journeys, task checkoff and eight screens captured.')
 }finally{await b.close()}
})()
