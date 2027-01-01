import {DatabaseSync} from 'node:sqlite'
import {homedir} from 'node:os'
import {mkdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
const home=process.env.CODEX_HOME||join(homedir(),'.codex')
let db
export function thread(id){
 if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) throw Error('Неверный UUID')
 const state=new DatabaseSync(join(home,'state_5.sqlite'),{readOnly:true})
 try{
 const row=state.prepare('SELECT cwd,rollout_path FROM threads WHERE id=? AND archived=0').get(id)
 if(!row||!existsSync(row.cwd)||!existsSync(row.rollout_path)) throw Error('Чат Codex недоступен. Проверь CODEX_THREAD_ID.')
 return row
 }finally{state.close()}
}
export function routes(){
 if(db)return db
 const dir=process.env.VK_ROUTER_DIR||join(homedir(),'Library/Application Support/vk-personal-mcp')
 mkdirSync(dir,{recursive:true,mode:0o700})
 const d=new DatabaseSync(join(dir,'routes.sqlite'))
 d.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS sent(owner INTEGER,peer INTEGER,mid INTEGER,tid TEXT,PRIMARY KEY(owner,peer,mid));
 CREATE TABLE IF NOT EXISTS peers(owner INTEGER,peer INTEGER,cursor INTEGER,PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS queue(owner INTEGER,peer INTEGER,mid INTEGER,tid TEXT,retry INTEGER DEFAULT 0, attempts INTEGER DEFAULT 0,PRIMARY KEY(owner,peer,mid));
 CREATE TABLE IF NOT EXISTS labels(owner INTEGER,peer INTEGER,label TEXT,PRIMARY KEY(owner,peer));
 CREATE TABLE IF NOT EXISTS health(id INTEGER PRIMARY KEY,stamp INTEGER,status TEXT);`)
 return db=d
}
function transaction(fn){
 const d=routes()
 d.exec('BEGIN IMMEDIATE')
 try{fn(d);d.exec('COMMIT')}catch(e){d.exec('ROLLBACK');throw e}
}
export function register(owner,peer,mid,tid){
 if(!Number.isSafeInteger(mid)||mid<=0)throw Error('message_id')
 transaction(d=>{
 d.prepare('INSERT OR IGNORE INTO sent VALUES(?,?,?,?)').run(owner,peer,mid,tid)
 d.prepare('INSERT OR IGNORE INTO peers VALUES(?,?,?)').run(owner,peer,mid)
 })
}
export function collect(owner,peer,items){
 transaction(d=>{
 const {cursor}=d.prepare('SELECT cursor FROM peers WHERE owner=? AND peer=?').get(owner,peer)
 let last=cursor
 for(const m of items){
 if(m.peer_id!==peer||!Number.isSafeInteger(m.id)||m.id<=cursor)continue
 last=Math.max(last,m.id)
 if(m.out!==0||m.from_id===owner)continue
 const target=d.prepare('SELECT tid FROM sent WHERE owner=? AND peer=? AND mid<? ORDER BY (mid=?) DESC,mid DESC LIMIT 1').get(owner,peer,m.id,m.reply_message?.id||0)
 if(target)d.prepare('INSERT OR IGNORE INTO queue(owner,peer,mid,tid) VALUES(?,?,?,?)').run(owner,peer,m.id,target.tid)
 }
 d.prepare('UPDATE peers SET cursor=? WHERE owner=? AND peer=?').run(last,owner,peer)
 })
}
export function info(){
 const d=routes()
 return {...d.prepare('SELECT * FROM health').get(),...d.prepare('SELECT count(*) AS dialogs FROM peers').get(),...d.prepare('SELECT count(*) AS pending FROM queue').get()}
}
