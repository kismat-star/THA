import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {shell} from './shell.mjs'
const css=read('app/style.css','utf8')
const flow=read('lib/journey.mjs','utf8').replaceAll('export ','')+'\n'+read('lib/client-content.mjs','utf8').replaceAll('export ','')+'\n'+read('lib/practice.mjs','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')+'\n'+read('lib/flow.mjs','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
const ui=read('practice-ui.mjs','utf8').replaceAll('export ','')+'\n'+read('conference.mjs','utf8').replaceAll('export ','')+'\n'+read('room.mjs','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')+'\n'+read('ui.mjs','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
let body=shell
const assets={}
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])assets[file]='data:text/javascript;base64,'+read('public/'+file).toString('base64')
for(const n of ['THA-Workbook','Professional-Vitality-Client','Responsive-Parenting-Client','Scholar-Mindset-Client','Scholar-Mindset-Phase-1','Scholar-Pattern-Observation'])assets[n]='data:application/pdf;base64,'+read('public/'+n+'.pdf').toString('base64')
for(let k of ['brand','foundation','structure','tower','building','bridge','study','work','tools','parent','architecture-editorial','founder-placeholder']){
 const n=k+(k==='brand'?'.svg':'.webp')
 assets[k]='data:image/'+(k==='brand'?'svg+xml':'webp')+';base64,'+read('public/'+n).toString('base64')
 body=body.replaceAll('src="/'+n+'"','data-source="'+k+'"')
}
const start="if(!location.hash)history.replaceState(null,'','#home');const assets="+JSON.stringify(assets)+";document.querySelectorAll('[data-source]').forEach(el=>el.src=assets[el.dataset.source]);mount(document.querySelector('#site'),true,assets)"
write('THA-Practice.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>THA Practice</title><style>'+css+'</style></head><body><div id="site">'+body+'</div><script>'+read('public/jszip.min.js','utf8')+'</script><script>'+read('public/pdf-lib.min.js','utf8').replaceAll('</script','<\\/script')+'</script><script type="module">'+flow+'\n'+ui+'\n'+start+'</script></body></html>')
