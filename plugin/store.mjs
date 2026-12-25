import {spawn} from 'node:child_process'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {mkdir, readFile, rename, rm, writeFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'

export const root = join(process.env.LOCALAPPDATA || join(homedir(),'AppData','Local'),'ECNU-Magpie','console-v3')
export const sessionFile = join(root,'console.dpapi')
export const statusFile = join(root,'login.json')
export const cacheFile = join(root,'reading.json')

export async function save(file,data) {
  await mkdir(root,{recursive:true})
  const tmp=file+'.'+randomUUID()+'.tmp'
  try {
    await writeFile(tmp,JSON.stringify(data),{flag:'wx',mode:0o600})
    await rename(tmp,file)
  } finally {await rm(tmp,{force:true})}
}
export async function read(file) {
  try {return JSON.parse(await readFile(file,'utf8'))}
  catch (e) {if (e.code==='ENOENT') return null; throw e}
}

// DPAPI 使用当前 Windows 用户密钥。输入和输出仅经管道传输。
async function protect(value,encrypt) {
  const exe=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const op=encrypt?'Protect':'Unprotect'
  const code="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Console]::Out.Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::"+op+"($b,[Text.Encoding]::UTF8.GetBytes('magpie-ecnu-v3'),'CurrentUser')))"
  return new Promise((resolve,reject)=>{
    const child=spawn(exe,['-NoLogo','-NonInteractive','-NoProfile','-Command',code],{
      windowsHide:true,stdio:['pipe','pipe','ignore'],timeout:8000
    })
    let result=''
    const fail=()=>reject(Error('protect'))
    child.on('error',fail)
    child.stdin.on('error',fail)
    child.stdout.on('data',b=>{result+=b})
    child.on('close',c=>c===0 && result ? resolve(result) : fail())
    child.stdin.end(value)
  })
}

export async function storeSession(state) {
  const cipher=await protect(Buffer.from(JSON.stringify(state)).toString('base64'),true)
  await save(sessionFile,{cipher})
}
export async function loadSession() {
  const saved=await read(sessionFile)
  if (!saved?.cipher) throw Error('login')
  const raw=await protect(saved.cipher,false)
  return JSON.parse(Buffer.from(raw,'base64').toString('utf8'))
}
