global.fetch=async (url,{body})=>{
 if(body.get('access_token')!=='mock')throw Error()
 const method=url.split('/').pop()
 return {ok:true,json:async()=>method==='messages.search' && body.get('q')==='error'?{error:{error_code:15,secret:'mock'}}:{response:method==='users.get'?[{id:1}]:method==='messages.send'?123:{method}}}
}
