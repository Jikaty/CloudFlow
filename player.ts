import {disk,trackLength,mergeLibrary,synced,pollingDelay,INTERVAL} from './library.mjs'
import {importBatch} from './liked-page.mjs'
import {mix,links} from './core.mjs'
export const api=window.flow
export let s={playlists:[],offline:false,autoSync:true,twoWay:false,remote:[],tracks:[],queue:[],index:0,volume:65,shuffle:false,sourceOrder:[],mode:'random',history:{},pos:0,likes:[],repeat:'off'}
export let view={copies:new Set(),copying:false,roots:[],account:{},downloads:{},downloadDir:'',page:'Главная',query:'',dialog:'',notice:'',busy:false,playing:false,loaded:false,duration:0,serial:0,error:'',settings:{},widget:''}
export let map=new Map()
export const cur=()=>map.get(s.queue[s.index])
const audio=new Audio()
let widgetSample=0,widgetDrift=0

// Only the seek bar reads this clock every frame. Keep persistence on media events.
export function playbackPosition(){
 if(!view.playing)return s.pos
 if(!view.widget)return audio.currentTime
 if(!widgetSample)return s.pos
 // Ease out small timing errors and stop extrapolating if the stream stalls.
 const elapsed=(performance.now()-widgetSample)/1000
 return s.pos+Math.min(0.5,elapsed)+widgetDrift*Math.max(0,1-elapsed/0.25)
}
let recorded=false,timer,toast,revision=0,sub=()=>{},failed=0
export const subscribe=fn=>{sub=fn;return ()=>sub=()=>{}}
export const snapshot=()=>revision
export function update(props={}){
 Object.assign(view,props);revision++;sub()
}
export function save(props={}){
 const previous=props.likes&&s.autoCheck&&view.account.configured?new Set(s.likes):null
 Object.assign(s,props)
 if(props.tracks)map=new Map(s.tracks.map(t=>[t.id,t]))
 if(previous)void inspectLikes(s.likes.filter(id=>!previous.has(id)).map(id=>map.get(id)),true)
 if((props.likes||props.tracks||props.autoCopies)&&s.autoCopies)scheduleCopies()
 api.save(s).catch(e=>note('Не удалось сохранить библиотеку'))
 update()
}
export async function init(){
 let {state,settings}=await api.read()
 Object.assign(s,state);map=new Map(s.tracks.map(t=>[t.id,t]))
 if(s.repeat!=='off'&&s.repeat!=='one')save({repeat:'off'})
 if(typeof s.shuffle!=='boolean')s.shuffle=false
 if(!Array.isArray(s.sourceOrder))s.sourceOrder=[]
 audio.volume=s.volume/100
 update({settings,duration:trackLength(cur())})
 update({roots:await api.roots(),account:await api.account()})
 try{
  const [downloads,downloadDir]=await Promise.all([api.downloadState?.(),api.downloadDir?.('get')])
  update({downloads:downloads||{},downloadDir:downloadDir||''})
 }catch{}
 let imported=[]
 api.importStatus(({state,count=0,rows=[],background=false})=>{
   if(state==='starting'){
     imported=[]
     if(!background)go('Лайкнутые')
     update({transferring:true,transferText:background?'Проверяю новые лайки…':'Загружаю лайки в фоне…'})
     return
   }
   if(rows.length){
     imported.push(...rows.map(t=>t.id))
     const webSeen=[...new Set([...imported,...(s.webSeen||s.likes.filter(id=>map.get(id)?.url))])]
     save({...importBatch(s,rows,imported),webSeen})
   }
   const messages={
     reading:'Найдено треков: '+count+' · Загружаю список…',
     end:'Перенос завершён · Найдено треков: '+count,
     partial:'Загрузка остановилась · Перенесено: '+count+'. Повтори перенос для проверки.',
     stopped:'Перенос остановлен · Найдено: '+count,
     login:'Сессия истекла. Войди через раздел SoundCloud и повтори перенос.',
     error:'Не удалось загрузить лайки. Проверь подключение и повтори перенос.',
     empty:'Не нашёл ссылок на треки. Проверь вход и загрузку страницы «Мои лайки».'
   }
   if(background){
     messages.reading='Проверяю новые лайки…'
     messages.end='Проверено в '+new Date().toLocaleTimeString('ru')+' · Новых треков: '+imported.length
     if(['error','empty','login','partial'].includes(state))blocked=Date.now()+300000
   }
   update({transferring:state==='reading',transferText:messages[state],syncStatus:messages[state]})
   if(state!=='reading'){
     if(!background||imported.length)note(messages[state])
     imported=[]
   }
 })
 api.savedAudio?.(linkAudio)
 await scan()
 if(s.autoCopies)scheduleCopies()
 refreshLikes()
 setInterval(()=>refreshLikes(),INTERVAL)
 setInterval(()=>{if(view.roots.length||s.tracks.some(t=>t.localId||disk(t)||t.missing))scan()},12000)
 window.addEventListener('offline',()=>{stopLikedDownloads();if(view.widget){let resume=view.playing;stop();if(resume)move(1)}update()})
 window.addEventListener('online',()=>{update();refreshLikes()})
 api.downloadProgress?.(job=>{
  if(!job?.url)return
  const prev=view.downloads[job.url]
  update({downloads:{...view.downloads,[job.url]:job}})
  if(view.batch?.current===job.url){
   if(['error','done','cancelled'].includes(job.state))finishLikedDownload(view.batch,job)
   return
  }
  if(job.state==='error'&&prev?.state!==job.state)note('Не удалось скачать: '+(job.message||'ошибка'))
  if(job.state==='cancelled'&&prev?.state!==job.state)note('Скачивание отменено')
 })
 api.track(row=>add([row]))
 api.siteError(note)
 api.key(k=>{if(k==='MediaPlayPause')toggle();if(k==='MediaTrackNext')move(1);if(k==='MediaTrackPrevious')move(-1)})
}
export function note(notice){clearTimeout(toast);update({notice});toast=setTimeout(()=>update({notice:''}),5500)}
export function go(page){update({page,dialog:'',query:'',playlistId:null,picking:false})}
export async function task(fn){
 if(view.busy)return
 update({busy:true})
 try{await fn()}catch(e){note(e.message.split('Error: ').pop())}
 finally{update({busy:false})}
}
export function add(rows){
 if(!rows)return
 if(!rows.length)return note('Не найдено треков. Проверь формат файлов или ссылки.')
 const old=map.size
 save(mergeLibrary(s,rows));go('Все треки');note('Добавлено треков: '+(map.size-old)+' · Всего: '+map.size)
}
export function detachAudio(id){
 const track=map.get(id)
 if(!track?.url||!track.localId)return
 if(cur()?.id===id)stop()
 const {localId,fileDuration,fileStamp,incomplete,manualFile,missing,cover,...online}=track
 save({tracks:s.tracks.map(t=>t.id===id?online:t)})
 update({dialog:''})
 note('Связь убрана. Файл остался на диске.')
}
function linkAudio({url,row}){
 try{
   save(mergeLibrary(s,[],null,{url,row}))
   if(view.download===url&&view.dialog==='Сохранить офлайн')update({dialog:''})
   if(view.batch?.current!==url)note('Доступно офлайн · '+map.get(url).title)
 }catch(e){note(e.message)}
}
export const chooseAudio=url=>task(async()=>{
 const rows=await api.import('single')
 if(rows?.length)linkAudio({url,row:rows[0]})
})
function pendingLike(url){
 const t=map.get(url),state=view.downloads[url]?.state
 return t?.url&&!disk(t)&&(!state||['done','error','cancelled'].includes(state))
}
export function likedDownloads(){
 return [...new Set(s.likes.filter(pendingLike))]
}
export function recoverDownloads(andStart=false){
 return task(async()=>{
  if(view.batch)return
  const matches=await api.recoverDownloads()
  const byUrl=new Map(matches.map(({url,row})=>[url,row]))
  let count=0
  const tracks=s.tracks.map(t=>{
   const row=byUrl.get(t.url)
   if(!row||disk(t)||!s.likes.includes(t.id))return t
   count++
   return {...t,localId:row.id,fileDuration:row.duration,expectedDuration:row.expectedDuration||t.expectedDuration,fileStamp:null,incomplete:false,manualFile:true,missing:false,cover:row.cover}
  })
  if(count)save({tracks})
  if(count||!andStart)note('Привязано файлов из папки загрузок: '+count)
  if(andStart)downloadLikes()
 })
}
function downloadLikes(){
 if(view.batch||offline())return
 const urls=likedDownloads()
 if(!urls.length)return
 const batch={urls,index:0,current:'',saved:0,errors:0,stopping:false,retryTimer:null,retried:false,networkErrors:0,failures:new Map()}
 update({batch,batchSummary:''})
 advanceLikedDownloads(batch)
}
export function stopLikedDownloads(){
 const batch=view.batch
 if(!batch||batch.stopping)return
 batch.stopping=true
 update()
 if(batch.retryTimer){
  clearTimeout(batch.retryTimer)
  batch.retryTimer=null
  return advanceLikedDownloads(batch)
 }
 if(batch.current)cancelDownload(batch.current)
}
function advanceLikedDownloads(batch){
 while(!batch.stopping&&!offline()&&batch.index<batch.urls.length){
  const url=batch.urls[batch.index++]
  if(!pendingLike(url)||!s.likes.includes(url))continue
  batch.current=url
  update()
  api.download(url).catch(e=>{
   if(view.batch===batch&&batch.current===url)finishLikedDownload(batch,{state:'error',message:e.message,fatal:true})
  })
  return
 }
 const reasons=[...batch.failures].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([message,count])=>count+' × '+message)
 update({batch:null,batchSummary:batch.errors?[batch.reason||'Результат загрузки','Скачано: '+batch.saved+' · Ошибок: '+batch.errors,...reasons].join('\n'):''})
 const prefix=batch.stopping||offline()?'Остановлено · ':''
 note(prefix+'Скачано: '+batch.saved+(batch.errors?' · Ошибок: '+batch.errors:'')+(batch.reason?' · '+batch.reason:''))
}
function finishLikedDownload(batch,job){
 if(job.retryable&&!batch.retried&&!batch.stopping&&!offline()){
  batch.retried=true
  batch.current=''
  batch.index--
  batch.retryTimer=setTimeout(()=>{
   batch.retryTimer=null
   if(view.batch===batch)advanceLikedDownloads(batch)
  },3000)
  update()
  return
 }
 batch.retried=false
 batch.networkErrors=job.retryable?batch.networkErrors+1:0
 if(job.state==='done'&&disk(map.get(batch.current)))batch.saved++
 else if(job.state==='cancelled')batch.stopping=true
 else{
  batch.errors++
  const message=job.message||'Не удалось привязать файл'
  batch.failures.set(message,(batch.failures.get(message)||0)+1)
  if(job.fatal||batch.networkErrors>=3||/скачать yt-dlp|запустить yt-dlp|ENOSPC|EACCES|EPERM/i.test(message)){
   batch.reason=batch.networkErrors>=3?'Три сетевые ошибки подряд. Проверь подключение.':'Очередь остановлена'
   batch.stopping=true
  }
 }
 batch.current=''
 advanceLikedDownloads(batch)
}
export const startDownload=url=>task(()=>api.download(url))
export const cancelDownload=url=>{api.downloadCancel(url).catch(()=>{})}
export const chooseDownloadDir=()=>task(async()=>{const dir=await api.downloadDir('choose');update({downloadDir:dir})})
export const importKind=k=>task(async()=>add(await api.import(k)))
export const paste=str=>add(links(str))
let scanning=false,syncing=false,blocked=0
export function offline(){return s.offline||!navigator.onLine}
export async function scan(){
 if(scanning)return
 scanning=true
 try{
   const res=await api.scan()
   if(!res)return
   if(res.copies)update({copies:new Set(res.copies)})
   const missing=new Set(res.missing),checked=new Set(res.checked)
   const dirty=s.tracks.some(t=>checked.has(t.localId||t.id)&&!!t.missing!==missing.has(t.localId||t.id))
   const verified=new Map((res.verified||[]).map(check=>[check.id,check]))
   if(dirty||res.rows.length||verified.size){
     const result=mergeLibrary(s,res.rows,missing)
     for(const track of result.tracks){
       const check=verified.get(track.localId)
       if(!check)continue
       const {id,...status}=check
       Object.assign(track,status)
       if(track.incomplete&&view.downloads[track.url]?.state==='done')delete view.downloads[track.url]
     }
     const previous=disk(cur())
     save(result)
     if(!view.widget){
       if(previous&&cur()?.incomplete&&view.loaded)stop()
       if(!view.loaded||cur()?.localId)update({duration:trackLength(cur())})
     }
     if(res.rows.length)note('Файлов обнаружено или обновлено: '+res.rows.length)
   }
   update({folderStatus:res.failed.length?'Недоступно папок: '+res.failed.length:'Проверено в '+new Date().toLocaleTimeString('ru')})
 }catch{update({folderStatus:'Ошибка проверки папок'})}
 finally{scanning=false}
}
let copying=false,again=false,abort=false,debounce
function scheduleCopies(){
 clearTimeout(debounce)
 debounce=setTimeout(()=>{if(s.autoCopies)copyLikes()},600)
}
export function stopCopies(){
 abort=true;again=false;save({autoCopies:false})
}
export async function copyLikes(){
 if(copying){again=true;return}
 copying=true;abort=false
 const failed=new Set()
 let error=''
 update({copying:true,copyError:''})
 try{
   do{
     again=false
     const ids=s.likes.map(id=>disk(map.get(id))).filter(Boolean)
     for(const id of ids){
       if(abort)break
       if(view.copies.has(id)||failed.has(id))continue
       try{
         await api.copyLiked(id)
         update({copies:new Set([...view.copies,id])})
       }catch(e){
         failed.add(id)
         error=e.message.includes('Недостаточно места')?'Недостаточно места на диске':'Не удалось скопировать файлов: '+failed.size
         if(error.startsWith('Недостаточно')){stopCopies();break}
       }
     }
   }while(again&&!abort)
 }finally{
   copying=false
   update({copyError:error,copying:false})
 }
}
export async function folder(action,root){
 const roots=await api.roots(action,root)
 update({roots})
 await scan()
}
export async function switchOffline(value){
 const resume=value&&view.widget&&view.playing
 if(value){stopLikedDownloads();cancelChecks();if(view.widget)stop()}
 await api.offline(value)
 save({offline:value})
 if(resume){if(disk(cur()))play(s.index,s.pos);else move(1)}
 if(!value)refreshLikes()
}
let nextOAuth=0
export async function refreshLikes(manual=false){
 if(syncing||view.transferring||offline()||!manual&&(!s.autoSync||Date.now()<blocked))return
 syncing=true
 try{
   let account=await api.account()
   update({account})
   if(!manual&&(!account.configured||!account.connected)){
     if(s.webImportedAt&&s.autoSync&&!view.transferring)await api.importSite(true)
     return
   }
   if(!manual&&Date.now()<nextOAuth)return
   nextOAuth=Date.now()+300000
   update({syncStatus:manual&&!account.connected?'Подтверди подключение в браузере…':'Проверяю лайки…'})
   const rows=await api.likes(!manual)
   if(offline())return
   if(rows){
     const old=new Set(s.remote)
     const count=rows.filter(t=>!old.has(t.id)).length
     let available=0
     const clean=rows.map(({downloadable,...t})=>{
      if(typeof downloadable==='boolean'){
       checks.set(t.url,downloadable)
       if(s.autoCheck&&downloadable&&!old.has(t.id)&&!disk(map.get(t.id)))available++
      }
      return t
     })
     save(synced(s,clean))
     if(manual||count)note('Лайков SoundCloud: '+rows.length+' · Новых: '+count+(available?' · Можно скачать на сайте: '+available:''))
   }
   update({account:await api.account(),syncStatus:'Проверено в '+new Date().toLocaleTimeString('ru')})
   blocked=0
 }catch(e){
   blocked=Date.now()+pollingDelay(e)-1000
   const msg=/429/.test(String(e))?'Лимит SoundCloud. Пауза 15 минут.':e.message.split('Error: ').pop()
   update({syncStatus:msg,account:await api.account()})
   if(manual)note(msg)
 }finally{syncing=false}
}
export async function like(id){
 let t=map.get(id)
 if(!t)return
 let value=!s.likes.includes(id)
 if(t.url&&s.twoWay&&view.account?.connected){
   if(offline())return note('Для изменения лайка в SoundCloud нужен интернет')
   if(syncing)return note('Дождись завершения синхронизации')
   syncing=true
   try{
     const urn=await api.changeLike({url:t.url,urn:t.urn,value})
     if(!map.has(id))return
     map.get(id).urn=urn
     s.remote=value?[id,...s.remote.filter(x=>x!==id)]:s.remote.filter(x=>x!==id)
   }catch(e){return note('Лайк не изменён. '+e.message.split('Error: ').pop())}
   finally{syncing=false}
 }
 save({likes:value?[id,...s.likes]:s.likes.filter(x=>x!==id)})
}

export function remove(id){
 let idx=s.queue.indexOf(id),current=cur()?.id===id
 if(current)stop()
 let history={...s.history};delete history[id]
 const playlists=s.playlists.map(p=>({...p,ids:p.ids.filter(x=>x!==id)}))
 save({playlists,tracks:s.tracks.filter(t=>t.id!==id),queue:s.queue.filter(x=>x!==id),sourceOrder:(s.sourceOrder||[]).filter(x=>x!==id),index:current?0:s.index-Number(idx>=0&&idx<s.index),likes:s.likes.filter(x=>x!==id),history})
 if(current)save({queue:[],pos:0})
}
function send(cmd,n=0){document.querySelector('#widget')?.contentWindow.postMessage({cmd,n},'flow://bridge')}
function started(){
 clearTimeout(timer);failed=0
 if(!recorded&&cur()){
   recorded=true
   let id=cur().id
   s.history[id]={count:(s.history[id]?.count||0)+1,last:Date.now()}
   save()
 }
 update({playing:true,error:''})
}
function stop(){
 widgetSample=0
 clearTimeout(timer);audio.pause();audio.removeAttribute('src');audio.load()
 update({loaded:false,playing:false,duration:0,widget:'',error:''})
}
function fail(){
 clearTimeout(timer)
 let error=view.widget?'Не удалось воспроизвести трек SoundCloud. Проверь подключение или нажми «Слушать» ещё раз.':'Файл недоступен или формат не поддерживается.'
 update({playing:false,loaded:false,error});note(error)
 if(++failed<3&&s.index+1<s.queue.length)timer=setTimeout(()=>move(1,true),2500)
}
export function play(i,offset=0,forceWeb=false){
 let t=map.get(s.queue[i])
 if(!t)return
 if(!disk(t)&&(!t.url||offline()))return note('Трек недоступен офлайн')
 stop();recorded=false
 save({index:i,pos:offset})
 let serial=view.serial+1
 const web=t.url&&(!disk(t)||forceWeb)
 update({serial,loaded:true,duration:web?t.expectedDuration||t.duration||0:trackLength(t)})
 if(web){
  update({widget:'flow://bridge/widget.html#'+encodeURIComponent(JSON.stringify([t.url,s.volume]))})
  timer=setTimeout(fail,22000)
 }else{
   audio.src='flow://home/audio/'+disk(t)
   // Older linked files may have a cached stream duration from the first fragment.
   if(t.localId&&!t.fileDuration&&!t.incomplete)api.fileDuration(t.localId).then(seconds=>{
     const current=cur()
     if(!Number.isFinite(seconds)||seconds<=0||serial!==view.serial||!view.loaded||view.widget||current?.localId!==t.localId)return
     current.fileDuration=seconds
     view.duration=seconds
     save()
   }).catch(()=>{})
   if(offset)audio.currentTime=offset
   audio.play().catch(e=>{
     if(serial!==view.serial||e.name==='AbortError'||!view.loaded)return
     if(t.url&&!offline())play(s.index,offset,true)
     else fail()
   })
 }
}

function tick(time,force=false){
 const changed=Math.floor(time)!==Math.floor(s.pos)
 const write=Math.floor(time/5)!==Math.floor(s.pos/5)
 s.pos=time
 if(write||force)api.position(time)
 if(changed||force||!view.playing)update()
}
audio.onplaying=started
audio.ontimeupdate=()=>{if(audio.hasAttribute('src')&&view.loaded&&!view.widget)tick(audio.currentTime)}
audio.onpause=()=>{
 if(view.widget||!audio.paused||!view.loaded||!audio.hasAttribute('src'))return
 s.pos=audio.currentTime
 update({playing:false})
 api.position(s.pos)
}
function rememberDuration(value){
 if(!view.loaded||!cur()||!Number.isFinite(value)||value<=0)return
 const track=cur()
 if(!view.widget&&track.localId&&track.fileDuration)return
 if(!track.duration&&!track.localId){
   track.duration=value
   save()
 }
 update({duration:value})
}
audio.ondurationchange=()=>{if(!view.widget&&audio.hasAttribute('src'))rememberDuration(audio.duration)}
audio.onended=()=>move(1,true)
window.addEventListener('message',e=>{
 if(e.origin!=='flow://bridge'||!e.source||e.source!==document.querySelector('#widget')?.contentWindow)return
 let {type,value}=e.data
 if(type==='ready'){if(s.pos)send('seek',s.pos);send('vol',s.volume)}
 if(type==='failed'&&view.loaded)fail()
 if(type==='play')started()
 if(type==='pause'){
  s.pos=playbackPosition()
  widgetSample=0
  update({playing:false})
  api.position(s.pos)
 }
 if(type==='time'&&Number.isFinite(value)){
  if(value!==s.pos){
   const drift=playbackPosition()-value
   widgetDrift=widgetSample&&Math.abs(drift)<0.2?drift:0
   widgetSample=view.playing?performance.now():0
  }
  tick(value)
 }
 if(type==='duration'&&view.widget)rememberDuration(value)
 if(type==='end')move(1,true)
})
export function start(rows=s.tracks,shuffle=true,index=0){
 if(!rows.length)return update({dialog:'Добавить музыку'})
 let chosen=rows[index]
 const ids=rows.filter(t=>disk(t)||t.url&&!offline()).map(t=>t.id)
 if(!ids.length)return note('Нет доступных файлов. Добавь папку с музыкой.')
 if(!shuffle&&!ids.includes(chosen.id))return note('Трек недоступен офлайн')
 const mixed=shuffle||s.shuffle
 const queue=mixed?(shuffle?mix(ids,s.mode,s.history):[chosen.id,...mix(ids.filter(id=>id!==chosen.id),s.mode,s.history)]):ids
 failed=0
 save({shuffle:mixed,sourceOrder:mixed?ids:[],queue})
 play(mixed?0:ids.indexOf(chosen.id))
}
const playable=t=>!!t&&(disk(t)||!!t.url&&!offline())
export function* neighbours(direction){
 for(let index=s.index+direction;index>=0&&index<s.queue.length;index+=direction){
  if(playable(map.get(s.queue[index])))yield index
 }
}
export function move(d,auto=false){
 if(!cur())return
 if(auto&&s.repeat==='one'&&playable(cur()))return play(s.index)
 const next=neighbours(d).next().value
 if(next!==undefined)return play(next)
 if(!auto)return note('Больше нет доступных треков в этом направлении')
 stop();save({pos:0,queue:[],index:0});note('Очередь закончилась')
}
export function toggleRepeat(){
 save({repeat:s.repeat==='one'?'off':'one'})
}

export function toggle(){
 if(!cur())return start()
 if(!view.loaded){if(offline()&&!disk(cur()))return move(1);return play(s.index,s.pos)}
 if(view.widget)send('toggle')
 else if(audio.paused)audio.play().catch(fail)
 else audio.pause()
}
export function volume(n){audio.volume=n/100;send('vol',n);save({volume:n})}
export function seek(n){
 if(view.loaded){
  if(view.widget){widgetSample=0;send('seek',n)}
  else audio.currentTime=n
 }
 tick(n,true)
}
export function nextTrack(track){
 if(!cur())return start([track],false)
 if(track.id===cur().id)return
 if(!disk(track)&&(!track.url||offline()))return note('Трек недоступен офлайн')
 const current=cur().id
 const queue=s.queue.filter(id=>id!==track.id)
 const index=queue.indexOf(current)
 queue.splice(index+1,0,track.id)
 if(s.shuffle){
  const order=(s.sourceOrder||[]).filter(id=>id!==track.id)
  order.splice(order.indexOf(current)+1,0,track.id)
  save({queue,index,sourceOrder:order})
 }else save({queue,index})
 note('Следующим играет «'+track.title+'»')
}
export function toggleShuffle(){
 if(!cur())return start()
 const current=cur().id
 if(!s.shuffle){
  save({shuffle:true,sourceOrder:s.queue,queue:[...s.queue.slice(0,s.index+1),...mix(s.queue.slice(s.index+1),s.mode,s.history)]})
  return
 }
 const remaining=new Set(s.queue)
 const queue=(s.sourceOrder||[]).filter(id=>remaining.delete(id))
 queue.push(...remaining)
 save({shuffle:false,sourceOrder:[],queue,index:Math.max(0,queue.indexOf(current))})
}
export function reshuffle(){
 const sourceOrder=s.shuffle&&s.sourceOrder?.length?s.sourceOrder:s.queue
 save({shuffle:true,sourceOrder,queue:[...s.queue.slice(0,s.index+1),...mix(s.queue.slice(s.index+1),s.mode,s.history)]})
 note('Остаток очереди перемешан')
}
export function reorder(a,b){
 if(a<=s.index||b<=s.index||a>=s.queue.length||b>=s.queue.length)return
 let q=s.queue.slice();q.splice(b,0,...q.splice(a,1));save({queue:q})
}


export const checks=new Map()
const backlog=new Map()
let running=false,generation=0
export function cancelChecks(){
 generation++
 backlog.clear()
 update({checkCount:0,checkMessage:'Проверка остановлена'})
}
export async function inspectLikes(rows,automatic=false){
 if(!view.account.configured||offline())return
 for(const t of rows)if(t?.url&&!disk(t)&&(!automatic||!checks.has(t.url)))backlog.set(t.url,automatic)
 if(running)return
 running=true
 let failures=0
 try{
  while(backlog.size&&!offline()&&view.account.configured){
   const [url,notify]=backlog.entries().next().value
   const gen=generation
   update({checkCount:backlog.size,checkMessage:''})
   try{
    const flag=await api.catalog({kind:'check',url})
    if(gen!==generation)continue
    checks.set(url,flag)
    failures=0
    if(notify&&flag===true&&s.likes.includes(url))note('Загрузка разрешена на SoundCloud · '+map.get(url)?.title)
   }catch(e){
    if(gen!==generation)continue
    if(/429|401|403/.test(e.message)||++failures>=3){
     update({checkMessage:/429/.test(e.message)?'Лимит SoundCloud. Повтори через 15 минут.':'Проверка прервана. Проверь подключение и ключи.'})
     break
    }
    checks.delete(url)
   }
   backlog.delete(url)
   update({checkCount:backlog.size})
   if(backlog.size)await new Promise(r=>setTimeout(r,1500))
  }
 }finally{
  running=false;backlog.clear()
  update({checkCount:0,checkMessage:view.checkMessage||'Проверка завершена'})
 }
}
export function keepTrack(t){
 if(!map.has(t.id)){
  const {id,url,title,artist,urn}=t
  save(mergeLibrary(s,[{id,url,title,artist,urn}]))
 }
}
