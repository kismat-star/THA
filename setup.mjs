import {randomBytes,scryptSync} from 'node:crypto'
import {writeFileSync} from 'node:fs'
const salt=randomBytes(24).toString('hex'),password=randomBytes(18).toString('base64url')
writeFileSync('.env.local',['THA_ORIGIN=http://127.0.0.1:3000','THA_DATA_KEY='+randomBytes(32).toString('hex'),'THA_ADMIN_HASH='+salt+'.'+scryptSync(password,salt,64).toString('hex'),'THA_CRON_KEY='+randomBytes(32).toString('hex'),'THA_MFA=disabled','THA_SEND=disabled',''].join('\n'),{flag:'wx',mode:0o600})
console.log('Store this founder password in your password manager now. It is shown once.\n'+password)
