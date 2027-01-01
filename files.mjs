import {openAsBlob} from 'node:fs'
import {lstat} from 'node:fs/promises'
import {basename,isAbsolute,extname} from 'node:path'
import {api} from './vk.mjs'

export async function prepare({path,kind='doc'}){
 if(!isAbsolute(path))throw Error('Укажите абсолютный путь к локальному файлу.')
 const stat=await lstat(path).catch(()=>null)
 if(!stat?.isFile()||!stat.size)throw Error('Файл недоступен, пуст или является ссылкой.')
 const name=basename(path)
 if(/[\r\n]/.test(name))throw Error('Недопустимое имя файла.')
 const ext=extname(name).toLowerCase()
 const type=({'.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.ogg':'audio/ogg'})[ext]||'application/octet-stream'
 const blob=await openAsBlob(path,{type})
 if(ext==='.pdf'&&!(await blob.slice(0,1024).text()).includes('%PDF-'))throw Error('Не найден заголовок PDF.')
 return {name,blob,kind}
}
async function multipart(url,field,{blob,name}){
 try{
   const target=new URL(url)
   if(target.protocol!=='https:'||target.username||target.password||target.port||
     !/(^|\.)(vk\.com|vk\.ru|vkuserlive\.net|userapi\.com|vk-cdn\.net)$/.test(target.hostname))throw Error()
   const form=new FormData()
   form.append(field,blob,name)
   const response=await fetch(target,{method:'POST',body:form,redirect:'error',signal:AbortSignal.timeout(180000)})
   if(!response.ok)throw Error()
   const data=await response.json()
   if(data.error)throw Error()
   return data
 }catch{throw Error('Загрузка файла в ВК не удалась. Проверьте формат, размер и доступ к файлу.')}
}
export async function upload(file,peer_id,key){
 const type=file.kind==='photo'?'doc':file.kind
 const {upload_url}=await api('docs.getMessagesUploadServer',{peer_id,type},key)
 const data=await multipart(upload_url,'file',file)
 if(!data.file)throw Error('ВК не принял документ.')
 const saved=await api('docs.save',{file:data.file,title:file.name},key)
 const obj=saved[type]||saved[0]
 if(!obj?.owner_id||!obj.id)throw Error('ВК не вернул идентификатор вложения.')
 return 'doc'+obj.owner_id+'_'+obj.id+(obj.access_key?'_'+obj.access_key:'')
}

// For upload workflows which need a separate save call (albums, video, wall).
export async function uploadMedia(method,params,field,path){
 const file=await prepare({path})
 const ticket=await api(method,params)
 const url=typeof ticket==='string'?ticket:ticket.upload_url
 if(!url)throw Error('ВК не вернул адрес загрузки.')
 const uploaded=await multipart(url,field,file)
 const result={uploaded}
 if(ticket.video_id)result.video_id=ticket.video_id
 if(ticket.owner_id)result.owner_id=ticket.owner_id
 if(ticket.access_key)result.access_key=ticket.access_key
 return result
}
