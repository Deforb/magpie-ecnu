import {watch,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {root} from './store.mjs'

export async function showKey(getAuth) {
  const auth = await getAuth()
  if (auth?.type !== 'api' || !auth.key) throw Error('请先连接 ECNU')
  const exe = join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const file = fileURLToPath(new URL('./key-dialog.ps1', import.meta.url))
  await new Promise((resolve,reject) => {
    const fail = () => reject(Error('无法打开密钥窗口'))
    const child = spawn(exe,['-NoProfile','-NonInteractive','-STA','-ExecutionPolicy','Bypass','-File',file],
      {windowsHide:true,stdio:['pipe','ignore','ignore'],timeout:75000})
    child.once('error',fail)
    child.once('close',code => code===0 ? resolve() : fail())
    child.stdin.on('error',fail)
    child.stdin.end(auth.key)
  })
  return {message:'密钥窗口已关闭'}
}

// 面板只能写插件选项。只响应新的本机打开请求，多个宿主进程只启动一次。
export function listenForPanel(directory) {
  if (!directory || process.platform!=='win32' || process.env.ECNU_KEY_DIALOG) return
  const cli = globalThis.Bun?.which('magpie.exe')
  if (!cli) return
  const start = Date.now()
  let timer
  function check() {
    try {
      const {plugins} = JSON.parse(readFileSync(join(directory,'plugins.json'),'utf8'))
      const entry = plugins.find(p => /(?:^|[\\/])(?:magpie-ecnu(?:\.git)?|ECNU-Magpie[\\/]plugin)$/i.test(p.spec)
        && !p.disabled && p.options?.ecnuOpenKeyAt)
      const time = entry?.options?.ecnuOpenKeyAt
      if (!Number.isSafeInteger(time) || time < start || time > Date.now() || Date.now()-time>8000) return
      mkdirSync(root,{recursive:true})
      const lock = join(root,'dialog-'+time+'.lock')
      writeFileSync(lock,'',{flag:'wx'})
      const child = spawn(cli,['quota','action','ecnu','credentials'],{
        windowsHide:true,stdio:'ignore',env:{...process.env,ECNU_KEY_DIALOG:'1'}})
      // 同一次点击产生的文件通知可能重复到达。
      const clean = () => { try { rmSync(lock,{force:true}) } catch {} }
      setTimeout(clean,9000).unref()
      child.on('error',clean)
      child.unref()
    } catch { /* 选项正在更新或另一个宿主已处理 */ }
  }
  try {
    const listener=watch(directory,{persistent:false},(_,file)=>{
      if (file!=='plugins.json') return
      clearTimeout(timer)
      timer=setTimeout(check,80)
    })
    listener.on('error',()=>listener.close())
  } catch { /* 仍可从用量卡片手动打开 */ }
}
