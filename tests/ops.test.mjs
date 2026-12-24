import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes,scryptSync} from 'node:crypto'
import {turnConfig} from '../lib/turn.mjs'
import {serial} from '../lib/server.mjs'
test('Two-step login, protected reminders, ephemeral TURN settings, backup recovery',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'tha-ops-'))
 Object.assign(process.env,{THA_DIR:dir,THA_DATA_KEY:randomBytes(32).toString('hex'),THA_MFA:'enabled',THA_SEND:'enabled',RESEND_KEY:'stub',THA_FROM:'a@example.org',THA_FOUNDER:'b@example.org',THA_ADMIN_HASH:'salt.'+scryptSync('test','salt',64).toString('hex'),THA_CRON_KEY:randomBytes(24).toString('hex')})
 let otp
 t.mock.method(globalThis,'fetch',async(u,init)=>{
 if(u.includes('cloudflare'))return Response.json({iceServers:[{urls:['turn:example.org'],credential:'short'}]})
 otp=JSON.parse(init.body).text.match(/\d{6}/)[0];return Response.json({id:'test'})
 })
 assert.equal((await turnConfig({THA_TURN_ID:'id',THA_TURN_SECRET:'secret'}))[0].credential,'short')
 assert((await serial('login',{password:'test'})).result.challenge)
 const a=await serial('login',{password:'test',otp})
 assert(a.result.admin)
 await assert.rejects(serial('login',{password:'test',otp}))
 await assert.rejects(serial('scheduled',{}))
 assert((await serial('scheduled',{secret:process.env.THA_CRON_KEY})).result.processed)
 const backups=join(dir,'backups'),file=join(backups,readdirSync(backups)[0])
 const cmd=spawnSync(process.execPath,['restore.mjs',file,join(dir,'copy')])
 assert.equal(cmd.status,0,cmd.stderr.toString())
})
