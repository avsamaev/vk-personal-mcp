import {tid} from './test-setup.mjs'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import assert from 'node:assert/strict'
const client=new Client({name:'test',version:'1'})
await client.connect(new StdioClientTransport({command:process.execPath,args:['--import','./mock.mjs','server.mjs'],env:{CODEX_HOME:process.env.CODEX_HOME,VK_ROUTER_DIR:process.env.VK_ROUTER_DIR,VK_ACCESS_TOKEN:'mock'}}))
try{
 const {tools}=await client.listTools()
 assert.equal(tools.length,9)
 const call=(name,args)=>client.callTool({name,arguments:args})
 for(const {name} of tools){
 const r=await call(name,{thread_id:tid,peer_id:1,message:'test',confirmed:true,q:'test',message_ids:[1],start_message_id:1})
 assert(!r.isError,JSON.stringify(r))
 console.log(name,r.content[0].text)
 }
 assert((await call('vk_send',{thread_id:tid,peer_id:1,message:'test'})).isError)
 const err=await call('vk_search',{q:'error'})
 assert(err.isError&&!JSON.stringify(err).includes('mock'))
}finally{await client.close()}
import {routes,register,collect} from './routes.mjs'
const d=routes()
assert.equal(d.prepare('select tid from sent').get().tid,tid)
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
writeFileSync(root+'/vk.mjs',`global.fetch=async (url,{body})=>({ok:true,json:async()=>({response:url.endsWith('users.get')?[{id:1}]:url.endsWith('getConversationsById')?{items:[{peer:{id:-5},last_message_id:132},{peer:{id:1},last_message_id:128}]}:{items:[{peer_id:-5,id:132,out:0}]}})})`)
d.exec('DELETE FROM queue')
const run=()=>execFileSync(process.execPath,['--import',root+'/vk.mjs','worker.mjs','--once'],{env:{...process.env,VK_ACCESS_TOKEN:'mock',VK_CODEX_BIN:bin}})
run()
assert(readFileSync(root+'/arguments','utf8').includes('resume --skip-git-repo-check --json '+tid+' -'))
assert(readFileSync(root+'/prompt','utf8').includes('message_ids=[132]'))
assert.equal(d.prepare('select count(*) n from queue').get().n,0)
