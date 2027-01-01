export async function receive({server,key,ts}){
 const url=new URL(server.startsWith('https://')?server:'https://'+server)
 if(url.protocol!=='https:'||!/(^|\.)vk\.(com|ru)$/.test(url.hostname)||url.username||url.password||url.port)throw Error('Invalid VK host')
 for(const [name,value] of Object.entries({act:'a_check',key,ts,wait:25,mode:2,version:3}))
   url.searchParams.set(name,value)
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(40000)})
 if(!res.ok)throw Error('Long Poll HTTP error')
 const packet=await res.json()
 if(packet.failed||!packet.ts||!Array.isArray(packet.updates))throw Error('Long Poll resync required')
 return packet
}

// User Long Poll v3: type, global message ID, flags, peer ID.
export function incoming(updates){
 const peers=new Set()
 for(const [type,,flags,peer] of updates){
   if(type===4 && !(flags&2) && Number.isSafeInteger(peer))peers.add(peer)
 }
 return peers
}
