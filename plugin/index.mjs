import {listenForPanel} from './credentials.mjs'
import {usage,action} from './account.mjs'

const api = 'https://chat.ecnu.edu.cn/open/api/v1'
const model = id => ({id, name:id, tool_call:true})

async function signedFetch(key,input,init={}) {
  const request = input instanceof Request ? input : null
  const url = new URL(request?.url ?? input)
  const base = new URL(api)
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname+'/'))
    throw Error('Unexpected ECNU endpoint')
  const headers = new Headers(init.headers ?? request?.headers)
  headers.set('authorization','Bearer '+key)
  headers.delete('cookie')
  headers.delete('x-api-key')
  return fetch(input,{...init,headers,redirect:'error'})
}

export const EcnuPlugin = async ({directory}={}) => {
  listenForPanel(directory)
  return hooks()
}

const hooks = () => ({
  config: async cfg => {
    cfg.provider ??= {}
    cfg.provider.ecnu = {
      name:'ECNU', npm:'@ai-sdk/openai-compatible', api,
      models:{'ecnu-max':model('ecnu-max')}
    }
  },
  auth:{
    provider:'ecnu', maxConcurrency:3,
    methods:[{type:'api',label:'ChatECNU API Key',placeholder:'sk-…'}],
    async loader(getAuth) {
      const auth = await getAuth()
      if (auth?.type !== 'api' || !auth.key) return {}
      return {baseURL:api,fetch:(input,init)=>signedFetch(auth.key,input,init)}
    },
    usage, action
  },
  provider:{
    id:'ecnu',
    async models(provider,{auth,signal}={}) {
      if (auth?.type !== 'api' || !auth.key) return provider.models
      const res = await signedFetch(auth.key,api+'/models',{signal:signal ?? AbortSignal.timeout(10000)})
      if (!res.ok) throw Error('ChatECNU models HTTP '+res.status)
      // 排除向量、音频等使用其他协议的模型。
      const ids = (await res.json()).data.map(m=>m.id).filter(id=>/^ecnu-(max|plus|decision|music)$/.test(id))
      if (!ids.length) throw Error('No supported ECNU models')
      return Object.fromEntries(ids.map(id=>[id,model(id)]))
    }
  }
})
