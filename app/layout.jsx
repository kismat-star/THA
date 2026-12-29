import '@fontsource-variable/inter/latin.css'
import './style.css'
import './tailwind.css'
export const metadata={title:'The Human Architecture Framework™ | Prof. Dr. Bhumi Sarvaiya',description:'Private consulting for parents, professionals and scholars.',robots:{index:process.env.THA_INDEX==='enabled',follow:process.env.THA_INDEX==='enabled'}}
export default function Layout({children}){return <html lang="en"><body>{children}</body></html>}
