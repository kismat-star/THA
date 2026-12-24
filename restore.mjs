import {readFileSync,mkdirSync,existsSync} from 'node:fs'
import {createDecipheriv,createCipheriv,randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {resolve} from 'node:path'
const [source,target]=process.argv.slice(2)
if(!source||!target||existsSync(target))throw Error('Provide a backup and an unused recovery directory.')
const k=Buffer.from(process.env.THA_DATA_KEY||'','hex'),b=readFileSync(source)
const c=createDecipheriv('aes-256-gcm',k,b.subarray(0,12));c.setAuthTag(b.subarray(12,28))
const db=JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString())
if(!Array.isArray(db.records)||!db.settings)throw Error('Invalid archive.')
db.sessions=[];db.messages=[];delete db.challenge
const iv=randomBytes(12),enc=createCipheriv('aes-256-gcm',k,iv)
const result=Buffer.concat([enc.update(JSON.stringify(db)),enc.final()])
mkdirSync(target,{mode:0o700})
const sql=new DatabaseSync(resolve(target,'studio.db'))
sql.exec('CREATE TABLE state(id INTEGER PRIMARY KEY, value BLOB)')
sql.prepare('INSERT INTO state VALUES(1,?)').run(Buffer.concat([iv,enc.getAuthTag(),result]))
sql.close()
console.log('Recovered records',db.records.length)
