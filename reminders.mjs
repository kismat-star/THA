const base=process.env.THA_ORIGIN,secret=process.env.THA_CRON_KEY
if(!base||!secret||secret.length<32)throw Error('Set THA_ORIGIN and THA_CRON_KEY.')
async function deliver(){
 const r=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({action:'scheduled',data:{secret}}),redirect:'error',signal:AbortSignal.timeout(60000)})
 if(!r.ok||!(await r.json()).processed)throw Error('Reminder job failed.')
}
if(process.argv.includes('--once'))await deliver()
else for(;;){
 try{await deliver()}catch{console.error('Could not process reminders. Retrying in five minutes.')}
 await new Promise(resolve=>setTimeout(resolve,300000))
}
