import {app,dialog} from 'electron'
import {spawn} from 'node:child_process'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {randomUUID} from 'node:crypto'
import {links} from './core.mjs'
import {YTDLP_URL,buildArgs,networkFailure,parseOutputLine,parseFailure,cookiesToNetscape,hasLogin} from './downloads.mjs'

type Job={
 url:string
 cancelled:boolean
 abort:AbortController
 child:any
 tmp:string
 cookiesFile:string
 public:Record<string,any>
}

const message=e=>String(e?.message||e||'Ошибка').split('Error: ').pop()||'Ошибка'

export function downloads({route,win,ses,web,isOffline,finished,read,save,oauth}){
 const binDir=path.join(app.getPath('userData'),'bin')
 const jobs=new Map<string,Job>()
 const report=job=>{if(!win.isDestroyed())win.webContents.send('downloadProgress',job.public)}
 const setJob=(job,patch)=>{job.public={...job.public,...patch};report(job)}
 const defaultFolder=()=>read('downloadDir','')||path.join(app.getPath('music'),'CloudFlow')
 async function ensureFolder(){
  const dir=defaultFolder()
  await fsp.mkdir(dir,{recursive:true})
  return dir
 }
 async function cleanup(job){
  try{if(job.child&&!job.child.killed)job.child.kill()}catch{}
  if(job.tmp)await fsp.rm(job.tmp,{recursive:true,force:true}).catch(()=>{})
  if(job.cookiesFile)await fsp.unlink(job.cookiesFile).catch(()=>{})
 }
 function usable(file){
  try{const st=fs.statSync(file);return st.isFile()&&st.size>1024*1024}catch{return false}
 }
 function findFfmpeg(){
  const env=process.env.CLOUDFLOW_FFMPEG
  if(env&&fs.existsSync(env))return env
  const local=path.join(binDir,'ffmpeg.exe')
  return fs.existsSync(local)?local:null
 }
 async function ensureYtdlp(job){
  const env=process.env.CLOUDFLOW_YTDLP
  if(env&&fs.existsSync(env))return env
  const target=path.join(binDir,'yt-dlp.exe')
  if(usable(target))return target
  await fsp.mkdir(binDir,{recursive:true})
  setJob(job,{state:'tool',tool:'yt-dlp',percent:0})
  let res
  try{res=await ses.fetch(YTDLP_URL,{cache:'no-store',redirect:'follow',credentials:'omit',signal:AbortSignal.any([job.abort.signal,AbortSignal.timeout(300000)])})}
  catch{if(job.cancelled)throw Error('Скачивание отменено');throw Error('Не удалось скачать yt-dlp. Проверь подключение или прокси.')}
  if(!res.ok||!res.body){try{await res.body?.cancel()}catch{};throw Error('Не удалось скачать yt-dlp · HTTP '+res.status)}
  const total=Number(res.headers.get('content-length'))||0
  const tmp=target+'.part-'+randomUUID().slice(0,8)
  const fh=await fsp.open(tmp,'w')
  let got=0,last=0,closed=false
  try{
   for await(const chunk of res.body){
    if(job.cancelled)throw Error('Скачивание отменено')
    const buf=Buffer.from(chunk)
    await fh.write(buf);got+=buf.length
    const now=Date.now()
    if(now-last>200){last=now;setJob(job,{state:'tool',tool:'yt-dlp',percent:total?Math.min(100,got/total*100):null,downloaded:got,total:total||null})}
   }
   await fh.close();closed=true
   if(got<1024*1024)throw Error('Не удалось скачать yt-dlp: файл повреждён')
   await fsp.rename(tmp,target)
  }catch(e){
   if(!closed)await fh.close().catch(()=>{})
   await fsp.unlink(tmp).catch(()=>{})
   throw e
  }
  return target
 }
 async function authArgs(job){
  let cookies:any[]=[]
  try{cookies=await web.cookies({url:'https://soundcloud.com/'})}catch{}
  if(hasLogin(cookies)){
   const file=path.join(os.tmpdir(),'cloudflow-cookies-'+randomUUID()+'.txt')
   await fsp.writeFile(file,cookiesToNetscape(cookies),{mode:0o600})
   job.cookiesFile=file
   return {cookiesFile:file,oauth:null}
  }
  let token=null
  try{token=await oauth?.()}catch{}
  if(token)return {cookiesFile:null,oauth:token}
  return {cookiesFile:null,oauth:null}
 }
 function launch(tool,args){
  if(/\.(?:c?js|mjs)$/i.test(tool))return {file:process.execPath,args:[tool,...args],env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}}
  return {file:tool,args,env:process.env}
 }
 async function fail(job,text,extra={}){
  if(jobs.get(job.url)!==job)return
  jobs.delete(job.url)
  if(job.cancelled)setJob(job,{state:'cancelled',message:'Скачивание отменено'})
  else setJob(job,{state:'error',message:text,...extra})
  await cleanup(job)
 }
 async function run(job){
  const url=job.url
  try{
   const ytdlp=await ensureYtdlp(job)
   if(job.cancelled){jobs.delete(url);setJob(job,{state:'cancelled',message:'Скачивание отменено'});await cleanup(job);return}
   const folder=await ensureFolder()
   const auth=await authArgs(job)
   if(job.cancelled){jobs.delete(url);setJob(job,{state:'cancelled',message:'Скачивание отменено'});await cleanup(job);return}
   const tmp=await fsp.mkdtemp(path.join(folder,'.cloudflow-job-'))
   job.tmp=tmp
   const staging=path.join(tmp,'audio')
   await fsp.mkdir(staging)
   if(job.cancelled||isOffline())throw Error('Скачивание отменено')
   const args=buildArgs({url,folder:staging,temp:tmp,cookiesFile:auth.cookiesFile,oauth:auth.oauth,ffmpeg:findFfmpeg(),settings:read('proxy',{mode:'system'})})
   const resultPath=path.join(tmp,'result.txt')
   const durationPath=path.join(tmp,'duration.txt')
   args.unshift('--print-to-file','after_move:%(duration)s',durationPath)
   args.unshift('--print-to-file','after_move:%(filepath)s',resultPath)
   const cmd=launch(ytdlp,args)
   const child=spawn(cmd.file,cmd.args,{windowsHide:true,env:{...cmd.env,PYTHONIOENCODING:'utf-8'},stdio:['ignore','pipe','pipe']})
   job.child=child
   setJob(job,{state:'downloading',percent:0})
   let file='',stderr='',stdoutBuf=''
   const handle=line=>{
    const event=parseOutputLine(line)
    if(!event)return
    if(event.type==='progress')setJob(job,{state:'downloading',percent:event.percent,downloaded:event.downloaded,total:event.total,speed:event.speed,eta:event.eta})
    if(event.type==='file')file=event.file
   }
   child.stdout.setEncoding('utf8').on('data',(chunk:string)=>{
    stdoutBuf+=chunk
    const parts=stdoutBuf.split(/\r?\n/);stdoutBuf=parts.pop()||''
    for(const line of parts)handle(line)
   })
   child.stderr.setEncoding('utf8').on('data',(chunk:string)=>{
    stderr+=chunk
    if(stderr.length>16000)stderr=stderr.slice(-12000)
   })
   child.on('error',e=>{void fail(job,'Не удалось запустить yt-dlp: '+message(e))})
   child.on('close',async(code:number|null)=>{
    if(stdoutBuf)handle(stdoutBuf)
    if(job.cancelled){
     if(jobs.get(url)!==job)return
     jobs.delete(url)
     setJob(job,{state:'cancelled',message:'Скачивание отменено'})
     await cleanup(job)
     return
    }
    if(code!==0){await fail(job,parseFailure(stderr,code??1,false),networkFailure(stderr)||{});return}
    // The UTF-8 output file avoids Windows console code-page conversions.
    try{
     const saved=(await fsp.readFile(resultPath,'utf8')).trim()
     if(saved&&fs.existsSync(saved))file=saved
    }catch{}
    if(!file||!fs.existsSync(file)){await fail(job,'yt-dlp не сообщил путь к сохранённому файлу');return}
    if(jobs.get(url)!==job)return
    if(path.dirname(path.resolve(file))!==staging){
     await fail(job,'Загрузчик вернул файл не из текущей попытки.');return
    }
    setJob(job,{state:'saving',percent:100})
    try{
     const seconds=Number(await fsp.readFile(durationPath,'utf8').catch(()=>''))||0
     const expected=Number.isFinite(seconds)?seconds:0
     const cancelled=()=>job.cancelled||jobs.get(url)!==job||isOffline()
     file=await finished(url,file,{folder,expected,cancelled})
     if(jobs.get(url)===job){jobs.delete(url);setJob(job,{state:'done',percent:100,file});await cleanup(job)}
    }catch(e){
     await fail(job,message(e))
    }
   })
  }catch(e){
   if(jobs.get(url)!==job)return
   jobs.delete(url)
   if(job.cancelled)setJob(job,{state:'cancelled',message:'Скачивание отменено'})
   else setJob(job,{state:'error',message:message(e)})
   await cleanup(job)
  }
 }
 route('download',url=>{
  if(typeof url!=='string'||links(url)[0]?.url!==url)throw Error('Некорректная ссылка трека')
  if(isOffline())throw Error('Включён режим офлайн')
  const existing=jobs.get(url)
  if(existing){
   if(['done','error','cancelled'].includes(existing.public.state))jobs.delete(url)
   else return existing.public
  }
  const job:Job={url,cancelled:false,abort:new AbortController(),child:null,tmp:'',cookiesFile:'',public:{url,state:'preparing'}}
  jobs.set(url,job);report(job)
  void run(job)
  return job.public
 })
 route('downloadCancel',url=>{
  const job=jobs.get(url)
  if(!job)return false
  job.cancelled=true
  try{job.abort.abort()}catch{}
  try{job.child?.kill()}catch{}
  return true
 })
 route('downloadDir',async action=>{
  if(action==='choose'){
   let base=defaultFolder()
   try{await fsp.mkdir(base,{recursive:true})}catch{}
   const r=await dialog.showOpenDialog(win,{properties:['openDirectory'],defaultPath:base})
   if(!r.canceled&&r.filePaths[0])save('downloadDir',r.filePaths[0])
  }
  return defaultFolder()
 })
 route('downloadState',()=>Object.fromEntries([...jobs].map(([url,job])=>[url,job.public])))
 win.on('closed',()=>{for(const job of jobs.values()){job.cancelled=true;try{job.abort.abort()}catch{};try{job.child?.kill()}catch{}}})
 return {shutdown(){for(const job of jobs.values()){job.cancelled=true;try{job.abort.abort()}catch{};try{job.child?.kill()}catch{}}}}
}
