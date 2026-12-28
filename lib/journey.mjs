export const phases=[
 ['Observe','Site Survey'],['Understand','Foundation Mapping'],['Restructure','Cognitive Reconfiguration'],
 ['Load-Test','Stress-Test & Response Conditioning'],['Strengthen','Structural Reinforcement'],
 ['Build','Personal Blueprint'],['Integrate','Architectural Integration']
]
export const phaseOf=r=>Math.min(7,Math.max(1,Number(r?.phase)||1))
export const phaseMinutes=(course,phase)=>phase===1?90:phase===7?30:course==='parent'?75:50
export const phaseComplete=r=>r?.phaseHistory?.length||(r?.simple&&r.state==='done'&&!r.phase?1:0)
export const integrationDate=r=>r?.journeyStart?r.journeyStart+118*86400000:0
export const phaseToolkit=(r)=>r?.course?.id==='study'&&phaseOf(r)===1?'Scholar-Mindset-Phase-1':null
export const materialReleased=(m,r)=>!m.phase||r.simple&&(phaseOf(r)>=m.phase)&&(m.release!=='after'||phaseComplete(r)>=m.phase)
export const phaseResources=r=>{
 const n=phaseComplete(r)
 const items=[]
 if(r.course.id==='study'&&n>=1)items.push({key:'Scholar-Pattern-Observation',name:'Pattern Observation Tool - Phase 1, post-session'})
 if(n>=5&&(r.course.id==='study'||r.course.id==='parent'))items.push({name:r.course.id==='study'?'Academic Performance Companion':'Healthy Habits Companion',pending:true})
 if(n>=6&&r.course.id==='parent')items.push({name:'Our Golden Wins Journal',pending:true})
 return items
}
