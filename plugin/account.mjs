import {showKey} from './credentials.mjs'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {rm} from 'node:fs/promises'
import {read,save,cacheFile,statusFile,loadSession,storeSession} from './store.mjs'
import {querySession} from './quota.mjs'

const actions=[
  {id:'login',label:'登录华师大'},
  {id:'refresh',label:'刷新额度'},
  {id:'credentials',label:'查看 API Key'}
]
const failures={
  login:'请点击「登录华师大」完成统一认证',
  format:'未读取到有效的 7 天额度，请核对学校看板',
  protect:'Windows 无法打开本机会话，请重新登录',
  network:'学校接口暂时不可用，请稍后刷新',
  waiting:'请在独立窗口完成学校统一登录',
  closed:'登录已取消，请重新登录',
  timeout:'登录已超时，请重新登录',
  failed:'登录窗口未能完成认证，请检查 Edge 和网络'
}
const active=s=>['opening','waiting'].includes(s?.state)&&Date.now()-s.started<120000
const valid=q=>Number.isFinite(q?.used)&&q.used>=0&&Number.isFinite(q.limit)&&q.limit>0&&Date.parse(q.reset)>Date.now()&&q.time<=Date.now()+1000

export function card(q) {
  if (!valid(q)) throw Error('format')
  const {limit,used,reset}=q
  return {
    balance:'剩余 '+Number(Math.max(0,limit-used).toFixed(4))+' / '+limit+' credits',
    windows:[{name:'7天',amount:used,limit,unit:'credits',used:100*used/limit,
      resetsAt:reset,span:604800}],actions
  }
}

async function fetchReading() {
  const state=await loadSession()
  const {quota,next}=await querySession(state)
  if (JSON.stringify(next)!==JSON.stringify(state) && next.cookies.length) await storeSession(next)
  await save(cacheFile,quota)
  return quota
}

let pending
export async function usage(_auth,_provider,options={}) {
  try {
    const cached=await read(cacheFile)
    if (!options.asked && valid(cached) && Date.now()-cached.time<300000) return card(cached)
    pending ??= fetchReading().finally(()=>{pending=null})
    return card(await pending)
  } catch(e) {
    const state=await read(statusFile).catch(()=>null)
    let error=failures[e.message]??failures.network
    if (e.message==='login') {
      await rm(cacheFile,{force:true}).catch(()=>{})
      if (active(state)) error=failures.waiting
      else if (state?.state && failures[state.state]) error=failures[state.state]
      else if (state?.state==='ok') error='学校会话已过期，请重新登录'
    }
    return {error,windows:[],actions,signIn:'kept'}
  }
}

export async function action(getAuth,_provider,{id}) {
  if (id==='credentials') return showKey(getAuth)
  if (id==='refresh') {
    const result=await usage(null,null,{asked:true})
    return {message:result.error??result.balance}
  }
  if (id!=='login') throw Error('未知操作')
  if (active(await read(statusFile))) return {message:failures.waiting}
  const dir=fileURLToPath(new URL('.',import.meta.url))
  const node=(await read(join(dir,'runtime.json')))?.node || 'node.exe'
  const started=Date.now()
  await save(statusFile,{state:'opening',started})
  try {
    // 等待认证进程返回，确保 CLI 不会提前回收仍在登录的子进程。
    const code=await new Promise((resolve,reject)=>{
      const child=spawn(node,[join(dir,'login.mjs')],{cwd:dir,windowsHide:true,stdio:'ignore',timeout:112000})
      child.once('error',reject)
      child.once('close',resolve)
    })
    const status=await read(statusFile)
    if (code===0 && status?.state==='ok') return {message:'已登录华师大，已更新额度'}
    if (active(status)) throw Error('failed')
    return {message:failures[status?.state]??failures.failed}
  } catch {
    await save(statusFile,{state:'failed',started})
    throw Error(failures.failed)
  }
}
