import test from 'node:test'
import assert from 'node:assert/strict'
import {readQuota,scopedState,origin} from './plugin/quota.mjs'

test('账户上限自动变化，明细及密钥不进入缓存',async()=>{
  let limit
  const reset=new Date(Date.now()+86400000).toISOString()
  const client={get:async(url,opts)=>{
    assert.equal(opts.maxRedirects,0)
    assert.equal(new URL(url).origin,origin)
    const result=url.endsWith('/userkey') ?
      {key:'private',rate_limit:{'168hour':limit}} :
      {rate_limit_usage:{'168hour':{credits:125,expiresAt:reset}}}
    return {status:()=>200,ok:()=>true,headers:()=>({}),json:async()=>({result})}
  }}
  for(limit of [15000,48000]) {
    const {time,...q}=await readQuota(client)
    assert.ok(time>0)
    assert.deepEqual(q,{used:125,limit,reset})
  }
  for(limit of [0,undefined,null,-1,'oops']) await assert.rejects(readQuota(client),/format/)
})

test('不跟随统一登录跳转，不保留其他站点的会话',async()=>{
  for(const code of [302,401,403]) await assert.rejects(readQuota({get:async()=>({status:()=>code})}),/login/)
  const state=scopedState([{domain:'sfwg.ecnu.edu.cn'},{domain:'aiconsole.ecnu.edu.cn'},{domain:'example.org'}])
  assert.deepEqual(state,{origins:[],cookies:[{domain:'aiconsole.ecnu.edu.cn',secure:true}]})
})
