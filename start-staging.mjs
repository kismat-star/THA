import {randomBytes,createHash,scryptSync} from 'node:crypto'
import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
const env={...process.env}
if(env.THA_STAGING!=='enabled'||(env.THA_STAGE_KEY||'').length<32||(env.THA_STAGE_SEED||'').length<32)throw Error('Configure THA_STAGING, THA_STAGE_KEY and THA_STAGE_SEED for the isolated test environment.')
const nfHosts=(env.NF_HOSTS||'').split(/[\s,]+/).filter(h=>/^[a-z0-9.-]+\.code\.run$/i.test(h))
const origin=env.THA_ORIGIN||env.RENDER_EXTERNAL_URL||(nfHosts.length===1?'https://'+nfHosts[0]:'')
if(!origin||!/^https:\/\//.test(origin)&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error('Use the HTTPS deployment origin.')
const derive=label=>createHash('sha256').update(label+'\0'+env.THA_STAGE_SEED).digest('hex')
const salt=derive('admin-salt').slice(0,48)
Object.assign(env,{THA_ORIGIN:origin.replace(/\/$/,''),THA_ADMIN_EMAIL:'admin@tha.com',THA_ADMIN_HASH:salt+'.'+scryptSync('123',salt,64).toString('hex'),THA_DATA_KEY:derive('stage-data'),THA_CRON_KEY:derive('stage-cron'),THA_DIR:resolve('.private-staging'),THA_DATABASE_URL:env.THA_STAGING_DATABASE_URL||'',THA_MFA:'disabled',THA_SEND:'disabled',THA_ZOOM:'disabled',THA_SIGN:'disabled',THA_INDEX:'disabled',RZ_KEY:'',RZ_SECRET:''})
const port=env.PORT||'3000'
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H',env.RENDER||env.THA_BIND_HOST==='0.0.0.0'?'0.0.0.0':'127.0.0.1','-p',port],{stdio:'inherit',env})
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>child.kill(sig))
child.on('exit',code=>process.exitCode=code||0)
