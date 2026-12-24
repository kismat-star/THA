import {check} from './flow.mjs'
import {randomBytes} from 'node:crypto'
// One application process. Only short-lived encrypted packets are buffered.
const calls=new Map()
const ttl=20000
function expire(now){
 for(const [id,room] of calls){
 for(const side of ['client','founder'])if(room[side]?.until<=now)delete room[side]
 if(!room.client&&!room.founder)calls.delete(id)
 }}
const cleaner=setInterval(()=>expire(Date.now()),5000)
cleaner.unref?.()
export function closeAppointment(id){calls.delete(id)}
export function closeLogin(login){
 for(const [id,room] of calls)if(room.client?.login===login||room.founder?.login===login)calls.delete(id)
}
export function authorize(record,roles,login,d,now=Date.now()){
 expire(now)
 check(login&&record&&['booked','callBooked'].includes(record.state)&&(roles.admin||roles.ids.includes(record.id)),'This appointment is unavailable.')
 const at=record.state==='callBooked'?record.call:record.session
 check(at-now<=900000&&now-at<7200000,'Join 15 minutes before the start and up to two hours afterwards.')
 const side=roles.admin?'founder':'client'
 check(typeof d.token==='string'&&/^[a-f0-9-]{36}$/.test(d.token))
 let room=calls.get(record.id)
 if(!room||room.at!==at){
 room={at,key:randomBytes(32).toString('hex')}
 calls.set(record.id,room)
 }
 const seat=room[side]
 check(!seat||seat.login===login&&seat.token===d.token,'This seat is already occupied. Close the other tab and wait 20 seconds.')
 room[side]={login,token:d.token,until:now+ttl,checked:now,seq:0,packets:[]}
 return {side,secret:room.key}
}
export function needsCheck(d,login,now){
 const room=calls.get(d.id)
 const seat=[room?.founder,room?.client].find(s=>s&&s.login===login&&s.token===d.token)
 check(seat&&seat.until>now&&now<room.at+7200000,'Session ended. Rejoin through your appointment.')
 return now-seat.checked>=8000
}
export function exchangeMedia(d,login,now=Date.now(),verified=false){
 const room=calls.get(d.id)
 const side=room?.founder?.login===login&&room.founder.token===d.token?'founder':'client'
 const self=room?.[side],other=room?.[side==='founder'?'client':'founder']
 check(self&&self.login===login&&self.token===d.token&&self.until>now&&now<room.at+7200000,'Session ended. Rejoin through your appointment.')
 if(d.leave){calls.delete(d.id);return {packets:[]}}
 if(verified)self.checked=now
 check(now-self.checked<9000)
 check(Number.isSafeInteger(d.counter)&&d.counter>self.seq&&Number.isSafeInteger(d.after)&&d.after>=0&&typeof d.data==='string'&&d.data.length<180000)
 self.seq=d.counter;self.until=now+ttl
 self.packets.push({participant:d.token,counter:d.counter,data:d.data})
 if(self.packets.length>8)self.packets.shift()
 return {packets:other&&other.until>now?other.packets.filter(p=>p.counter>d.after):[]}
}
