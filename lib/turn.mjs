export async function turnConfig(env=process.env){
 if(!env.THA_TURN_ID||!env.THA_TURN_SECRET)return null
 const res=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(env.THA_TURN_ID)+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+env.THA_TURN_SECRET,'Content-Type':'application/json'},body:JSON.stringify({ttl:9000}),cache:'no-store',signal:AbortSignal.timeout(6500)})
 if(!res.ok)throw Error('Relay setup failed.')
 const data=await res.json()
 if(!Array.isArray(data.iceServers))throw Error('Relay setup failed.')
 return data.iceServers
}
