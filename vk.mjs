import {execFileSync} from 'node:child_process'
function token(){
  if(process.env.VK_ACCESS_TOKEN) return process.env.VK_ACCESS_TOKEN
  try {
    return execFileSync('/usr/bin/security',['find-generic-password','-s','vk-personal-mcp','-a','personal','-w'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
  } catch {throw Error('Нет доступа к токену. Откройте Вход.command и разрешите чтение из Связки ключей.')}
}
async function api(method,params={},key=token()){
  let data
  try{
    const response=await fetch('https://api.vk.com/method/'+method,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      body:new URLSearchParams({...params,v:'5.199',access_token:key})
    })
    if(!response.ok) throw Error()
    data=await response.json()
  } catch {throw Error('Нет ответа VK API. Перед повтором отправки проверьте историю.')}
  const code=data?.error?.error_code
  if(code || data?.response==null) throw Error('VK '+Number(code)+' — '+({
    5:'Проверьте срок действия пользовательского токена.',6:'Слишком много запросов.',7:'Недостаточно прав для этого метода.',15:'Доступ запрещён. Проверьте права приложения и токена.',901:'Получатель ограничил приём сообщений.'
  }[code]||'Запрос отклонён.'))
  return data.response
}
export {api,token}
