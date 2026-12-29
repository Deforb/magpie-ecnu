import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('ECNU 自动读取额度、过期失效、阻止异常重定向、保留 SSE 与请求体',async t=>{
  const temp=await mkdtemp(join(tmpdir(),'ecnu-test-'))
  t.after(()=>rm(temp,{recursive:true,force:true}))
  process.env.LOCALAPPDATA=temp
  const {EcnuPlugin}=await import('./plugin/index.mjs')
  const plugin=await EcnuPlugin()
  const cfg={}
  await plugin.config(cfg)
  const p=cfg.provider.ecnu
  const dir=join(temp,'ECNU-Magpie','console-v3')
  await mkdir(dir,{recursive:true})
  const save=obj=>writeFile(join(dir,'reading.json'),JSON.stringify(obj))
  const quota={used:6000,limit:30000,reset:new Date(Date.now()+86400000).toISOString(),time:Date.now()}
  const initial=await plugin.auth.usage()
  assert.ok(initial.error)
  assert.deepEqual(initial.actions.map(a=>a.id),['login','refresh','credentials'])
  await save(quota)
  const [w]=(await plugin.auth.usage()).windows
  assert.equal(w.used,20)
  assert.equal(w.resetsAt,quota.reset)
  await save({...quota,limit:12000})
  assert.equal((await plugin.auth.usage()).windows[0].used,50)
  for(const partial of [{limit:0},{time:Date.now()-910000},{reset:'2001-01-01'}]){
    await save({...quota,...partial})
    assert.ok((await plugin.auth.usage()).error)
  }
  const auth={type:'api',key:'dummy'}
  const loader=await plugin.auth.loader(async()=>auth)
  const body=JSON.stringify({model:'ecnu-max',stream:true,messages:[{role:'user',content:'ping'}]})
  const stream='data: {"choices":[]}\n\ndata: [DONE]\n\n'
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.equal(init.headers.get('authorization'),'Bearer dummy')
    assert.equal(init.headers.get('cookie'),null)
    assert.equal(init.redirect,'error')
    if(url===p.api+'/models')return Response.json({data:[{id:'ecnu-max'},{id:'ecnu-plus'},{id:'ecnu-tts'}]})
    assert.equal(url,p.api+'/chat/completions')
    assert.equal(init.body,body)
    return new Response(stream,{headers:{'Content-Type':'text/event-stream'}})
  })
  assert.deepEqual(Object.keys(await plugin.provider.models(p,{auth})),['ecnu-max','ecnu-plus'])
  await assert.rejects(loader.fetch('https://example.org/open/api/v1/models'),/Unexpected/)
  const res=await loader.fetch(p.api+'/chat/completions',{method:'POST',body,headers:{cookie:'test'}})
  assert.equal(await res.text(),stream)
})

test('供应商面板与模型地址一致，未登录时不启动密钥窗口',async ()=>{
  const {readFile}=await import('node:fs/promises')
  const {EcnuPlugin}=await import('./plugin/index.mjs')
  const plugin=await EcnuPlugin()
  const cfg={}
  await plugin.config(cfg)
  const pkg=JSON.parse(await readFile(new URL('./package.json',import.meta.url)))
  const panel=pkg.magpie.panels.find(p=>p.slot==='provider')
  const html=await readFile(new URL(panel.file,import.meta.url),'utf8')
  assert.ok(html.includes('>'+cfg.provider.ecnu.api+'</code>'))
  await assert.rejects(plugin.auth.action(async()=>null,{}, {id:'credentials'}),/请先连接 ECNU/)
})
