import {notFound} from 'next/navigation'
import Home from '../page'
import {programmes} from '../../lib/flow.mjs'
const entries={
 admin:['admin','Founder workspace','Private founder workspace'],
 portal:['resume','Client portal','Client journey and session booking'],
 about:['founder','About Prof. Dr. Bhumi Sarvaiya','Meet the founder and learn how illustrated exercises guide private consultations.'],
 programmes:['programmes','Consulting programmes','Find support for family routines, working life or studying.'],
 framework:['framework','The framework','Explore your responses to everyday situations.'],
 'how-it-works':['approach','How consultations work','Compare direct enrolment with a private Clarity Call.'],
 contact:['contact','Contact the practice','Discuss your programme enquiry with the practice.'],
 ...Object.fromEntries(programmes.map(c=>[c.name.toLowerCase().replaceAll(' ','-'),['journey/'+c.id,c.name,c.focus]]))
}
export const dynamicParams=false
export function generateStaticParams(){return Object.keys(entries).map(section=>({section}))}
export async function generateMetadata({params}){
 const {section}=await params
 if(!Object.hasOwn(entries,section))notFound()
 const [,title,description]=entries[section]
 return {title:title+' | The Human Architecture Framework',description,alternates:process.env.THA_ORIGIN?{canonical:process.env.THA_ORIGIN+'/'+section}:undefined}
}
export default async function Section({params}){
 const {section}=await params
 if(!Object.hasOwn(entries,section))notFound()
 const [route,title,description]=entries[section]
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({'@context':'https://schema.org','@type':route.startsWith('journey/')?'Service':'WebPage',name:title,description})}}/><Home initialRoute={route}/></>
}
