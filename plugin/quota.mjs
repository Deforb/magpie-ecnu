export const origin='https://aiconsole.ecnu.edu.cn'
export const dashboard=origin+'/#/usage-dashboard'
const account=origin+'/ecnu/key/userkey'

async function result(client,url) {
  const r=await client.get(url,{timeout:9000,maxRedirects:0,headers:{Accept:'application/json','Cache-Control':'no-cache'}})
  const code=r.status()
  if ([301,302,303,307,308,401,403].includes(code)) throw Error('login')
  if (!r.ok()) throw Error('network')
  if (r.headers()['content-type']?.includes('text/html')) throw Error('login')
  return (await r.json())?.result
}

export async function readQuota(client) {
  const day=new Date(Date.now()+28800000).toISOString().slice(0,10)
  const query=new URLSearchParams({page:1,page_size:1,start:day,end:day,group_by:'credential'})
  const [user,usage]=await Promise.all([result(client,account),result(client,account+'/usage?'+query)])
  const limit=user?.rate_limit?.['168hour']
  const w=usage?.rate_limit_usage?.['168hour']
  if (!Number.isFinite(limit)||limit<=0||!Number.isFinite(w?.credits)||w.credits<0||
      !(Date.parse(w.expiresAt)>Date.now())) throw Error('format')
  if (user.user && usage.user && String(user.user)!==String(usage.user)) throw Error('format')
  return {limit,used:w.credits,reset:new Date(w.expiresAt).toISOString(),time:Date.now()}
}

export function scopedState(cookies) {
  const host=new URL(origin).hostname
  return {origins:[],cookies:cookies.filter(c=>[host,'.'+host,'.ecnu.edu.cn'].includes(c.domain))
    .map(c=>({...c,domain:host,secure:true}))}
}

export async function querySession(state) {
  const {request}=await import('playwright-core')
  const client=await request.newContext({storageState:state})
  try {
    const quota=await readQuota(client)
    const next=scopedState((await client.storageState()).cookies)
    return {quota,next}
  } finally {await client.dispose()}
}
