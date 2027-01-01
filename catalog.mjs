import methods from './methods.json' with {type:'json'}
import {api} from './vk.mjs'

export function lookup({query='',offset=0,count=50}){
 const names=Object.keys(methods).filter(name=>name.toLowerCase().includes(query.toLowerCase()))
 if(Object.hasOwn(methods,query))return {method:query,parameters:methods[query],requiredPrefix:'!'}
 return {total:names.length,methods:names.slice(offset,offset+count)}
}
export function encode(method,params){
 if(!Object.hasOwn(methods,method))throw Error('Метод не найден в пользовательской схеме VK 5.199. Проверь vk_methods.')
 const result=Object.create(null)
 for(const [k,v] of Object.entries(params)){
   if(!Object.hasOwn(methods[method],k)||['access_token','v','client_secret'].includes(k))
     throw Error('Недопустимый параметр. Проверь vk_methods для '+method)
   if(Array.isArray(v)&&v.every(item=>typeof item!=='object'))result[k]=v.join(',')
   else if(typeof v==='object')result[k]=JSON.stringify(v)
   else result[k]=typeof v==='boolean'?Number(v):v
 }
 return result
}
export async function permissions(){
 const mask=await api('account.getAppPermissions')
 const bits={1:'notify',2:'friends',4:'photos',8:'audio',16:'video',128:'pages',1024:'status',2048:'notes',4096:'messages',8192:'wall',32768:'ads',65536:'offline',131072:'docs',262144:'groups',1048576:'stats',4194304:'notifications',134217728:'market'}
 const enabled=Object.keys(bits).filter(bit=>mask&bit)
 return {mask,scopes:enabled.map(bit=>bits[bit]),other_bits:mask-enabled.reduce((n,k)=>n+Number(k),0)}
}
