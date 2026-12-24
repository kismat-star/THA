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
 return <div ref={container} dangerouslySetInnerHTML={{__html:shell}} />
}
