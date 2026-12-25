import {chromium} from 'playwright-core'
import {dashboard,origin,querySession,scopedState} from './quota.mjs'
import {statusFile,cacheFile,save,storeSession,loadSession} from './store.mjs'

const started=Date.now()
const status=(state)=>save(statusFile,{state,started,time:Date.now()})
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))

async function signIn() {
  await status('opening')
  const browser=await chromium.launch({channel:'msedge',headless:false,timeout:25000,
    args:['--no-first-run','--disable-sync']})
  let state
  try {
    // 只访问学校官方页面。用户在弹窗中自行完成认证，插件不操作登录表单。
    const context=await browser.newContext({viewport:null,locale:'zh-CN'})
    const page=await context.newPage()
    await page.goto(dashboard,{waitUntil:'commit',timeout:30000})
    await status('waiting')
    while (Date.now()-started < 85000) {
      if (!browser.isConnected()||!context.pages().length) throw Error('closed')
      const ready=context.pages().some(p=>p.url().startsWith(origin+'/'))
      if (!ready) {await delay(1200);continue}
      const cookies=await context.cookies(origin+'/ecnu/key/userkey/usage')
      const candidate=scopedState(cookies)
      if (!candidate.cookies.length) {await delay(1200);continue}
      try {
        const {next}=await querySession(candidate)
        state=next
        break
      } catch (e) {
        if(e.message==='format') throw e
        await delay(3000)
      }
    }
  } finally {await browser.close().catch(()=>{})}
  if (!state) throw Error('timeout')
  await storeSession(state)
  const {quota}=await querySession(await loadSession())
  await save(cacheFile,quota)
  await status('ok')
}

try {await signIn()}
catch (e) {
  const reason=['closed','timeout','protect','login','format'].includes(e.message)?e.message:'failed'
  await status(reason)
  process.exitCode=1
}

