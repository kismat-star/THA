import {serial} from '../../lib/server.mjs'
import {NextResponse} from 'next/server'
export const runtime='nodejs'
export async function POST(req){
 const origin=process.env.THA_ORIGIN
 if(!origin||req.headers.get('origin')!==origin||!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:403})
 try{
 const raw=await req.text()
 if(raw.length>12050000)return new Response(null,{status:413})
 const {action,data}=JSON.parse(raw)
 if(raw.length>(action==='media'?181000:30000)&&action!=='material')return new Response(null,{status:413})
 const {result,newCookie}=await serial(action,data||{},req.cookies.get('tha')?.value)
 const response=NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}})
 if(newCookie!==undefined)response.cookies.set('tha',newCookie,{httpOnly:true,sameSite:'lax',secure:origin.startsWith('https:'),path:'/',maxAge:newCookie?86400:0})
 return response
 }catch(e){
 const known=[
 'Enter the private staging access code.', 'Enter a client email address.', 'Invalid or expired verification code.', 'Request a new email code.', 'Sign-in failed.', 'Wait before requesting another code.', 'Sign in with your client email first.', 'Email verification is unavailable. Please contact the founder.',
 'Test checkout is unavailable. Ask the founder to configure Razorpay test credentials. No charge was made.',
 'The founder must confirm your fee first.',
 'Release the hold and select the slot again.',
 'Payment provider could not complete the request. Check the account before retrying.',
 'Payment has not been verified yet.'
 ]
 const message=known.includes(e.message)||e.stack?.includes('at check ')||e.stack?.includes('at check(')?e.message:'Request unavailable. Check the configuration or refresh your view.'
 return NextResponse.json({error:message},{status:400})
 }
}
