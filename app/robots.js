export default function robots(){
 const live=process.env.THA_INDEX==='enabled'&&process.env.THA_ORIGIN
 return {rules:{userAgent:'*',disallow:live?['/api']:['/']},sitemap:live?process.env.THA_ORIGIN+'/sitemap.xml':undefined}
}
