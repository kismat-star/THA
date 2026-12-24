import {check} from './flow.mjs'
const env=process.env
async function request(url,options){
 const result=await fetch(url,{...options,signal:AbortSignal.timeout(8000)})
 check(result.ok,'Provider request failed. Check the provider dashboard before retrying.')
 return result.json()
}
export async function meeting(time,duration=60){
 const {ZOOM_ID,ZOOM_SECRET,ZOOM_ACCOUNT,ZOOM_USER}=env
 check(ZOOM_ID&&ZOOM_SECRET&&ZOOM_ACCOUNT&&ZOOM_USER,'Zoom credentials are missing.')
 const auth=await request('https://zoom.us/oauth/token?'+new URLSearchParams({grant_type:'account_credentials',account_id:ZOOM_ACCOUNT}),{method:'POST',headers:{Authorization:'Basic '+Buffer.from(ZOOM_ID+':'+ZOOM_SECRET).toString('base64')}})
 check(auth.access_token)
 const result=await request('https://api.zoom.us/v2/users/'+encodeURIComponent(ZOOM_USER)+'/meetings',{method:'POST',headers:{Authorization:'Bearer '+auth.access_token,'Content-Type':'application/json'},body:JSON.stringify({topic:'Private consultation',type:2,start_time:new Date(time).toISOString().replace('.000Z','Z'),duration,timezone:'UTC',settings:{waiting_room:true,join_before_host:false,auto_recording:'none'}})})
 check(/^https:\/\//.test(result.join_url))
 return result.join_url
}
async function zoho(path,body){
 const suffix=env.ZOHO_REGION||'in'
 check(['in','com','eu'].includes(suffix)&&env.ZOHO_REFRESH&&env.ZOHO_ID&&env.ZOHO_SECRET,'Zoho Sign is not configured.')
 const token=await request('https://accounts.zoho.'+suffix+'/oauth/v2/token',{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',client_id:env.ZOHO_ID,client_secret:env.ZOHO_SECRET,refresh_token:env.ZOHO_REFRESH})})
 check(token.access_token)
 return request('https://sign.zoho.'+suffix+'/api/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Zoho-oauthtoken '+token.access_token},body})
}
export async function sendForSigning(r){
 const prefix='ZOHO_'+r.course.id.toUpperCase()
 const template=env[prefix+'_TEMPLATE'],a=env[prefix+'_CLIENT'],b=env[prefix+'_FOUNDER']
 check(env.THA_SIGN==='enabled'&&template&&a&&b&&env.THA_FOUNDER,'Configure and approve the two-signer template first.')
 const actions=[{action_id:a,recipient_name:r.name,recipient_email:r.email,action_type:'SIGN',signing_order:0},{action_id:b,recipient_name:'Prof. Dr. Bhumi Sarvaiya',recipient_email:env.THA_FOUNDER,action_type:'SIGN',signing_order:1}]
 const body=new FormData()
 body.set('data',JSON.stringify({templates:{actions}}));body.set('is_quicksend','true')
 const result=await zoho('templates/'+encodeURIComponent(template)+'/createdocument',body)
 const id=result.requests?.request_id||result.templates?.request_id
 check(id,'Verify the signing request in Zoho before retrying.')
 return String(id)
}
export async function verifySignatures(r){
 const {requests}=await zoho('requests/'+encodeURIComponent(r.signingId))
 check(requests?.request_status==='completed'&&String(requests.request_id)===r.signingId&&[r.email,env.THA_FOUNDER].every(email=>requests.actions.some(a=>a.recipient_email?.toLowerCase()===email.toLowerCase()&&a.action_status==='SIGNED')),'Both parties must sign the invitation first.')
}
