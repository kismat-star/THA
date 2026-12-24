import test from 'node:test'
import assert from 'node:assert/strict'
import {authorize,needsCheck,exchangeMedia,closeAppointment,closeLogin} from '../lib/conference.mjs'
test('Only the booked client and founder can join, relay and rejoin',()=>{
 const now=Date.now(),id='one',r={id,session:now,state:'booked'}
 const a={id,token:crypto.randomUUID(),data:'one',counter:1,after:0}
 const b={...a,token:crypto.randomUUID(),data:'two'}
 const founder={admin:true},client={ids:[id]}
 assert.throws(()=>authorize(r,{ids:[]},'unknown',a,now))
 assert.throws(()=>authorize(r,client,'c',a,now+7210000))
 assert.throws(()=>authorize({...r,state:'due'},client,'c',a,now))
 const ca=authorize(r,client,'c',a,now),fa=authorize(r,founder,'f',b,now)
 assert.equal(ca.secret,fa.secret)
 assert.throws(()=>authorize(r,client,'other',b,now))
 assert.throws(()=>exchangeMedia(a,'other',now))
 assert.throws(()=>exchangeMedia(a,'f',now))
 assert.deepEqual(exchangeMedia(a,'c',now).packets,[])
 assert.throws(()=>exchangeMedia(a,'c',now))
 assert.equal(exchangeMedia(b,'f',now).packets[0].data,'one')
 assert.equal(exchangeMedia({...a,counter:2},'c',now).packets[0].data,'two')
 assert(needsCheck(a,'c',now+8100))
 closeLogin('f');assert.throws(()=>needsCheck(a,'c',now))
 assert.notEqual(authorize(r,client,'c',a,now).secret,ca.secret)
 closeAppointment(id);assert.throws(()=>needsCheck(a,'c',now))
})
