import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initial,update,credit,view,day,available} from '../lib/flow.mjs'
const sample={name:'Example',email:'sample@example.org',country:'India',course:'work',consent:true}
const actor=()=>({ids:[],admin:false})
test('Credit starts on completion and expires strictly after 14 days',()=>{
 const t=Date.now(),r={completed:t}
 assert.equal(credit(r,t-1),0);assert.equal(credit(r,t),125)
 assert.equal(credit(r,t+14*day),125);assert.equal(credit(r,t+14*day+1),0)
})
test('Visitors cannot see each other or payment terms, approve, or bypass provider verification',()=>{
 let db=initial(true),roles=actor(),other=actor()
 let id=update(db,roles,'enquire',sample)
 assert.equal(view(db,other).records.length,0);assert.equal(view(db,other).settings.courses[1].price,undefined)
 assert.throws(()=>update(db,other,'intake',{id}));assert.throws(()=>update(db,roles,'accept',{id}))
 update(db,roles,'reserve',{id,zone:'UTC',slot:db.slots[0]})
 assert.throws(()=>update(db,roles,'paid',{id}))
})
test('Slot is exclusive, expires and cannot be taken twice',()=>{
 const db=initial(true),one=actor(),two=actor(),t=Date.now(),slot=db.slots[0]
 const a=update(db,one,'enquire',sample),b=update(db,two,'enquire',sample)
 update(db,one,'reserve',{id:a,zone:'UTC',slot},t)
 assert.throws(()=>update(db,two,'reserve',{id:b,zone:'UTC',slot},t))
 assert(available(db,t+21*60000).includes(slot))
 update(db,two,'reserve',{id:b,zone:'UTC',slot},t+21*60000)
 assert.throws(()=>update(db,one,'paid',{id:a},t+21*60000,true))
})
test('Clarity Call bypasses repeat approval, credits once and locks the amount',()=>{
 const db=initial(true),user=actor(),admin={admin:true,ids:[]},time=Date.now()
 const id=update(db,user,'enquire',sample)
 update(db,user,'reserve',{id,slot:db.slots[0],zone:'UTC'})
 update(db,user,'paid',{id},time,true)
 update(db,admin,'complete',{id},time,true)
 update(db,user,'intake',{id,goal:'Goal',context:'Example',consent:true,topic:'Workload and priorities'})
 assert.equal(db.records[0].state,'agreement')
 update(db,user,'sign',{id,consent:true},time,true)
 update(db,admin,'signed',{id,consent:true,ref:'demo'},time+14*day,true)
 assert.equal(db.records[0].amount,625)
 assert.throws(()=>update(db,admin,'signed',{id,consent:true,ref:'demo'},time,true))
})
