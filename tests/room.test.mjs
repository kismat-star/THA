import {test} from 'node:test'
import assert from 'node:assert/strict'
import {signal} from '../lib/room.mjs'
test('Only participants in an active booking can exchange call setup messages',()=>{
 const now=Date.now(),r={state:'booked',id:'demo',session:now},client={ids:['demo']},host={admin:true},a={token:crypto.randomUUID(),sdp:'v=0 offer'},b={token:crypto.randomUUID(),sdp:'v=0 answer',reply:a.token}
 assert.throws(()=>signal({ids:[]},r,a,now))
 assert.throws(()=>signal(client,{...r,state:'due'},a,now))
 assert.throws(()=>signal(client,r,a,now-960000))
 assert.throws(()=>signal(client,r,a,now+7300000))
 assert.equal(signal(client,r,a,now).peer,undefined)
 assert.throws(()=>signal(client,r,b,now))
 assert.equal(signal(host,r,b,now).sdp,a.sdp)
 assert.equal(signal(client,r,a,now).sdp,b.sdp)
 signal(host,r,{...b,leave:true},now)
 assert.equal(signal(client,r,a,now).peer,undefined)
 assert.equal(signal(host,r,{token:b.token},now+26000).peer,undefined)
})
