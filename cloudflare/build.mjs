// Build the existing THA interface and shared state machine for Workers.
// Keep the regular Next.js/Node deployment untouched.
import {readFileSync as read,writeFileSync as write,mkdirSync,cpSync} from 'node:fs'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {shell} from '../shell.mjs'
import {programmes} from '../lib/flow.mjs'
import {website,publicProgrammes} from '../lib/client-content.mjs'
import './make-workbook.mjs'
const src=p=>read(p,'utf8').replaceAll('\r\n','\n')
const must=(s,a,b)=>{if(!s.includes(a))throw Error('Cloudflare adapter source changed: '+a.slice(0,70));return s.replace(a,b)}
mkdirSync('cloudflare/site',{recursive:true});mkdirSync('cloudflare/generated',{recursive:true})
cpSync('public','cloudflare/site',{recursive:true})
for(const p of ['ui.mjs','room.mjs','conference.mjs','practice-ui.mjs'])cpSync(p,'cloudflare/site/'+p)
mkdirSync('cloudflare/site/lib',{recursive:true})
for(const p of ['flow.mjs','practice.mjs','journey.mjs','client-content.mjs'])cpSync('lib/'+p,'cloudflare/site/lib/'+p)
cpSync('app/style.css','cloudflare/site/style.css')
write('cloudflare/site/start.mjs',`import {mount} from './ui.mjs';const routes={admin:'admin',portal:'resume',about:'founder',programmes:'programmes',framework:'framework','how-it-works':'approach',contact:'contact',...${JSON.stringify(Object.fromEntries(programmes.map(c=>[c.name.toLowerCase().replaceAll(' ','-'),'journey/'+c.id])))}};const path=location.pathname.split('/').filter(Boolean)[0];if(!location.hash&&routes[path])history.replaceState(null,'','#'+routes[path]);mount(document.querySelector('#site'));`)
const metadata={
 '':['Home',website.home[5]],
 about:['Meet the founder',website.founder[6]],
 programmes:['Consulting programmes',website.programmes[3]],
 framework:['About HAF',website.framework[4]],
 'how-it-works':['Approach',website.approach[4]],
 contact:['Contact the practice','International online consulting. Monday-Saturday, 10 AM-7 PM IST.'],
 admin:['Founder workspace','Private founder workspace'],
 portal:['Client portal','Client journey and session booking'],
 ...Object.fromEntries(programmes.map(c=>[c.name.toLowerCase().replaceAll(' ','-'),[c.name,publicProgrammes[c.id][3]]]))
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
for(const [path,[title,description]] of Object.entries(metadata)){
 const full=title+' | The Human Architecture FrameworkT'
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(full)+'</title><meta name="description" content="'+esc(description)+'"><link rel="icon" type="image/png" href="/THA-Clean-Pillars.png"><link rel="stylesheet" href="/style.css?v=atlas-12"></head><body><div id="site" data-booting>'+shell+'</div><div id="tha-boot" role="status" aria-live="polite"><p>Loading The Human Architecture Framework.</p><noscript>Enable JavaScript to view the website.</noscript></div><script type="module" src="/start.mjs"></script></body></html>'
 const dir='cloudflare/site/'+path
 mkdirSync(dir,{recursive:true});write(dir+'/index.html',html)
}
write('cloudflare/site/robots.txt','User-agent: *\nDisallow: /\n')
write('cloudflare/site/_headers',`/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'\n`)
// Stage-only adapter: cut only platform-specific storage and provider dependencies;
// all authorization, state transitions and room protocols come from lib/server.mjs.
let core=src('lib/server.mjs')
for(const line of ["import {createRequire} from 'node:module'", "import {writeFileSync,existsSync,readdirSync,unlinkSync} from 'node:fs'", "import { DatabaseSync } from 'node:sqlite'", "import {meeting,sendForSigning,verifySignatures} from './providers.mjs'", "import {mkdirSync} from 'node:fs'", "import {resolve} from 'node:path'"])core=must(core,line+'\n','')
core=must(core,'const env=process.env','export function createServer(env,storage,verifyAdmin){\nconst disabled=async()=>{throw Error(\'Provider disabled in staging.\')};const meeting=disabled,sendForSigning=disabled,verifySignatures=disabled')
const from=core.indexOf('let sql,pg'),to=core.indexOf('function notify(')
if(from<0||to<=from)throw Error('Storage adapter boundary changed')
core=core.slice(0,from)+core.slice(to)
core=must(core,"const [salt,key]=(env.THA_ADMIN_HASH||'').split('.')\n check(key?.length===128&&typeof d.password==='string'&&d.password.length<200&&timingSafeEqual(scryptSync(d.password,salt,64),Buffer.from(key,'hex')),'Sign-in failed.')","check(verifyAdmin(d.password),'Sign-in failed.')")
core=must(core,'export async function handle','async function handle');core=must(core,'export function serial','function serial')
core=core.replaceAll('turnConfig()','turnConfig(env)').replaceAll("from './","from '../../lib/").replace("from '../../lib/conference.mjs'","from './conference.mjs'")
core+='\nreturn {serial,handle}\n}\n'
write('cloudflare/generated/core.mjs',core)
let conference=src('lib/conference.mjs')
conference=must(conference,'const cleaner=setInterval(()=>expire(Date.now()),5000)\ncleaner.unref?.()','// Expiration is checked on each room authorization; no global timer in Workers.')
conference=conference.replace("from './flow.mjs'","from '../../lib/flow.mjs'")
write('cloudflare/generated/conference.mjs',conference)
cpSync(createRequire(import.meta.url).resolve('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),'cloudflare/site/inter.woff2')
const tailwindCli=createRequire(import.meta.url).resolve('tailwindcss/lib/cli.js')
execFileSync(process.execPath,[tailwindCli,'-i','app/tailwind.css','-o','cloudflare/generated/tailwind.css','-c','tailwind.config.cjs','--minify'],{stdio:'inherit'})
write('cloudflare/site/style.css',"@font-face{font-family:'Inter Variable';font-weight:100 900;font-display:swap;src:url('/inter.woff2') format('woff2')}"+src('app/style.css')+'\n'+src('cloudflare/generated/tailwind.css'))
console.log('Built THA static interface, bundled Tailwind stylesheet and Worker adapter.')

