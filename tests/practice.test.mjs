import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,update,view,available,day} from '../lib/flow.mjs'
import {remind} from '../lib/practice.mjs'
const owner={ids:[]},admin={ids:[],admin:true},guest={ids:[]}
test('Reschedule, capacity, cancellation, notes, follow-up and summary permissions',()=>{
 const db=initial(),now=Date.now(),t=now+8*3600000
 const id=update(db,owner,'enquire',{name:'Example',course:'work',country:'India',email:'test@example.org',consent:true})
 const r=db.records[0];r.state='schedule';r.paid=now
 const go=(role,action,d={})=>update(db,role,action,{id,...d},now,true)
 const slots=[t,t+120*60000,t+day]
 update(db,admin,'hours',{slots:JSON.stringify(slots),zone:'UTC',limit:1,minutes:45,buffer:15,days:'12345'},now)
 go(owner,'book',{slot:t,zone:'UTC'})
 assert(!available(db,now).includes(t))
 assert.throws(()=>go(guest,'replaceTime',{slot:t+day}))
 go(owner,'replaceTime',{slot:t+day})
 assert.equal(r.minutes,45)
 go(owner,'cancel',{consent:true});go(owner,'rebook',{slot:t})
 assert.equal(r.state,'booked')
 go(admin,'note',{note:'Private sentence',follow:now,followText:'private reminder'})
 assert(!JSON.stringify(view(db,owner)).includes('Private sentence'))
 assert.throws(()=>go(owner,'note',{note:'No'}))
 const mail=[]
 for(const when of [now,now,t-60000,t-60000])remind(db,when,(r,title)=>mail.push(title))
 assert.equal(mail.length,3)
 go(admin,'complete');go(admin,'summary',{summary:'Exercise',plan:'Read\nReflect',consent:true})
 go(owner,'task',{at:now,index:1})
 assert(r.summaries[0].tasks[1].done)
 assert.throws(()=>go(guest,'task',{at:now,index:1}))
 go(owner,'feedback',{rating:5})
 go(admin,'another',{consent:true})
 assert.equal(r.state,'schedule')
})
test('Drafts and assigned materials stay private and only one version is live',()=>{
 const db=initial(),id=update(db,owner,'enquire',{course:'work',name:'Test',consent:true,country:'India',email:'a@test.org'})
 for(let i=1;i<=2;i++){
 update(db,admin,'material',{title:'Activity',target:id,pdf:'JVBERi0'})
 assert.equal(view(db,owner).materials.length,i-1)
 update(db,admin,'publish',{id:db.materials[0].key})
 assert.equal(view(db,owner).materials.length,1)
 assert(!view(db,owner).materials[0].pdf)
 assert.equal(view(db,guest).materials.length,0)
 }
 assert.throws(()=>update(db,owner,'erase',{id,consent:true,code:db.records[0].code}))
 update(db,admin,'erase',{id,consent:true,code:db.records[0].code})
 assert.equal(db.records.length,0);assert.equal(db.materials.length,0)
})
