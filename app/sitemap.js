export default function sitemap(){
 const base=process.env.THA_ORIGIN
 if(!base||process.env.THA_INDEX!=='enabled')return []
 return ['','about','framework','programmes','how-it-works','contact','responsive-parenting','professional-vitality','scholar-mindset'].map(slug=>({url:base+'/'+slug}))
}
