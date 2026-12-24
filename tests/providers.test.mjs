import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,scryptSync} from 'node:crypto'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {sendForSigning,verifySignatures,meeting} from '../lib/providers.mjs'
import {serial} from '../lib/server.mjs'
test('Stubbed provider contracts, return token and payment verification',async t=>{
 Object.assign(process.env,{ZOHO_ID:'id',ZOHO_SECRET:'secret',ZOHO_REFRESH:'token',ZOHO_WORK_TEMPLATE:'template',ZOHO_WORK_CLIENT:'client',ZOHO_WORK_FOUNDER:'founder',THA_FOUNDER:'founder@example.org',THA_SIGN:'enabled',ZOOM_ID:'id',ZOOM_USER:'user',ZOOM_SECRET:'secret',ZOOM_ACCOUNT:'id',THA_ORIGIN:'http://localhost',THA_FROM:'mail@example.org',RESEND_KEY:'example',THA_SEND:'enabled',THA_DATA_KEY:randomBytes(32).toString('hex'),THA_DIR:mkdtempSync(join(tmpdir(),'tha-tests-')),RZ_KEY:'rzp_test_sample',RZ_SECRET:'sample'})
 const signer={name:'Client',email:'client@example.org',course:{id:'work'}}
 let link='',mails=[],reference
 t.mock.method(globalThis,'fetch',async(url,params)=>{
 const ret=obj=>Response.json(obj)
 if(url.includes('/oauth'))return ret({access_token:'test'})
 if(url.includes('/meetings'))return ret({start_url:'never expose',join_url:'https://example.org/join'})
 if(url.endsWith('createdocument')){
 assert.equal(JSON.parse(params.body.get('data')).templates.actions.length,2)
 return ret({requests:{request_id:'123'}})}
 if(url.endsWith('/requests/123'))return ret({requests:{request_status:'completed',request_id:'123',actions:[signer.email,process.env.THA_FOUNDER].map(recipient_email=>({recipient_email,action_status:'SIGNED'}))}})
 if(url.includes('resend.com')){mails.push(JSON.parse(params.body));return ret({id:'msg'})}
 if(url.endsWith('/payment_links')){reference=JSON.parse(params.body);return ret({id:'demo',short_url:'https://example.org/checkout'})}
 if(url.endsWith('/payment_links/demo'))return ret({...reference,amount_paid:reference.amount,status:'paid'})
 throw Error('Unknown test endpoint')
 })
 assert.equal(await meeting(Date.now()),'https://example.org/join')
 signer.signingId=await sendForSigning(signer);await verifySignatures(signer)
 const first=await serial('enquire',{...signer,course:'work',consent:true,country:'India'})
 link=mails.find(x=>x.to[0]===signer.email).text.split('#return/')[1]
 const second=await serial('return',{token:link})
 assert.equal(second.result.records.length,1)
 await assert.rejects(serial('return',{token:link}))
 assert.equal((await serial('view',{},'unrelated')).result.records.length,0)
 process.env.THA_ADMIN_HASH='sample.'+scryptSync('sample','sample',64).toString('hex')
 const admin=await serial('login',{password:'sample'})
 const slot=Date.now()+86400000
 await serial('slot',{slot},admin.newCookie)
 const id=first.result.id
 await serial('reserve',{id,slot,zone:'UTC'},second.newCookie)
 await serial('checkout',{id},second.newCookie)
 assert.equal(reference.amount,12500)
 assert.equal(reference.currency,'USD')
 const confirmed=await serial('verify',{id},second.newCookie)
 assert.equal(confirmed.result.records[0].state,'callBooked')
 await assert.rejects(serial('verify',{id},second.newCookie))
 process.env.THA_ZOOM='enabled'
 await assert.rejects(serial('createMeeting',{id,consent:true},second.newCookie))
 const created=await serial('createMeeting',{id,consent:true},admin.newCookie)
 assert.equal(created.result.records[0].callUrl,'https://example.org/join')
 assert(!JSON.stringify(created.result).includes('never expose'))
 await assert.rejects(serial('createMeeting',{id,consent:true},admin.newCookie))
 const fresh=await serial('enquire',{...signer,course:'work',consent:true,country:'India'})
 const data={id:fresh.result.id,consent:true}
 await serial('intake',{...data,topic:'Workload and priorities',context:'Sample situation',goal:'Sample goal'},fresh.newCookie)
 await serial('accept',data,admin.newCookie)
 await serial('requestSign',data,admin.newCookie)
 await assert.rejects(serial('checkSign',data,second.newCookie))
 const client=(await serial('view',{},fresh.newCookie)).result
 assert(client.records[0].invited&&!client.records[0].signingId&&!client.providers)
 const signed=await serial('checkSign',data,fresh.newCookie)
 assert.equal(signed.result.records[0].state,'due')
})
