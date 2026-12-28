'use client'
import {useEffect,useRef} from 'react'
import {mount} from '../ui.mjs'
import {shell} from '../shell.mjs'
export default function Home({initialRoute}){
 const container=useRef(null)
 useEffect(()=>{
 if(initialRoute&&!location.hash)history.replaceState(null,'','#'+initialRoute)
 return mount(container.current)
 },[initialRoute])
 return <><div ref={container} data-booting="" dangerouslySetInnerHTML={{__html:shell}} /><div id="tha-boot" role="status" aria-live="polite"><p>Loading The Human Architecture Framework…</p><noscript>Enable JavaScript to view the website.</noscript></div></>
}
