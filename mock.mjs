global.fetch=async (url,{body})=>{
 const ok=response=>({ok:true,json:async()=>({response})})
 if(url instanceof URL){
   const f=body.get('file')
   if(f?.type==='image/png'&&f.name==='image.png'&&url.hostname==='pu.vk.com'&&!body.has('access_token'))return {ok:true,json:async()=>({file:'uploaded'})}
   if(url.hostname!=='pu.vk.com'||body.has('access_token')||f.type!=='application/pdf'||!((await f.text()).startsWith('%PDF-')))throw Error()
   return {ok:true,json:async()=>({file:'uploaded'})}
 }
 if(body.get('access_token')!=='mock')throw Error()
 const method=url.split('/').pop()
 if(method==='users.get')return ok([{id:1}])
 if(method==='account.getAppPermissions')return ok(135168)
 if(method==='docs.getMessagesUploadServer'&&(!body.has('type')||body.get('type')==='doc'))return ok({upload_url:'https://pu.vk.com/test'})
 if(method==='docs.save'&&body.get('file')==='uploaded')return ok({type:'doc',doc:{id:5,owner_id:1,access_key:'test'}})
 if(method==='messages.send'){
   if(body.has('files')||body.has('thread_id')||body.has('confirmed')||body.has('extra'))throw Error()
   if(body.get('attachment')==='doc1_5_test')return ok(901)
   if(body.get('attachment')==='photo1_2')return ok(902)
   if(body.get('sticker_id')==='11')return ok(903)
   return ok(123)
 }
 if(method==='messages.search'&&body.get('q')==='error')return {ok:true,json:async()=>({error:{error_code:15,secret:'mock'}})}
 return ok({method})
}
