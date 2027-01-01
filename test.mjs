import {tid} from './test-setup.mjs'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import assert from 'node:assert/strict'
const client=new Client({name:'test',version:'1'})
await client.connect(new StdioClientTransport({command:process.execPath,args:['--import','./mock.mjs','server.mjs'],env:{CODEX_HOME:process.env.CODEX_HOME,VK_ROUTER_DIR:process.env.VK_ROUTER_DIR,VK_ACCESS_TOKEN:'mock'}}))
try{
 const {tools}=await client.listTools()
 assert.equal(tools.length,14)
 const call=(name,args)=>client.callTool({name,arguments:args})
 for(const {name} of tools){
 if(['vk_send_file','vk_api','vk_upload'].includes(name))continue
 const r=await call(name,{thread_id:tid,peer_id:1,message:'test',confirmed:true,q:'test',message_ids:[1],start_message_id:1})
 assert(!r.isError,JSON.stringify(r))
 console.log(name,r.content[0].text)
 }
 assert((await call('vk_send',{thread_id:tid,peer_id:1,message:'test'})).isError)
 const err=await call('vk_search',{q:'error'})
 assert(err.isError&&!JSON.stringify(err).includes('mock'))
 const read=async(name,args)=>{
   const r=await call(name,args)
   assert(!r.isError,JSON.stringify(r))
   return JSON.parse(r.content[0].text)
 }
 assert.equal((await read('vk_methods',{})).total,518)
 assert((await read('vk_permissions',{})).scopes.includes('docs'))
 const base={thread_id:tid,peer_id:9,confirmed:true}
 const path=process.env.VK_ROUTER_DIR+'/пример.pdf'
 writeFileSync(path,'invalid')
 assert((await call('vk_send_file',{...base,files:[{path}]})).isError)
 writeFileSync(path,'%PDF-1.4\n%%EOF')
 for(const name of ['vk_send_file','vk_send']){
   const r=await read(name,{...base,files:[{path}]})
   assert.equal(r.message_id,901)
   assert.equal(r.uploaded,1)
 }
 const uploaded=await read('vk_upload',{method:'docs.getMessagesUploadServer',params:{peer_id:9},path,field:'file',confirmed:true})
 assert.equal(uploaded.uploaded.file,'uploaded')
 const imagePath=process.env.VK_ROUTER_DIR+'/image.png'
 writeFileSync(imagePath,Buffer.from('89504e470d0a1a0a','hex'))
 for(const name of ['vk_send_file','vk_send']){
   for(const kind of ['photo','doc']){
     const r=await read(name,{...base,files:[{path:imagePath,kind}],message:'caption'})
     assert.equal(r.message_id,901)
   }
 }
 const failed=await call('vk_send',{...base,files:[{path,kind:'graffiti'}],message:'caption'})
 assert(failed.isError)
 assert((await call('vk_send_file',{...base,confirmed:false,files:[{path}]})).isError)
 assert((await call('vk_upload',{method:'wall.post',path,field:'file',confirmed:true})).isError)
 assert.equal((await read('vk_send',{...base,attachments:['photo1_2']})).message_id,902)
 assert.equal((await read('vk_api',{method:'messages.send',confirmed:true,thread_id:tid,params:{peer_id:9,sticker_id:11}})).message_id,903)
 assert.equal((await read('vk_api',{method:'friends.get',confirmed:true})).method,'friends.get')
 for(const args of [{method:'friends.get',params:{access_token:'bad'}},{method:'../test'},{method:'messages.send',params:{peer_id:1}}])
   assert((await call('vk_api',{...args,confirmed:true})).isError)
 assert((await call('vk_api',{method:'wall.post'})).isError)
}finally{await client.close()}
import {routes,register,collect} from './routes.mjs'
const d=routes()
assert.equal(d.prepare('select tid from sent where peer=9 and mid=901').get().tid,tid)
d.exec('delete from peers where peer=9; delete from sent where peer=9')
assert.equal(d.prepare('select tid from sent where peer=1').get().tid,tid)
register(1,1,125,'second')
register(1,-5,130,tid)
for(let pass=0;pass<2;pass++){
 collect(1,1,[{id:128,out:0,reply_message:{id:123}},{id:127,out:0},{id:125,out:1},{id:124,out:0}].map(m=>({...m,peer_id:1})))
 collect(1,-5,[{peer_id:-5,id:131,out:0}])
}
assert.deepEqual(d.prepare('select tid from queue order by mid').all().map(r=>r.tid),[tid,'second',tid,tid])
import {writeFileSync,utimesSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const root=process.env.VK_ROUTER_DIR
const bin=root+'/codex'
writeFileSync(bin,`#!/bin/sh
echo "$@" > arguments
cat > prompt
echo '{"type":"thread.started","thread_id":"${tid}"}'
echo '{"type":"turn.completed"}'
`,{mode:0o700})
writeFileSync(root+'/session',JSON.stringify({type:'event_msg',payload:{type:'task_complete'}}))
utimesSync(root+'/session',1,1)
writeFileSync(root+'/vk.mjs',`global.fetch=async (url,{body})=>({ok:true,json:async()=>({response:url.endsWith('users.get')?[{id:1}]:url.endsWith('getLongPollServer')?{key:'test',server:'api.vk.com/test',ts:42}:url.endsWith('getConversationsById')?{items:[{peer:{id:-5},last_message_id:132},{peer:{id:1},last_message_id:128}]}:{items:[{peer_id:-5,id:132,out:0}]}})})`)
d.exec('DELETE FROM queue')
const run=()=>execFileSync(process.execPath,['--import',root+'/vk.mjs','worker.mjs','--once'],{env:{...process.env,VK_ACCESS_TOKEN:'mock',VK_CODEX_BIN:bin}})
run()
assert(readFileSync(root+'/arguments','utf8').includes('resume --skip-git-repo-check --json '+tid+' -'))
assert(readFileSync(root+'/prompt','utf8').includes('message_ids=[132]'))
assert.equal(d.prepare('select count(*) n from queue').get().n,0)
import {incoming,receive} from './longpoll.mjs'
assert.deepEqual([...incoming([[4,1,1,-5],[4,2,0,-5],[4,3,2,9],[5,4,0,9],[4,5,1,8]])],[-5,8])
const session={server:'api.vk.com/test',key:'test',ts:42}
global.fetch=async url=>{
 assert.equal(url.searchParams.get('ts'),'42')
 return {ok:true,json:async()=>({ts:43,updates:[]})}
}
assert.equal((await receive(session)).ts,43)
for(const failed of [1,2,3,4]){
 global.fetch=async()=>({ok:true,json:async()=>({failed})})
 await assert.rejects(receive(session))
}
writeFileSync(root+'/stream.mjs',`
import {appendFileSync} from 'node:fs'
let round=0
global.fetch=async (url,{body})=>{
 let data
 if(url instanceof URL){
   if(++round===4)process.exit(0)
   data={ts:42+round,updates:[[],[[4,133,1,99]],[[4,134,1,-5]]][round-1]}
 }else{
   const method=url.split('/').pop()
   appendFileSync(process.env.VK_ROUTER_DIR+'/calls',method+' '+(body.get('peer_ids')||body.get('peer_id')||'')+'\\n')
   data={response:method==='users.get'?[{id:1}]:method==='messages.getLongPollServer'?{key:'test',server:'api.vk.com/test',ts:42}:method==='messages.getConversationsById'?{items:[{peer:{id:1},last_message_id:128},{peer:{id:-5},last_message_id:round===3?134:132}]}:{items:[{id:134,out:0,peer_id:-5}]}}
 }
 return {ok:true,json:async()=>data}
}`)
execFileSync(process.execPath,['--import',root+'/stream.mjs','worker.mjs'],{timeout:10000,env:{...process.env,VK_ACCESS_TOKEN:'mock',VK_CODEX_BIN:bin}})
const calls=readFileSync(root+'/calls','utf8').trim().split('\n')
assert.equal(calls.length,5)
assert.deepEqual(calls.slice(-2),['messages.getConversationsById -5','messages.getHistory -5'])
assert(readFileSync(root+'/prompt','utf8').includes('message_ids=[134]'))
// Two conversations, one Codex thread. Verify isolated wake-ups and context.
register(1,1,135,tid)
d.exec("INSERT INTO labels VALUES(1,1,'Contact'),(1,-5,'Community')")
collect(1,1,[{peer_id:1,id:136,out:0}])
collect(1,-5,[{peer_id:-5,id:137,out:0}])
for(const [label,peer,reply,original,other] of [['Contact',1,136,135,'Community'],['Community',-5,137,130,'Contact']]){
 run()
 const prompt=readFileSync(root+'/prompt','utf8')
 assert(prompt.includes(label+' (peer_id='+peer+')'))
 assert(!prompt.includes(other))
 assert.deepEqual([...prompt.matchAll(/message_ids=(\[[\d,]+\])/g)].map(m=>JSON.parse(m[1])),[[reply],[original]])
}
// A desktop thread has an exclusive writer. Never start another turn on conflict.
writeFileSync(bin,`#!/bin/sh
if [ "$1" = exec ]; then
 cat > original
 echo "Error: thread ${tid} already has an active writer" >&2
 exit 1
fi
[ "$1" = queue ] && [ "$2" = --thread ] && [ "$3" = "${tid}" ] && [ "$4" = --message ] || exit 2
printf '%s' "$5" > queued
echo "Queued message test for thread $3."
`,{mode:0o700})
collect(1,-5,[{peer_id:-5,id:138,out:0},{peer_id:-5,id:139,out:0}])
run()
const queued=readFileSync(root+'/queued','utf8')
assert.equal(queued,readFileSync(root+'/original','utf8'))
assert(queued.includes('message_ids=[138,139]'))
assert.equal(d.prepare('select count(*) n from queue').get().n,0)
writeFileSync(bin,`#!/bin/sh
if [ "$1" = exec ]; then
 cat >/dev/null
 echo "Error: thread ${tid} already has an active writer" >&2
 exit 1
fi
exit 2
`,{mode:0o700})
collect(1,-5,[{peer_id:-5,id:140,out:0}])
run()
assert.equal(d.prepare('select attempts from queue where mid=140').get().attempts,1)
