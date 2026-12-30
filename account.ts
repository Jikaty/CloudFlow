import {session, BrowserWindow, Menu, shell, safeStorage} from 'electron'
import {links,proxy} from './core.mjs'
import {catalog} from './catalog.mjs'
import {createScV2} from './scv2.mjs'
import {authorize} from './authorize.mjs'
import {readLikesPage,scanLikes} from './liked-page.mjs'

import path from 'node:path'
import {app} from 'electron'
const pages={login:'https://soundcloud.com/signin',likes:'https://soundcloud.com/you/likes',home:'https://soundcloud.com/'}
function allowed(url:string){
 try{
   let u=new URL(url)
   return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&(/(^|\.)soundcloud\.com$/.test(u.hostname)||['accounts.google.com','appleid.apple.com','www.facebook.com','www.google.com','appleid.apple.com.cn','account.apple.com'].includes(u.hostname))
 }catch{return false}
}
export async function account({win,settings,route,read,save,request,sync,isOffline,exts,finished}){
 const web=session.fromPartition('persist:cloudflow-site')
 const windows=new Set<BrowserWindow>()
 let site:BrowserWindow|null=null
 const apply=async p=>{await web.setProxy(proxy(p));await web.closeAllConnections()}
 await apply(settings)
 web.setPermissionRequestHandler((wc,p,cb)=>cb(false))
 web.setPermissionCheckHandler(()=>false)
 let selected='',activeDownload=null
 const notice=text=>{if(!win.isDestroyed())win.webContents.send('siteError',text)}
 web.on('will-download',(event,item,sender)=>{
   const refuse=()=>event.preventDefault()
   if(!site||site.isDestroyed()||!site.isVisible()||sender!==site.webContents||!selected||isOffline()||activeDownload)return refuse()
   const target=selected
   if(links(sender.getURL())[0]?.url!==target)return refuse()
   const name=item.getFilename(),ext=path.extname(name).slice(1).toLowerCase()
   const trusted=item.getURLChain().length>0&&item.getURLChain().every(raw=>{
     try{const u=new URL(raw);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&/(^|\.)(soundcloud\.com|sndcdn\.com)$/.test(u.hostname)}catch{return false}
   })
   if(!trusted||!exts.includes(ext)||path.basename(name)!==name||name.includes(':')){
     notice('Этот формат или источник не поддерживается. Можно выбрать готовый аудиофайл.')
     return refuse()
   }
   activeDownload=item
   item.setSaveDialogOptions({title:'Сохранить аудиофайл',defaultPath:path.join(app.getPath('music'),name),filters:[{name:'Аудио',extensions:[ext]}]})
   item.once('done',async(_,state)=>{
     activeDownload=null
     if(state!=='completed'){notice(state==='cancelled'?'Сохранение отменено':'Загрузка прервана');return}
     try{
       const file=item.getSavePath()
       if(path.extname(file).toLowerCase()!=='.'+ext)throw Error()
       await finished(target,file)
       if(site&&!site.isDestroyed()&&selected===target){selected='';site.close()}
     }catch{notice('Файл сохранён, но CloudFlow не смог распознать аудио')}
   })
 })
 function shutdown(){activeDownload?.cancel();stopTransfer();for(const w of [...windows])if(!w.isDestroyed())w.destroy()}
 win.on('closed',shutdown)
 function secure(w){
   windows.add(w);w.once('closed',()=>windows.delete(w))
   const wc=w.webContents
   wc.setWindowOpenHandler(({url})=>{
     // SoundCloud creates an empty window before redirecting it to the identity provider.
     const loginPopup=url==='about:blank'&&w===site&&/^https:\/\/soundcloud\.com\/signin(?:[/?#]|$)/.test(wc.getURL())
     if(!loginPopup&&!allowed(url))return {action:'deny'}
     return {action:'allow',overrideBrowserWindowOptions:{parent:w,autoHideMenuBar:true,webPreferences:{session:web,sandbox:true,nodeIntegration:false,contextIsolation:true}}}
   })
   wc.on('did-create-window',secure)
   wc.on('will-navigate',(e,url)=>{if(!allowed(url))e.preventDefault()})
   wc.on('will-redirect',(e,url,isInPlace,main)=>{if(main&&!allowed(url))e.preventDefault()})
   wc.on('page-title-updated',e=>e.preventDefault())
   wc.on('did-navigate',(_,url)=>{if(allowed(url))w.setTitle(new URL(url).hostname+'  ·  CloudFlow')})
   wc.on('context-menu',(e,params)=>{
     const track=links(params.linkURL||'')[0]
     const items=[]
     if(track)items.push({label:'Добавить трек в CloudFlow',click:()=>{
       win.webContents.send('track',track);win.focus()
     }})
     if(params.isEditable)items.push({role:'paste'})
     if(params.selectionText)items.push({role:'copy'})
     if(items.length)Menu.buildFromTemplate(items).popup({window:w})
   })
 }
 let active=false,abort=false,worker=null
 function stopTransfer(){
   abort=true
   if(worker&&!worker.isDestroyed())worker.destroy()
 }
 function notify(data){
   if(!win.isDestroyed())win.webContents.send('importStatus',data)
 }
 async function transfer(background=false){
   if(active||isOffline())return
   const state=read('state',{})
   if(background&&(!state.webImportedAt||!state.autoSync))return
   const known=background?new Set(state.webSeen||state.likes||[]):null
   active=true;abort=false
   let count=0,buffer=[],sentAt=0,timeout,expired=false
   const emit=data=>notify({...data,background})
   const send=(rows,n)=>{
     count=n
     buffer.push(...rows)
     if(!n||!sentAt||buffer.length>=100||Date.now()-sentAt>=2000){
       emit({state:'reading',rows:buffer.splice(0),count})
       if(n)sentAt=Date.now()
     }
   }
   emit({state:'starting'})
   try{
     const w=worker=new BrowserWindow({width:1120,height:800,show:false,skipTaskbar:true,focusable:false,
       webPreferences:{session:web,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,autoplayPolicy:'user-gesture-required',backgroundThrottling:false}})
     w.webContents.setAudioMuted(true)
     w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
     w.webContents.on('will-navigate',(e,url)=>{if(!allowed(url))e.preventDefault()})
     const isLikes=()=>!w.isDestroyed()&&/^https:\/\/soundcloud\.com\/you\/likes\/?(?:[?#]|$)/.test(w.webContents.getURL())
     timeout=setTimeout(()=>{expired=true;stopTransfer()},35000)
     await w.loadURL(pages.likes)
     clearTimeout(timeout)
     if(abort)return emit({state:expired?'error':'stopped',count})
     if(!isLikes())return emit({state:'login',count})
     const cancelled=()=>abort||!isLikes()||isOffline()||win.isDestroyed()
     const result=await scanLikes({
       cancelled,report:send,known,
       read:first=>w.webContents.executeJavaScriptInIsolatedWorld(105,[{code:'('+readLikesPage.toString()+')('+first+')'}])
     })
     emit({state:!abort&&!isLikes()?'login':result.reason,count,rows:buffer.splice(0)})
   }catch{emit({state:abort&&!expired?'stopped':count?'partial':'error',count,rows:buffer.splice(0)})}
   finally{
     clearTimeout(timeout)
     if(worker&&!worker.isDestroyed())worker.destroy()
     worker=null;active=false
   }
 }
 route('importSite',(background=false)=>{if(!isOffline())void transfer(background===true)})
 route('stopSite',stopTransfer)
 async function show(page,url=''){
   const track=page==='download'&&url&&links(url)[0]?.url===url?url:''
   if(!track&&!Object.hasOwn(pages,page))throw Error('Неизвестный раздел')
   if(!site||site.isDestroyed()){
     const w=site=new BrowserWindow({parent:win,width:1120,height:800,minWidth:640,minHeight:520,title:'soundcloud.com  ·  CloudFlow',webPreferences:{session:web,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,autoplayPolicy:'user-gesture-required'}})
     secure(w)
     w.on('closed',()=>{site=null})
     const open=p=>()=>show(p).catch(()=>{})
     w.setMenu(Menu.buildFromTemplate([
       {label:'Перенести лайки',click:()=>{void transfer();w.close()}},{label:'Стоп',click:stopTransfer},
       {label:'Вход',click:open('login')},{label:'Мои лайки',click:open('likes')},{label:'Главная',click:open('home')},
       {label:'Назад',click:()=>w.webContents.navigationHistory.goBack()},
       {role:'reload',label:'Обновить'},
       {label:'В CloudFlow',click:()=>win.focus()}
     ]))
   }
   selected=track;site.show();site.focus()
   try{await site.loadURL(track||pages[page])}catch(e){if(e.code!=='ERR_ABORTED')throw Error('Страница SoundCloud недоступна. Проверь подключение.')}
 }
 route('site',(page,url)=>{show(page,url).catch(e=>{if(!win.isDestroyed())win.webContents.send('siteError',e.message)})})
 route('forgetSite',async()=>{shutdown();await web.clearStorageData();await web.clearCache()})
 route('browserLogin',()=>shell.openExternal(pages.login))
 // API keys never leave the main process after setup.
 const envKeys=!!(process.env.SOUNDCLOUD_CLIENT_ID&&process.env.SOUNDCLOUD_CLIENT_SECRET)
 function loadKeys(){
  if(envKeys)return {client:process.env.SOUNDCLOUD_CLIENT_ID,secret:process.env.SOUNDCLOUD_CLIENT_SECRET}
  const blob=read('apiKeys',null)
  if(blob)try{return JSON.parse(safeStorage.decryptString(Buffer.from(blob,'base64')))}catch{}
  return {}
 }
 let {client,secret}=loadKeys(),configured=!!(client&&secret)
 let publicToken,issuing,blockedUntil=0
 async function issue(id,password){
  const res=await request('https://secure.soundcloud.com/oauth/token',{method:'POST',credentials:'omit',
   headers:{Authorization:'Basic '+Buffer.from(id+':'+password).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'})
  const result=await res.json()
  if(!result.access_token)throw Error('Не удалось получить доступ к API')
  return {value:result.access_token,expires:Date.now()+1000*(Number(result.expires_in)||3600)}
 }
 route('keys',async data=>{
  if(envKeys||pending||issuing||restore())throw Error('Отключи OAuth и проверь настройки окружения')
  if(!data){
   save('apiKeys',null);client=secret=publicToken=null;configured=false
   return
  }
  if(isOffline()||!safeStorage.isEncryptionAvailable())throw Error('Нужны сеть и хранилище Windows')
  const id=data.client?.trim(),password=data.secret?.trim()
  if(!id||!password||id.includes(':')||id.length>512||password.length>512)throw Error('Проверь ключи')
  pending=true
  try{
   const token=await issue(id,password)
   save('apiKeys',safeStorage.encryptString(JSON.stringify({client:id,secret:password})).toString('base64'))
   client=id;secret=password;publicToken=token;configured=true;blockedUntil=0
  }finally{pending=false}
 })
 // Keyless catalog: unofficial web API v2 with an auto-discovered client_id.
 // Official API keys remain optional and are used first when configured.
 const v2=createScV2({fetch:(url,opts)=>session.defaultSession.fetch(url,opts),read,save})
 async function officialCatalog(input){
  if(Date.now()<blockedUntil)throw Error('HTTP 429 · временный лимит SoundCloud')
  try{
   if(!publicToken||publicToken.expires<Date.now()+60000){
    issuing??=issue(client,secret).finally(()=>{issuing=null})
    publicToken=await issuing
   }
   const token=publicToken.value
   return await catalog(async path=>{
    let u=new URL(path,'https://api.soundcloud.com')
    for(let i=0;i<4;i++){
     if(isOffline()||u.origin!=='https://api.soundcloud.com'||u.username||u.password||!/^\/(resolve|tracks|users|playlists)(\/|$)/.test(u.pathname))throw Error('Запрос остановлен')
     const r=await session.defaultSession.fetch(u.href,{cache:'no-store',credentials:'omit',headers:{Authorization:'OAuth '+token,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(15000)})
     if(r.status>=300&&r.status<400&&r.headers.get('location')){u=new URL(r.headers.get('location'),u);continue}
     if(!r.ok)throw Error('SoundCloud · HTTP '+r.status)
     return r.json()
    }
    throw Error('Слишком много перенаправлений')
   },input)
  }catch(e){
   if(/429/.test(e.message))blockedUntil=Date.now()+900000
   if(/401/.test(e.message))publicToken=null
   throw e
  }
 }
 route('catalog',async input=>{
  if(!configured)return v2.catalog(input)
  try{return await officialCatalog(input)}
  catch(e){
   if(!/HTTP 40[134]/.test(e.message))throw e
   return v2.catalog(input)
  }
 })
 route('webSearch',q=>{
  if(typeof q==='string'&&q.trim())return shell.openExternal('https://soundcloud.com/search?q='+encodeURIComponent(q.trim().slice(0,200)))
 })
 const key='scOAuth'
 function restore(){
   let stored=read(key,null)
   if(!stored)return null
   try{return JSON.parse(safeStorage.decryptString(Buffer.from(stored,'base64')))}catch{save(key,null);return null}
 }
 async function exchange(fields){
   const res=await request('https://secure.soundcloud.com/oauth/token',{method:'POST',credentials:'omit',
     headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},
     body:new URLSearchParams({client_id:client,client_secret:secret,...fields}).toString()})
   let {access_token,refresh_token,expires_in}=await res.json()
   if(!access_token||!refresh_token)throw Error('SoundCloud не подтвердил подключение.')
   let value={access_token,refresh_token,expires:Date.now()+1000*(Number(expires_in)||3600)}
   save(key,safeStorage.encryptString(JSON.stringify(value)).toString('base64'))
   return value
 }
 async function credentials(interactive=true){
   if(!configured||!safeStorage.isEncryptionAvailable())throw Error('Для импорта через OAuth нужна регистрация приложения и доступ к хранилищу Windows.')
   let cached=restore()
   if(cached&&cached.expires>Date.now()+60000)return cached
   if(cached){
     try{return await exchange({grant_type:'refresh_token',refresh_token:cached.refresh_token})}
     catch(e){if(!/HTTP 40[01]/.test(e.message))throw e;save(key,null)}
   }
   if(!interactive||isOffline())throw Error('Подключи аккаунт повторно')
   const data=await authorize(url=>shell.openExternal(url),client)
   return exchange(data)
 }
 let pending=false
 route('account',()=>({configured,envKeys,connected:!!restore()}))
 let previous='',lastFull=0
 route('changeLike',async ({url,urn,value})=>{
   if(!restore()||pending)throw Error('Подожди завершения синхронизации')
   if(links(url)[0]?.url!==url)throw Error('Недопустимый адрес трека')
   pending=true
   try{
    const c=await credentials(false)
    const headers={Authorization:'OAuth '+c.access_token}
    if(!urn){
      const res=await request('https://api.soundcloud.com/resolve?url='+encodeURIComponent(url),{headers,redirect:'follow'})
      const obj=await res.json()
      urn=obj.urn||(obj.id&&'soundcloud:tracks:'+obj.id)
    }
    if(!/^soundcloud:tracks:[0-9]+$/.test(urn))throw Error('Не удалось определить ID трека')
    await request('https://api.soundcloud.com/likes/tracks/'+encodeURIComponent(urn),{method:value?'POST':'DELETE',headers})
    previous=''
    return urn
   }finally{pending=false}
 })
 route('likes',async(background=false)=>{
   if(pending)throw Error('Вход уже выполняется')
   pending=true
   try{
     if(background&&!restore())return null
     const c=await credentials(!background)
     let fingerprint=''
     const result=await sync({token:c.access_token,head:obj=>{
        fingerprint=JSON.stringify((obj.collection??obj).map(x=>(x.track||x).urn||(x.track||x).permalink_url))
        return background&&fingerprint===previous&&Date.now()-lastFull<3600000
     }})
     if(result){previous=fingerprint;lastFull=Date.now()}
     return result
   }finally{pending=false}
 })
 route('unlink',async()=>{
    if(pending)throw Error('Дождись завершения входа')
    const c=restore()
    save(key,null)
    if(c)try{await request('https://api.soundcloud.com/disconnect',{method:'POST',credentials:'omit',headers:{Authorization:'OAuth '+c.access_token}})}
    catch{throw Error('Локальные данные входа удалены. Отзыв доступа на сайте не подтверждён.')}
 })
 // Access token for sidecar downloads when site cookies are not available.
 async function downloadToken(){
  try{
   const cached=restore()
   if(!cached)return null
   if(cached.expires>Date.now()+60000)return cached.access_token
   if(!configured)return null
   const fresh=await exchange({grant_type:'refresh_token',refresh_token:cached.refresh_token})
   return fresh.access_token
  }catch{return null}
 }
 return {apply,shutdown,downloadToken}
}

