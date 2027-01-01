import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
const root=mkdtempSync(tmpdir()+'/vk-test-')
process.env.CODEX_HOME=process.env.VK_ROUTER_DIR=root
process.on('exit',()=>rmSync(root,{recursive:true,force:true}))
const state=new DatabaseSync(root+'/state_5.sqlite')
export const tid='12345678-1234-4123-8123-123456789abc'
writeFileSync(root+'/session','')
state.exec("CREATE TABLE threads(id TEXT,cwd TEXT,rollout_path TEXT,archived INTEGER)")
state.prepare('INSERT INTO threads VALUES(?,?,?,0)').run(tid,root,root+'/session')
state.close()
