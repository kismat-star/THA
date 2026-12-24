import {check} from './flow.mjs'
const rooms=new Map()
export function signal(roles,record,d,now=Date.now()){
 check(record&&['booked','callBooked'].includes(record.state)&&(roles.admin||roles.ids.includes(record.id)),'This session is unavailable.')
 const at=record.state==='booked'?record.session:record.call
 check(at-now<=15*60000&&now-at<120*60000,'Join from 15 minutes before the appointment until two hours after its start.')
 const side=roles.admin?'founder':'client',other=roles.admin?'client':'founder'
 const key=record.id+'-'+at
 for(const [k,v] of rooms){
  for(const role of ['client','founder'])if(v[role]?.until<=now)delete v[role]
  if(!v.client&&!v.founder)rooms.delete(k)
 }
 const room=rooms.get(key)||{}
 check(typeof d.token==='string'&&/^[a-f0-9-]{36}$/.test(d.token))
 const self=room[side],peer=room[other]
 if(d.leave){if(self?.token===d.token)delete room[side];return {}}
 check(!self||self.token===d.token,'Another tab is already in this session. Close it and wait 25 seconds.')
 const entry=room[side]=self||{token:d.token}
 entry.until=now+25000
 if(d.sdp){
  check(typeof d.sdp==='string'&&d.sdp.startsWith('v=0')&&d.sdp.length<25000)
  if(roles.admin)check(peer&&d.reply===peer.token)
  entry.sdp=d.sdp;entry.reply=roles.admin?d.reply:null
 }
 rooms.set(key,room)
 const result={side,peer:peer?.token,sdp:peer&&(roles.admin||peer.reply===d.token)?peer.sdp:null}
 if(d.start)result.iceServers=JSON.parse(process.env.THA_ICE_SERVERS||'[]')
 return result
}
