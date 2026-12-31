import {inspectAudio,checkLength,publishFile} from './offline-audio.mjs'
import {app,BrowserWindow,session,protocol,dialog,ipcMain,net,shell,nativeImage} from 'electron'
import {DatabaseSync} from 'node:sqlite'
import path from 'node:path'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {networkInterfaces} from 'node:os'
import {proxy,collect,links} from './core.mjs'
import {durations} from './durations'
import {artwork} from './artwork'
import {copies} from './copies'
import {folders} from './folders'
import {account} from './account'
import {downloads} from './downloads'
let storage,watcher,offline=false,win,db,ses,files=new Map()
app.setName('CloudFlow')
protocol.registerSchemesAsPrivileged([{scheme:'flow',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,corsEnabled:true}}])
const read=(key,def)=>JSON.parse(db.prepare('SELECT value FROM kv WHERE key=?').get(key)?.value||'null')??def
function save(key,v){db.prepare('INSERT OR REPLACE INTO kv VALUES (?,?)').run(key,JSON.stringify(v))}
const home='flow://home/index.html'
function route(name,fn){ipcMain.handle(name,async(e,...args)=>{
 if(e.senderFrame?.url!==home||e.sender!==win.webContents)throw Error('Нет доступа')
 if(offline&&['catalog','webSearch','likes','sync','site','browserLogin','open','check','changeLike','download'].includes(name))throw Error('Включён режим офлайн')
 return fn(...args)
})}
async function request(url,opts={}){
 let res=await ses.fetch(url,{redirect:'error',...opts,signal:AbortSignal.timeout(18000)})
 if(!res.ok)throw Error('SoundCloud · HTTP '+res.status+(res.status===401?' · проверь ключи доступа':''))
 return res
}
async function sync({token,client,secret,profile,head}){
 if(!token){
  if(!client||!secret||!profile)throw Error('Нужны профиль, Client ID и Client Secret')
  let r=await request('https://secure.soundcloud.com/oauth/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(client+':'+secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'})
  token=(await r.json()).access_token
 }
 let api=async p=>{
   let u=new URL(p,'https://api.soundcloud.com')
   for(let i=0;i<5;i++){
    if(u.origin!=='https://api.soundcloud.com')throw Error('Неверный адрес API')
    let r=await ses.fetch(u.href,{cache:'no-store',credentials:'omit',headers:{Authorization:'OAuth '+token,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(20000)})
    if(r.status>=300&&r.status<400&&r.headers.get('location')){u=new URL(r.headers.get('location'),u);continue}
    if(!r.ok)throw Error('SoundCloud API · HTTP '+r.status+' · проверь профиль и доступ')
    return r.json()
   }
   throw Error('Ошибка перенаправления API')
 }
 return collect(api,profile,head)
}
const exts=['mp3','wav','ogg','m4a','aac','flac','opus','webm']
async function importFiles(kind){
 let folder=kind==='folder',list=kind==='list'
 let r=await dialog.showOpenDialog(win,{properties:folder?['openDirectory']:kind==='single'?['openFile']:['openFile','multiSelections'],filters:folder?[]:[{name:list?'Списки':'Аудио',extensions:list?['txt','csv','json','html','m3u','m3u8']:exts}]})
 if(r.canceled)return null
 if(list)return links(r.filePaths.map(f=>fs.readFileSync(f,'utf8')).join('\n'))
 let paths=folder?(await fs.promises.readdir(r.filePaths[0],{recursive:true,withFileTypes:true})).filter(d=>d.isFile()).map(d=>path.join(d.parentPath,d.name)):r.filePaths
 for(const f of paths)watcher.allow(f)
 return parseFiles(paths,kind==='single',kind==='single'?{expected:0}:null)
}
async function parseFiles(paths,strict=false,validation=null){
 let rows=[],{parseFile}=await import('./metadata.mjs'),index=new Map([...files].map(([id,f])=>[f.toLowerCase(),id]))
 for(let f of paths){
  if(storage.inside(f)||f.split(path.sep).some(part=>part.startsWith('.cloudflow-job-'))&&!validation?.publish)continue
  if(!exts.includes(path.extname(f).slice(1).toLowerCase()))continue
  let id=index.get(f.toLowerCase())||randomUUID(),meta
  try{meta=await parseFile(f,{duration:strict})}catch{}
  if(strict&&!meta?.format?.container)throw Error('Не удалось распознать аудиофайл')
  if(validation){
    const duration=await inspectAudio(f,await fs.promises.stat(f),meta.format)
    checkLength(duration,validation.expected)
    if(validation.publish)f=await validation.publish(f)
  }
  if(strict)id=[...files].find(([,name])=>name.toLowerCase()===f.toLowerCase())?.[0]||id
  const picture=meta?.common.picture?.[0]?.data
  if(picture&&picture.length<12000000){
   try{
    const cover=nativeImage.createFromBuffer(Buffer.from(picture))
    if(!cover.isEmpty())db.prepare('INSERT OR REPLACE INTO covers VALUES (?,?)').run(id,cover.resize({width:128}).toJPEG(85))
   }catch{}
  }
  let bits=path.parse(f).name.split(' - '), artist=bits.length>1?bits.shift():'На компьютере'
  rows.push({id,cover:!!picture,title:meta?.common.title||bits.join(' - '),artist:meta?.common.artist||artist,duration:meta?.format.duration||0})
  files.set(id,f)
 }

 save('files',[...files])
 return rows
}

if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(async()=>{
 app.on('second-instance',()=>{if(win){win.restore();win.focus()}})
 db=new DatabaseSync(path.join(app.getPath('userData'),'player.sqlite'))
 db.exec('CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY,value TEXT)')
 db.exec('CREATE TABLE IF NOT EXISTS covers(id TEXT PRIMARY KEY,value BLOB)')
 files=new Map(read('files',[]))
 ses=session.defaultSession
 offline=!!read('state',{}).offline
 const guard=session=>session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,cb)=>cb({cancel:offline}))
 guard(ses)
 guard(session.fromPartition('persist:cloudflow-site'))
 ses.setPermissionRequestHandler((wc,p,cb)=>cb(false))
 ses.setPermissionCheckHandler(()=>false)
 ses.on('will-download',e=>e.preventDefault())
 let settings=read('proxy',{mode:'system',host:'127.0.0.1',port:1080})
 await ses.setProxy(proxy(settings))
 const lengths=durations(db,ses,()=>offline)
 route('duration',lengths.get)
 const expectedLength=async t=>Math.max(await lengths.get(t.url,true),t.expectedDuration||0,t.duration||0)
 route('fileDuration',async id=>{
   if(!files.has(id))return 0
   const {parseFile}=await import('./metadata.mjs')
   const meta=await parseFile(await storage.resolve(id),{skipCovers:true})
   return meta.format.duration||0
 })
 const art=artwork(db,ses,()=>offline)
 ses.protocol.handle('flow',async req=>{
  let u=new URL(req.url),f=u.pathname.slice(1)
  if(u.hostname==='home'&&f==='art'){
   const data=await art.get(u.searchParams.get('url')||'',u.searchParams.has('offline'),u.searchParams.has('player'))
   return new Response(data||null,{status:data?200:204,headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store'}})
  }
  if(u.hostname==='home'&&f.startsWith('cover/')&&files.has(f.slice(6))){
   const row=db.prepare('SELECT value FROM covers WHERE id=?').get(f.slice(6))
   return row?new Response(row.value,{headers:{'Content-Type':'image/jpeg'}}):new Response(null,{status:204})
  }
  if(u.hostname==='home'&&f.startsWith('audio/')&&files.has(f.slice(6))){
    let file=await storage.resolve(f.slice(6))
    return net.fetch(pathToFileURL(file).href,{headers:req.headers})
  }
  if(!(u.hostname==='home'&&/^(index\.html|ui\.(js|css)|manrope-[\w-]+\.woff2|(?:icon|wave)\.png)$/.test(f)||u.hostname==='bridge'&&/^widget\.(html|js)$/.test(f)))return new Response('',{status:404})
  return net.fetch(pathToFileURL(path.join(__dirname,f)).href)
 })
 win=new BrowserWindow({width:1320,height:850,minWidth:970,minHeight:690,backgroundColor:'#101011',titleBarStyle:'hidden',titleBarOverlay:{color:'#101011',symbolColor:'#c8c8ca',height:38},icon:path.join(__dirname,'icon.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'}})
 win.removeMenu()
 win.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\/(www\.)?soundcloud\.com\//.test(url))shell.openExternal(url);return {action:'deny'}})
 win.webContents.on('will-navigate',e=>e.preventDefault())
 storage=copies({route,files})
 watcher=folders({storage,route,win,read,save,files,parse:parseFiles,exts,expectedLength})
 const fileIds=s=>new Set(s.tracks.map(t=>t.localId||(!t.url?t.id:null)).filter(Boolean))
 let prior=fileIds(read('state',{tracks:[]}))
 route('read',()=>({state:{...read('state',{}),pos:read('pos',0)},settings}))
 route('position',n=>save('pos',n))
 route('save',s=>{
  let ids=fileIds(s)
  db.exec('BEGIN')
  try{
   save('state',s);save('pos',s.pos)
   for(let k of prior)if(!ids.has(k)&&files.has(k)){
     watcher.forget(files.get(k));files.delete(k)
     db.prepare('DELETE FROM covers WHERE id=?').run(k)
   }
   save('files',[...files])
   db.exec('COMMIT');prior=ids
  }catch(e){db.exec('ROLLBACK');throw e}
 })
 route('import',importFiles)
 route('recoverDownloads',async()=>{
   const folder=read('downloadDir','')||path.join(app.getPath('music'),'CloudFlow')
   const state=read('state',{tracks:[],likes:[]})
   const liked=new Set(state.likes),used=new Set([...files.values()].map(f=>f.toLowerCase()))
   const candidates=new Map(),matches=[]
   const key=name=>name.normalize('NFC').toLowerCase()
   for(const t of state.tracks){
     const name=key(t.artist+' - '+t.title)
     candidates.set(name,candidates.has(name)?null:t)
   }
   const entries=await fs.promises.readdir(folder,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e})
   const unique=new Map()
   for(const entry of entries){
     if(!entry.isFile()||!/[.]m4a$/i.test(entry.name))continue
     const name=key(path.parse(entry.name).name)
     unique.set(name,unique.has(name)?null:entry.name)
   }
   for(const [name,filename] of unique){
     const t=candidates.get(name)
     if(!filename||!t?.url||t.localId||!liked.has(t.id))continue
     const file=path.join(folder,filename)
     if(used.has(file.toLowerCase()))continue
     try{
       const expected=await expectedLength(t)
       const [row]=await parseFiles([file],true,{expected})
       if(!row)continue
       row.expectedDuration=expected
       watcher.allow(file)
       matches.push({url:t.url,row})
     }catch{}
   }
   return matches
 })
 route('sync',sync)
 const finished=async(url,file,delivery=null)=>{
    const track=read('state',{tracks:[]}).tracks.find(t=>t.url===url)
    if(!track)throw Error('Трек удалён из библиотеки')
    const expected=Math.max(await expectedLength(track),delivery?.expected||0)
    const publish=delivery?async source=>{
      file=await publishFile(source,delivery.folder,delivery.cancelled)
      return file
    }:null
    const [row]=await parseFiles([file],true,{expected,publish})
    if(!row)throw Error('Неподдерживаемый формат')
    row.expectedDuration=expected
    watcher.allow(file)
    if(!win.isDestroyed())win.webContents.send('savedAudio',{url,row})
    return file
 }
 const {apply:applySite,shutdown,downloadToken}=await account({win,settings,route,read,save,request,sync,exts,finished,isOffline:()=>offline})
 const dl=downloads({route,win,ses,web:session.fromPartition('persist:cloudflow-site'),isOffline:()=>offline,finished,read,save,oauth:downloadToken})
 route('offline',async value=>{
   offline=!!value
   if(offline){art.cancel();lengths.cancel();shutdown();dl.shutdown();await ses.closeAllConnections()}
   return offline
 })
 route('proxy',async p=>{art.cancel();lengths.cancel();await ses.setProxy(proxy(p));await applySite(p);await ses.closeAllConnections();save('proxy',p);settings=p})
 route('check',async()=>{
  const checks=await Promise.all([
    ['Сайт','https://soundcloud.com/'],
    ['Виджет','https://w.soundcloud.com/player/api.js'],
    ['API','https://api.soundcloud.com/me']
  ].map(async ([name,url])=>{
    const start=Date.now()
    try{
      const res=await ses.fetch(url,{credentials:'omit',cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(9500)})
      const code=res.status
      const text=code===429?'лимит запросов':code===401?'нужна авторизация':code===403?'отказ в доступе':code>=300&&code<400?'перенаправление':res.ok?'доступен':'ошибка'
      await res.body?.cancel()
      return name+' · HTTP '+code+' · '+text+' · '+(Date.now()-start)+' мс'
    }catch{ return name+' · ошибка соединения' }
  }))
  const route=await ses.resolveProxy('https://w.soundcloud.com/player/api.js')
  let running='не удалось проверить'
  try{
    const {stdout}=await promisify(execFile)(path.join(process.env.SystemRoot,'System32','tasklist.exe'),['/FI','IMAGENAME eq winws*','/FO','CSV','/NH'],{windowsHide:true,timeout:3500})
    running=/"winws2?\.exe"/i.test(stdout)?'процесс winws активен':'процесс winws не найден'
  }catch{}
  const warning=Object.keys(networkInterfaces()).some(n=>/blacktemple/i.test(n))?'Обнаружен адаптер BlackTemple. Даже прямые запросы могут идти через VPN.':'Прямой режим учитывает маршруты Windows.'
  return ['Маршрут виджета · '+route,...checks,'zapret · '+running,warning].join('\n')
 })
 route('open',url=>{if(links(url)[0]?.url===url)return shell.openExternal(url)})
 win.webContents.on('before-input-event',(e,k)=>{if(k.type==='keyDown'&&k.key.startsWith('Media'))win.webContents.send('key',k.key)})
 await win.loadURL(home)
})
app.on('window-all-closed',()=>app.quit())



