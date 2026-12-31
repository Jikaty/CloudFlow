import {Artwork,coverSource,preloadArtwork} from './CoverImage'
import {ApiSettings,Availability,Explore,discover,activeDownload,downloadLabel} from './Explore'
import {Compass,Radio} from 'lucide-react'
import {Duration,preloadDuration,usePlayerLength} from './Duration'
import {ListPlus,Download,Ellipsis} from 'lucide-react'
import {nextTrack,toggleRepeat,neighbours,playbackPosition} from './player'
import {disk} from './library.mjs'
import {WifiOff,HardDrive,FileX} from 'lucide-react'
import {likedDownloads,recoverDownloads,stopLikedDownloads,copyLikes,stopCopies,scan,folder,refreshLikes,switchOffline,offline,startDownload,cancelDownload,chooseDownloadDir} from './player'
import React,{useEffect,useLayoutEffect,useState,useSyncExternalStore,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Home,LibraryBig,Heart,History,ListMusic,Settings2,Search,Plus,Play,Pause,SkipBack,SkipForward,Shuffle,Repeat,Volume2,VolumeX,Music2,Cloud,Folder,FolderPlus,FileAudio,ChevronRight,ChevronUp,ChevronDown,X,ExternalLink,Trash2,SlidersHorizontal,Link,FileUp,AudioLines,Globe,Check,Disc3} from 'lucide-react'
import '@fontsource-variable/manrope'
import './style.css'
import {Wave} from './Wave'
import {s,view as v,api,subscribe,snapshot,init,cur,map,update,save,go,add,paste,task,note,detachAudio,chooseAudio,importKind,like,remove,start,play,move,volume,seek,toggle,toggleShuffle,reshuffle,reorder} from './player'
const names=['Главная','Все треки','Лайкнутые','История','Очередь','SoundCloud','На компьютере','Настройки','Коллекция','Обзор','Офлайн-копии']
const icons=[Home,Music2,Heart,History,ListMusic,Cloud,Folder,Settings2,LibraryBig,Compass,HardDrive]
const open=dialog=>update({dialog})
const addDialog=()=>open('Добавить музыку')
function clock(n=0){
 const minutes=Math.floor(n/60),seconds=String(Math.floor(n%60)).padStart(2,'0')
 return (minutes>=60?Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0'):minutes)+':'+seconds
}
function Btn({i:I,tip,fn,active=false,pressed,size=20,fill=false,cls='',disabled=false}){
 return <button aria-pressed={pressed} aria-label={tip} disabled={disabled} title={tip} onClick={fn} className={'icon '+cls+(active?' active':'')}><I size={size} fill={fill?'currentColor':'none'}/></button>
}
function Nav(){
 return <aside><div className="brand"><img src="icon.png"/>CloudFlow</div>
 {[0,9,2,8,3,10,7].map(i=>{
 const I=icons[i]
 const selected=!v.query&&v.page===names[i]
 return <button key={i} className={(selected?'selected ':'')+(i===7?'bottom':'')} onClick={()=>i===9?discover():go(names[i])}><I size={20}/>{names[i]}</button>
 })}</aside>
}
function Mode(){
 return <div className="modes">{['Случайный','Умный'].map((l,i)=><button key={i} className={s.mode===['random','smart'][i]?'chosen':''} onClick={()=>save({mode:['random','smart'][i]})}>{l}</button>)}</div>
}
function Dashboard(){
 return <><section className="hero"><Wave/><div className="center">
 <button className="mix" onClick={()=>start()}><span><Play size={31} fill="currentColor"/></span>Мой микс</button>
 <p>{s.tracks.length?offline()?'Только музыка с компьютера':'Все треки без повторов':'Добавь музыку, чтобы запустить микс'}</p>
 <button className="pill" onClick={()=>open('Настроить микс')}><SlidersHorizontal size={16}/> Настроить</button></div></section>
 <div className="heading"><h2>Моя музыка</h2><button className="allTracks" onClick={()=>discover()}><Compass size={17}/>Обзор</button><button className="allTracks" onClick={()=>go(names[1])}>Все треки<ChevronRight size={17}/></button></div>
 <div className="cards">{[2,5,6].map((i,j)=>{
 let I=icons[i],n=i===2?s.likes.length:s.tracks.filter(t=>i===5?t.url:disk(t)).length
 return <button key={i} className={'card c'+j} onClick={()=>n?go(names[i]):i===5?open('SoundCloud'):i===6?addDialog():go(names[2])}>
 <b>{names[i]}</b><span>{n?'Треков: '+n:['Избранные треки','Импорт лайков','Файлы и папки'][j]}</span><div className="art"><I size={106} strokeWidth={1.6} fill="currentColor"/></div></button>
 })}</div>
 <div className="heading"><h2>Недавно играло</h2>{Object.keys(s.history).length>0&&<Btn i={ChevronRight} tip="История" fn={()=>go('История')}/>}</div>
 {Object.keys(s.history).length?<Rows rows={historyRows().slice(0,5)}/>:<div className="hint"><History size={22}/>Здесь появятся прослушанные треки</div>}</>
}
function historyRows(){return Object.keys(s.history).sort((a,b)=>s.history[b].last-s.history[a].last).map(id=>map.get(id)).filter(Boolean)}
function Cover({t,player}){
 const I=t?(t.url?Cloud:Music2):Disc3
 const src=coverSource(t)
 return <div className="cover" style={t?{background:'linear-gradient(130deg,hsl('+(t.title.length*33%360)+' 55% 52%),#272434)'}:{}}><I size={22}/>{src&&<Artwork key={src} src={src} player={player}/>}</div>
}
function Info({t,player=false}){
 return <><Cover t={t} player={player}/><div className="info"><strong>{t?.title||'Ничего не играет'}</strong><span>{t?.incomplete&&'Не скачано · '}{t?.artist||'CloudFlow'}</span></div></>
}
function TrackMenu({t,playlist,queue,current}){
 const ref=useRef(null)
 useEffect(()=>{
   const menu=ref.current
   const close=e=>{if(menu.matches(':popover-open')&&(e.type==='resize'||e.target.tagName==='ARTICLE'&&Math.abs(e.target.scrollTop-Number(menu.dataset.scroll))>2))menu.hidePopover()}
   window.addEventListener('scroll',close,true)
   window.addEventListener('resize',close)
   return ()=>{window.removeEventListener('scroll',close,true);window.removeEventListener('resize',close)}
 },[])
 function toggleMenu(e){
   const menu=ref.current
   if(menu.matches(':popover-open'))return menu.hidePopover()
   const rect=e.currentTarget.getBoundingClientRect()
   menu.dataset.scroll=String(menu.closest('article').scrollTop)
   menu.style.left='0px'
   menu.style.top='0px'
   menu.showPopover()
   menu.style.left=Math.max(8,rect.right-menu.offsetWidth)+'px'
   menu.style.top=(rect.bottom+menu.offsetHeight+12<innerHeight?rect.bottom+4:Math.max(8,rect.top-menu.offsetHeight-4))+'px'
   menu.querySelector('button:not(:disabled)')?.focus({preventScroll:true})
 }
 function action(Icon,label,fn,disabled=false){
  return <button disabled={disabled} onClick={()=>{ref.current.hidePopover();fn()}}><Icon size={17}/>{label}</button>
 }
 return <>
  <button className="icon more" aria-label="Действия с треком" title="Действия с треком" onClick={toggleMenu}><Ellipsis size={21}/></button>
  <div ref={ref} popover="auto" className="trackMenu">
   {t.url&&!offline()&&action(Radio,'Найти похожие',()=>discover(t))}
   {action(ListPlus,'Добавить в плейлист',()=>update({dialog:'Добавить в плейлист',addId:t.id}))}
   {action(Play,'Играть следующим',()=>nextTrack(t),current||!cur()||(!disk(t)&&offline()))}
   {t.url&&!disk(t)&&action(Download,'Сохранить офлайн',()=>update({dialog:'Сохранить офлайн',download:t.url}))}
   {t.url&&disk(t)&&action(HardDrive,'Локальная копия',()=>update({dialog:'Локальная копия',download:t.url}))}
   {t.url&&disk(t)&&!offline()&&action(ExternalLink,'Открыть в SoundCloud',()=>api.open(t.url))}
   {playlist&&action(X,'Убрать из плейлиста',()=>toggleMember(playlist,t.id))}
   {!queue&&!playlist&&v.page==='Все треки'&&!v.query&&action(X,'Убрать из библиотеки',()=>update({dialog:'Убрать из библиотеки?',remove:t.id}))}
  </div>
 </>
}

function Rows({rows,queue=false,playlist=null,picking=false}){
 const height=62,buffer=6,box=useRef(null)
 const [range,setRange]=useState([0,24])
 const favourites=React.useMemo(()=>new Set(s.likes),[s.likes])
 React.useLayoutEffect(()=>{
   const list=box.current,scroller=list.closest('article')
   let frame=0
   function measure(){
     frame=0
     const top=scroller.getBoundingClientRect().top-list.getBoundingClientRect().top
     const first=Math.max(0,Math.floor(top/height)-buffer)
     const last=Math.min(rows.length,Math.max(0,Math.ceil((top+scroller.clientHeight)/height)+buffer))
     setRange(old=>old[0]===first&&old[1]===last?old:[first,last])
   }
   function schedule(){if(!frame)frame=requestAnimationFrame(measure)}
   measure()
   const ro=new ResizeObserver(schedule)
   for(const node of [scroller,...scroller.children])ro.observe(node)
   scroller.addEventListener('scroll',schedule,{passive:true})
   return ()=>{ro.disconnect();cancelAnimationFrame(frame);scroller.removeEventListener('scroll',schedule)}
 },[rows.length])
 const [from,to]=range
 return <div ref={box} className="windowList" role="list" style={{height:height*rows.length}}>
 {rows.slice(from,to).map((t,k)=>{
 let i=from+k,id=t.id,yes=favourites.has(id),current=cur()?.id===id,idx=i+s.index
 if(picking){
   const chosen=playlist.ids.includes(id)
   return <div key={id} className="row" style={{top:i*height,height}}>
     <button className="track" aria-pressed={chosen} onClick={()=>toggleMember(playlist,id)}>
       <Info t={t}/>{chosen?<Check className="active"/>:<Plus/>}
     </button>
   </div>
 }
 return <div key={id} role="listitem" aria-posinset={i+1} aria-setsize={rows.length} style={{top:i*height,height}} className={'row '+(current?'now':'')+(!disk(t)&&(offline()||!t.url)?' dim':'')}>
 <button className="track" onClick={()=>current?toggle():queue?play(idx):start(rows,false,i)}>
 <em>{current?<AudioLines size={17}/>:i+1}</em><Info t={t}/></button>
 {playlist&&rows.length>1&&<><Btn i={ChevronUp} disabled={i===0} tip="Выше в плейлисте" fn={()=>shiftSong(playlist,i,-1)}/><Btn i={ChevronDown} disabled={i===rows.length-1} tip="Ниже в плейлисте" fn={()=>shiftSong(playlist,i,1)}/></>}
 {v.page==='История'&&!v.query&&<small title="Последнее прослушивание">{new Date(s.history[id].last).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small>}
 {queue&&i>0&&<><Btn i={ChevronUp} disabled={i===1} tip="Поднять" fn={()=>reorder(idx,idx-1)}/><Btn i={ChevronDown} disabled={i===rows.length-1} tip="Опустить" fn={()=>reorder(idx,idx+1)}/><Btn i={X} tip="Убрать из очереди" fn={()=>save({queue:s.queue.filter(x=>x!==id)})}/></>}
 {t.incomplete&&t.url?<button className="icon unavailable" title="Не скачано · неполный файл" aria-label="Не скачано" onClick={()=>update({dialog:'Сохранить офлайн',download:t.url})}><FileX size={17}/></button>:disk(t)&&t.url?<button className="icon available" title="Доступен офлайн" aria-label="Локальная копия" onClick={()=>update({dialog:'Локальная копия',download:t.url})}><HardDrive size={17}/></button>:<span className={disk(t)?'available':'unavailable'} title={disk(t)?'Доступен офлайн':t.url?'Только онлайн':'Файл не найден'}>{disk(t)?<HardDrive size={17}/>:t.url?<Cloud size={17}/>:<FileX size={17}/>}</span>}
 <Btn i={Heart} tip={yes?'Снять отметку':'Нравится'} fn={()=>like(id)} active={yes} fill={yes} size={18}/>
 <Duration track={t} clock={clock}/>
 <TrackMenu t={t} playlist={playlist} queue={queue} current={current}/>
 </div>})}</div>
}
function shiftSong(list,i,step){
 const ids=list.ids.slice()
 ids.splice(i+step,0,...ids.splice(i,1))
 save({playlists:s.playlists.map(p=>p.id===list.id?{...p,ids}:p)})
}
function toggleMember(list,id){
 const ids=list.ids.includes(id)?list.ids.filter(item=>item!==id):[...list.ids,id]
 save({playlists:s.playlists.map(p=>p.id===list.id?{...p,ids}:p)})
}
function Collection(){
 const [filter,setFilter]=useState('')
 React.useLayoutEffect(()=>{document.querySelector('article').scrollTop=0},[filter,v.picking])
 const list=s.playlists.find(p=>p.id===v.playlistId)
 const create=<button className="yellow" onClick={()=>update({dialog:'Новый плейлист',addId:null})}><Plus size={18}/>Создать плейлист</button>
 if(!s.playlists.length)return <section className="firstList">
   <div className="albumIcon"><ListMusic size={44}/></div>
   <h2>Создай свой первый плейлист</h2>{create}
 </section>
 if(!list)return <>
   <div className="listTitle"><h1>Коллекция</h1>{create}</div>
   <section className="albums">{s.playlists.map((p,i)=>
     <button key={p.id} onClick={()=>update({playlistId:p.id,picking:false})}>
       <div className={'albumIcon c'+i%3}><ListMusic size={32}/></div>
       <div className="info"><strong>{p.name}</strong><span>Треков · {p.ids.length}</span></div>
       <ChevronRight size={18}/>
     </button>)}</section>
 </>
 const tracks=list.ids.map(id=>map.get(id)).filter(Boolean)
 const query=filter.trim().toLowerCase()
 const matches=!v.picking?[]:!query?s.tracks:s.tracks.filter(t=>(t.artist+' '+t.title).toLowerCase().includes(query))
 return <>
   <button className="pill" onClick={()=>go('Коллекция')}>← Все плейлисты</button>
   <div className="listTitle"><h1>{list.name} <span>{tracks.length}</span></h1>
     <Btn i={Trash2} tip="Удалить плейлист" fn={()=>open('Удалить плейлист?')}/>
   </div>
   <div className="flex">
    {v.picking?<><input className="songSearch" autoFocus placeholder="Название или исполнитель" value={filter} onChange={e=>setFilter(e.target.value)}/>
     <button className="yellow" onClick={()=>update({picking:false})}>Готово</button></>:<>
     {tracks.length>0&&<><button className="yellow" onClick={()=>start(tracks,false,Math.max(0,tracks.findIndex(t=>disk(t)||t.url&&!offline())))}><Play size={16}/>Слушать</button>
     <button className="pill" onClick={()=>start(tracks)}><Shuffle size={16}/>Перемешать</button></>}
     <button className={tracks.length?'pill':'yellow'} onClick={()=>{setFilter('');update({picking:true})}}><Plus size={16}/>Добавить треки</button>
     <button className="pill" onClick={()=>open('Переименовать')}>Переименовать</button>
    </>}
   </div>
   {v.picking&&!s.tracks.length?<button className="pill" onClick={addDialog}>Добавить музыку</button>:
     v.picking&&!matches.length?<p>Ничего не найдено</p>:<Rows key={v.picking?'pick'+filter:'play'} playlist={list} picking={v.picking} rows={v.picking?matches:tracks}/>}
 </>
}
function Transfer(){
 if(offline())return null
 return <section className="transfer">
 <button className={v.transferring?'pill':'yellow'} onClick={()=>v.transferring?api.stopSite():api.importSite()}>
 {v.transferring?<X size={16}/>:<Heart size={16}/>}{v.transferring?'Остановить':s.webImportedAt?'Обновить лайки':'Перенести лайки'}</button>
 <div aria-live="polite">{v.transferText||(s.webImportedAt?'Лайки сохранены. Настройки фоновой проверки — в разделе «Настройки».':'Войди один раз в SoundCloud. Во время переноса окно сайта можно закрыть.')}</div>
 </section>
}
function OfflineLikes({all,filter,setFilter}){
 const local=all.filter(t=>disk(t))
 const saved=local.filter(t=>v.copies.has(disk(t))).length
 const need=all.length-local.length
 return <section className="copies">
   <div className="flex"><b>Копии на ПК · {saved} из {all.length}</b>
    <button className="pill" aria-pressed={filter} onClick={()=>setFilter(!filter)}>{filter?'Показать все':'Без файла · '+need}</button>
    <Btn i={Folder} tip="Открыть папку копий" fn={()=>task(()=>api.copyFolder())}/>
   </div>
   <progress max={all.length||1} value={saved}/>
   <p>Копируем аудио из твоих папок в CloudFlow. Можно отключить внешний диск после копирования. Файлы занимают место на ПК и остаются после снятия лайка.</p>
   <div className="flex">
     <button className="pill" onClick={()=>task(()=>folder('add'))}><FolderPlus size={16}/>Подключить папку</button>
     {v.copying?<button className="yellow" onClick={stopCopies}>Остановить</button>:<button className="yellow" disabled={saved===local.length} onClick={()=>copyLikes()}>Скопировать доступные · {local.length-saved}</button>}
     <label><input type="checkbox" checked={!!s.autoCopies} onChange={()=>s.autoCopies?stopCopies():save({autoCopies:true})}/> Автокопирование лайков</label>
   </div>
   {v.copyError&&<p role="alert">{v.copyError}</p>}
 </section>
}
function DownloadLikes(){
 const batch=v.batch
 const count=React.useMemo(()=>batch?0:likedDownloads().length,[batch,s.likes,s.tracks,v.downloads])
 if(batch){
  const percent=v.downloads[batch.current]?.percent
  return <button className="pill dlActive" aria-label="Остановить скачивание лайков" title="Остановить скачивание лайков" disabled={batch.stopping} onClick={stopLikedDownloads}>
   <X size={16}/>{batch.stopping?'Остановка…':batch.retryTimer?'Повтор через 3 с…':'Скачиваю · '+batch.index+' из '+batch.urls.length+(percent!=null?' · '+Math.round(percent)+'%':'')}
  </button>
 }
 if(!count)return null
 return <button className="pill" disabled={offline()||v.busy} title={offline()?'Выключи офлайн-режим':'Скачать лайкнутые без локальной копии в '+v.downloadDir} onClick={()=>recoverDownloads(true)}>
  <Download size={17}/>Скачать все · {count}
 </button>
}
function Library(){
 let page=v.query?'Поиск':v.page,i=names.indexOf(page),queue=i===4
 let rows=React.useMemo(()=>queue?s.queue.slice(s.index).map(id=>map.get(id)):i===3?historyRows():i===2?s.likes.map(id=>map.get(id)):s.tracks.filter(t=>i===5?t.url:i===6?disk(t):(t.artist+' '+t.title).toLowerCase().includes(v.query.toLowerCase())),[i,v.query,s.queue,s.index,s.history,s.likes,s.tracks,v.playing])
 React.useLayoutEffect(()=>{if(v.query)document.querySelector('article').scrollTop=0},[v.query])
 const [missingOnly,setMissingOnly]=useState(false)
 const [toolsOpen,setToolsOpen]=useState(!!v.showTools)
 useEffect(()=>{v.showTools=false},[])
 const all=rows
 if(i===2&&missingOnly)rows=rows.filter(t=>!disk(t))
 return <><h1>{page} <span>{rows.length}</span></h1>
 {v.query&&<button className="pill" onClick={()=>discover(null,v.query)}><Cloud size={18}/>Искать в SoundCloud</button>}
 {i===3&&!rows.length&&s.tracks.length>0&&<button className="yellow" onClick={()=>start()}><Play size={16}/>Запустить микс</button>}
 {queue&&rows.length>0&&<p className="queueLabel">Сейчас играет · Далее {rows.length-1}</p>}
 {i===2&&<>
 {(!s.webImportedAt||v.transferring)&&<Transfer/>}
 <details open={toolsOpen} className="likeTools" onToggle={e=>{setToolsOpen(e.currentTarget.open);if(!e.currentTarget.open)setMissingOnly(false)}}>
 <summary>{offline()?'Копии на ПК':'Импорт и офлайн-копии'}</summary>
 {toolsOpen&&!!s.webImportedAt&&!v.transferring&&<Transfer/>}
 {toolsOpen&&<button className="pill" disabled={v.busy||!!v.batch} onClick={()=>recoverDownloads()}><Download size={16}/>Найти скачанные файлы</button>}
 {toolsOpen&&<OfflineLikes all={all} filter={missingOnly} setFilter={setMissingOnly}/>}
 </details></>}
 {i===5&&<button className="pill" onClick={()=>open('SoundCloud')}><Cloud size={18}/>Аккаунт и импорт</button>}<div className="flex">{i===6&&<button className="pill" onClick={()=>task(()=>folder('add'))}><FolderPlus size={16}/>Следить за папкой</button>}{rows.length>(queue?2:0)&&<button className="yellow" onClick={()=>queue?reshuffle():start(rows)}><Shuffle size={18}/>{queue?'Перемешать оставшиеся':'Перемешать'}</button>}
 {i===2&&<DownloadLikes/>}
 {!queue&&i!==2&&i!==3&&<button className="pill" onClick={addDialog}><Plus size={18}/>Добавить музыку</button>}
 {i===3&&!s.tracks.length&&<button className="yellow" onClick={addDialog}><Plus size={18}/>Добавить музыку</button>}</div>
 {i===2&&v.batchSummary&&<p role="status" style={{whiteSpace:'pre-line',overflowWrap:'anywhere'}}>{v.batchSummary}</p>}
 {rows.length?<Rows key={page+v.query} rows={rows} queue={queue}/>:<div className="empty"><Disc3 size={55}/><h3>{v.query?'Ничего не найдено':i===2&&missingOnly?'Нет лайков без файла':i===2?'Нажми на сердечко рядом с треком':queue?'Запусти микс, чтобы создать очередь':i===3?'История пока пуста':'Здесь пока нет музыки'}</h3></div>}</>
}
function StoragePanel(){
 const connected=v.account?.connected&&v.account?.configured
 return <section className="storage">
 <h2>Офлайн и папки</h2>
 <label><input type="checkbox" checked={s.offline} onChange={()=>switchOffline(!s.offline)}/> Только локальные файлы</label>
 <p>Проверяем выбранные папки и подпапки каждые 12 секунд. Одинаковые название и исполнитель связывают файл с треком. Если известны обе длительности, допустимая разница — 3 секунды.</p>
 {v.roots.map(root=><div key={root} className="root"><Folder size={17}/><span>{root}</span><Btn i={X} tip="Перестать отслеживать" fn={()=>folder('drop',root)}/></div>)}
 <div className="flex"><button className="yellow" onClick={()=>task(()=>folder('add'))}><FolderPlus size={16}/>Добавить папку</button>
 <button className="pill" onClick={()=>scan()}>Проверить сейчас</button></div>
 <p>{v.folderStatus} · На диске {s.tracks.filter(disk).length} из {s.tracks.length}</p>
 <h2>Лайки SoundCloud</h2>
 <label><input type="checkbox" checked={s.autoSync} onChange={()=>{save({autoSync:!s.autoSync});if(s.autoSync)refreshLikes()}}/> Проверять новые лайки {connected?'раз в 5 минут':'каждую минуту'}</label>
 <label><input type="checkbox" disabled={!connected} checked={connected&&s.twoWay||false} onChange={()=>save({twoWay:!s.twoWay})}/> Отправлять мои лайки и снятие лайков в SoundCloud</label>
 <p>{offline()?'Синхронизация приостановлена в офлайн-режиме.':connected?v.syncStatus||'Аккаунт подключён':!s.autoSync?'Автопроверка выключена.':s.webImportedAt?v.syncStatus||'Проверяем новые лайки в фоне. Для отправки изменений в SoundCloud нужен OAuth.':'Для фоновой проверки один раз нажми «Перенести лайки» в разделе «Лайкнутые».'}</p>
 {connected&&<button disabled={offline()} className="pill" onClick={()=>refreshLikes(true)}>Сверить лайки сейчас</button>}
 </section>
}

function Settings(){
 let [p,set]=useState(v.settings),[status,mark]=useState('')
 function edit(obj){set({...p,...obj});mark('')}
 let manual=['socks5','http'].includes(p.mode)
 return <div className="settings"><h1>Настройки</h1><ApiSettings/>
 <h2>Загрузки</h2>
 <p>Скачанные треки сохраняются в папку <span style={{userSelect:'text'}}>{v.downloadDir||'Музыка\\CloudFlow'}</span>. CloudFlow скачивает их сам через yt-dlp; для треков Go+ войди в SoundCloud в разделе «Аккаунт» — используется твоя сессия сайта.</p>
 <div className="flex"><button className="pill" disabled={v.busy} onClick={()=>chooseDownloadDir()}><Download size={16}/>Изменить папку загрузок</button></div>
 <StoragePanel/><h2>Мой микс</h2><Mode/><p>{s.mode==='smart'?'Чаще играет то, что ты слушал редко или давно.':'Каждая композиция попадёт в микс ровно один раз.'} Изменения применятся при следующем перемешивании.</p>
 <h2>Подключение</h2><p>Профили меняют только настройки CloudFlow. Для прокси нужен запущенный клиент с локальным портом без пароля.</p>
 <div className="flex">
 <button className="pill" onClick={()=>edit({mode:'socks5',host:'127.0.0.1',port:10808})}>BlackTemple</button>
 <button className="pill" onClick={()=>edit({mode:'socks5',host:'127.0.0.1',port:40000})}>WARP</button>
 <button className="pill" onClick={()=>edit({mode:'direct'})}>Напрямую / zapret</button>
 </div>
 {p.mode==='direct'&&<p>Если zapret уже запущен, он работает на уровне Windows. CloudFlow его не запускает. Для проверки учитывай активные VPN.</p>}
 {p.mode==='socks5'&&+p.port===40000&&<p>В Cloudflare WARP включи Local proxy и задай тот же порт. Порт 40000 выбран для этого профиля.</p>}
 <select value={p.mode} onChange={e=>edit({mode:e.target.value})}><option value="system">Системные настройки</option><option value="direct">Напрямую</option><option value="http">HTTP</option><option value="socks5">SOCKS5</option></select>
 {manual&&<div className="flex"><input placeholder="Адрес" value={p.host} onChange={e=>edit({host:e.target.value})}/><input aria-label="Порт" type="number" value={p.port} onChange={e=>edit({port:e.target.value})}/></div>}
 <div className="flex"><button disabled={v.busy} className="yellow" onClick={()=>task(async()=>{
 await api.proxy(p);update({settings:p});mark('Сохранено. Проверяю доступ…')
 try{mark(await api.check())}catch{mark('Настройки сохранены. Не удалось завершить проверку.')}
 })}><Globe size={18}/>Сохранить и проверить</button></div><p style={{whiteSpace:'pre-line',userSelect:'text'}}>{status}</p>
 <h2>Управление</h2><p>Пробел — пауза · Ctrl + ← / → — переключить трек · Ctrl + F — поиск · Ctrl + S — новый микс</p>
 <p>CloudFlow 1.2 · Windows x64</p></div>
}
function WebAccount({compact=false}){
 const [account,setAccount]=useState({configured:false,connected:false})
 const refresh=()=>api.account().then(a=>{setAccount(a);update({account:a})})
 useEffect(()=>{refresh()},[])
 const visit=(page)=>task(async()=>{if(v.playing)toggle();await api.site(page)})
 if(offline())return <p>Офлайн · подключение к SoundCloud приостановлено.</p>
 return <section className="account">
 <Transfer/>
 <div className="flex"><button className="pill" onClick={()=>visit('login')}><Cloud size={18}/>Войти в SoundCloud</button>
 <button className="pill" onClick={()=>visit('likes')}><Heart size={16}/>Мои лайки</button></div>
 <p>Вход на сайте SoundCloud в отдельном окне. Чтобы добавить трек в микс, нажми правой кнопкой на его название и выбери «Добавить трек в CloudFlow».</p>
 {account.configured&&<div className="flex"><button className="pill" disabled={v.busy} onClick={()=>task(async()=>{try{await refreshLikes(true)}finally{await refresh()}})}>{v.busy?'Подключение…':account.connected?'Обновить лайки':'Подключить лайки через браузер'}</button>
 {account.connected&&<button disabled={v.busy} onClick={()=>task(async()=>{try{await api.unlink();save({twoWay:false})}finally{await refresh()}})}>Отключить</button>}</div>}
 {!compact&&<>
 {!account.configured&&<p>Окно сайта нужно для входа. Затем его можно закрыть. Новые лайки добавляются в фоне. Отправка изменений на сайт требует OAuth.</p>}
 <button className="source" onClick={()=>api.browserLogin()}>Открыть вход в браузере <ExternalLink size={16}/></button>
 <p>Браузер использует собственную сессию. Она не переносится в CloudFlow.</p>
 <button className="pill" onClick={()=>task(async()=>{await api.forgetSite();save({webImportedAt:0,webSeen:[]});update({transferText:'',syncStatus:''});note('Сессия сайта удалена с этого компьютера')})}>Очистить сессию сайта в CloudFlow</button>
 </>}
 </section>
}
function Dialog(){
 const list=s.playlists.find(p=>p.id===v.playlistId)
 const rename=v.dialog==='Переименовать'
 const [name,setName]=useState(rename?list.name:'')
 function submit(e){
   e.preventDefault()
   const title=name.trim()
   if(!title)return
   if(rename){
     save({playlists:s.playlists.map(p=>p.id===list.id?{...p,name:title}:p)})
     open('')
     return
   }
   const item={id:crypto.randomUUID(),name:title,ids:v.addId?[v.addId]:[]}
   save({playlists:[item,...s.playlists]})
   if(v.addId){open('');note('Трек добавлен в «'+title+'»')}
   else update({playlistId:item.id,picking:false,dialog:''})
 }
 let [tab,set]=useState(0),[fields,edit]=useState({}),close=()=>open('')
 let input=(name,label,secret=false)=><input type={secret?'password':'text'} placeholder={label} autoComplete="off" value={fields[name]||''} onChange={e=>edit({...fields,[name]:e.target.value})}/>
 return <div className="shade" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className="modal" role="dialog"><div className="heading"><h2>{v.dialog}</h2><Btn i={X} tip="Закрыть" fn={close}/></div>
 {v.dialog==='Новый плейлист'||rename?<form onSubmit={submit}>
   <input autoFocus maxLength={100} placeholder="Название плейлиста" value={name} onChange={e=>setName(e.target.value)}/>
   <button className="yellow" disabled={!name.trim()}>{rename?'Сохранить':'Создать'}</button>
 </form>:v.dialog==='Добавить в плейлист'?<>
   <button className="yellow" onClick={()=>open('Новый плейлист')}><Plus size={18}/>Создать плейлист</button>
   {s.playlists.map(p=><button key={p.id} className="source" disabled={p.ids.includes(v.addId)} onClick={()=>{toggleMember(p,v.addId);close();note('Трек добавлен в «'+p.name+'»')}}>
     <div className="info"><strong>{p.name}</strong></div>{p.ids.includes(v.addId)?<Check/>:<Plus/>}
   </button>)}
 </>:v.dialog==='Удалить плейлист?'?<><p>Удалить «{list.name}»? Треки останутся в библиотеке.</p>
   <button className="yellow" onClick={()=>{save({playlists:s.playlists.filter(p=>p.id!==list.id)});go('Коллекция')}}>Удалить</button>
 </>:v.dialog==='Локальная копия'?<>
 <strong>{map.get(v.download)?.artist} — {map.get(v.download)?.title}</strong>
 <p>Если выбран не тот файл, отвяжи его и выбери другой. Файл останется на диске. Лайк и плейлисты сохранятся. Воспроизведение этой песни остановится.</p>
 <button className="pill" onClick={()=>detachAudio(v.download)}>Отвязать файл</button>
 </>:v.dialog==='Сохранить офлайн'?<>
 <strong>{map.get(v.download)?.artist} — {map.get(v.download)?.title}</strong>
 {(()=>{
  const job=v.downloads[v.download],active=activeDownload(job),local=disk(map.get(v.download))
  const incomplete=map.get(v.download)?.incomplete
  return <>
   {incomplete&&<p role="status">Не скачано · файл неполный. Для офлайна скачай трек заново.</p>}
   <p>{offline()?'Без интернета можно привязать файл с компьютера.':'CloudFlow может скачать трек сам и сразу добавить его в офлайн-библиотеку. Для треков Go+ войди в SoundCloud в разделе «Аккаунт» — загрузка пойдёт с твоей сессией.'}</p>
   {job?.state==='error'&&<p role="alert">{job.message||'Не удалось скачать трек'}</p>}
   {job?.state==='cancelled'&&<p role="status">Скачивание отменено</p>}
   {active&&<p role="status">{downloadLabel(job)}{job.total&&job.downloaded?` · ${(job.downloaded/1048576).toFixed(1)} из ${(job.total/1048576).toFixed(1)} МБ`:''}</p>}
   {!offline()&&!local&&(active
    ?<button className="pill" onClick={()=>cancelDownload(v.download)}><X size={17}/>Отменить скачивание</button>
    :<button className="yellow" disabled={v.busy} onClick={()=>startDownload(v.download)}><Download size={17}/>{incomplete?'Скачать заново':job?.state==='error'?'Повторить скачивание':'Скачать в CloudFlow'}</button>)}
   <div className="dlFolder"><span>Папка: {v.downloadDir||'Музыка\\CloudFlow'}</span><button className="pill" disabled={v.busy} onClick={()=>chooseDownloadDir()}>Изменить папку</button></div>
   {!offline()&&<button className="source" onClick={()=>task(async()=>{await api.site('download',v.download);close()})}><Download size={17}/>Страница загрузки на SoundCloud</button>}
   {!offline()&&<button className="source" onClick={()=>task(()=>api.open(v.download))}><ExternalLink size={18}/>Открыть в браузере</button>}
   <button className="source" disabled={v.busy} onClick={()=>chooseAudio(v.download)}><FileAudio size={19}/>Выбрать файл с компьютера</button>
   <p>При ручной привязке совпадение тегов не требуется. Скачанный файл остаётся на диске.</p>
  </>
 })()}
 </>:v.dialog==='Добавить музыку'?[[Cloud,'SoundCloud','Войти, открыть лайки или добавить ссылки',()=>open('SoundCloud')],[FileAudio,'Аудиофайлы','MP3, FLAC, WAV, M4A, OGG и другие',()=>importKind('files')],[FolderPlus,'Папка с музыкой','Разовый импорт с подпапками',()=>importKind('folder')],[Folder,'Следить за папкой','Автоматически добавлять новые файлы',()=>task(async()=>{await folder('add');go('На компьютере')})]].map(([I,a,b,fn])=><button key={a} className="source" disabled={v.busy} onClick={fn}><I size={26}/><div className="info"><strong>{a}</strong><span>{b}</span></div><ChevronRight size={18}/></button>)
 :v.dialog==='Настроить микс'?<><Mode/><p>{s.mode==='smart'?'Приоритет у редко прослушиваемых треков.':'У каждого трека одинаковый шанс оказаться первым.'} Один цикл без повторов. Текущая очередь сохранится до запуска нового микса.</p><button className="yellow" onClick={()=>{close();start()}}><Play size={17} fill="currentColor"/>Запустить микс</button></>
 :v.dialog==='SoundCloud'?<><div className="modes">{['Аккаунт','Ссылки','Профиль API'].map((a,i)=><button key={i} className={i===tab?'chosen':''} onClick={()=>set(i)}>{a}</button>)}</div>
 {tab===0?<WebAccount/>:tab===1?<><p>Вставь прямые ссылки на публичные треки. Можно импортировать TXT, CSV, HTML или JSON со ссылками.</p><textarea value={fields.urls||''} onChange={e=>edit({urls:e.target.value})} onPaste={e=>{let html=e.clipboardData.getData("text/html");if(html.includes("soundcloud.com/")){e.preventDefault();let urls=[...new DOMParser().parseFromString(html,"text/html").querySelectorAll("a[href]")].map(a=>a.getAttribute("href")).filter(url=>url.includes("soundcloud.com/"));edit({...fields,urls:[fields.urls,...urls,e.clipboardData.getData("text/plain")].filter(Boolean).join("\n")})}}} placeholder="https://soundcloud.com/artist/track"/><div className="flex"><button className="yellow" disabled={!fields.urls} onClick={()=>paste(fields.urls)}><Link size={16}/>Добавить</button><button className="pill" onClick={()=>importKind('list')}><FileUp size={17}/>Из файла</button></div></>:<>
 <p>Дополнительно для разработчиков. Импорт публичных лайков через зарегистрированное приложение. Ключи не сохраняются.</p>
 {input('profile','https://soundcloud.com/имя')}{input('client','Client ID')}{input('secret','Client Secret',true)}
 <button className="yellow" disabled={v.busy} onClick={()=>task(async()=>add(await api.sync(fields)))}>{v.busy?'Загрузка…':'Импортировать лайки'}</button></>}
 <p>Для воспроизведения треков SoundCloud нужен интернет. Часть треков может быть недоступна.</p></>
 :<><p>Трек исчезнет из библиотеки, лайков, истории и плейлистов CloudFlow. Файл на диске и лайк в SoundCloud сохранятся. Удаление текущего трека остановит очередь.</p><button className="yellow" onClick={()=>{remove(v.remove);close()}}>Убрать</button></>}
 </div></div>
}
function Range({value,max,fn,label}){
 return <input type="range" aria-label={label} style={{'--value':100*value/(max||1)+'%'}} min="0" max={max||1} disabled={!max} value={Math.min(max||1,value)} onChange={e=>fn(+e.target.value)}/>
}
function Progress({length}){
 const ref=useRef(null)
 const playing=v.playing,pausedAt=playing?null:s.pos
 useLayoutEffect(()=>{
  const bar=ref.current
  let frame
  function draw(){
   const time=Math.max(0,Math.min(length,pausedAt??playbackPosition()))
   bar.valueAsNumber=time
   bar.style.setProperty('--value',(length?time/length*100:0)+'%')
   if(playing&&length)frame=requestAnimationFrame(draw)
  }
  draw()
  return ()=>cancelAnimationFrame(frame)
 },[length,playing,pausedAt,v.serial])
 function arrow(e){
  if(e.ctrlKey||e.altKey||e.metaKey)return
  const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]
  if(!delta)return
  e.preventDefault()
  seek(Math.max(0,Math.min(length,playbackPosition()+delta)))
 }
 return <input ref={ref} type="range" aria-label="Позиция" min="0" max={length||1} step="any" disabled={!length}
  onInput={e=>seek(e.currentTarget.valueAsNumber)} onKeyDown={arrow}/>
}
function useQueuePreload(){
 const localOnly=offline()
 useEffect(()=>{
  if(!s.queue[s.index])return
  const forward=neighbours(1)
  const indices=[forward.next().value,neighbours(-1).next().value,forward.next().value]
  const cleanups=[]
  const timer=setTimeout(()=>{
   for(const index of new Set(indices)){
    if(index===undefined)continue
    const track=map.get(s.queue[index])
    preloadArtwork(track,localOnly)
    const cancel=preloadDuration(track)
    if(cancel)cleanups.push(cancel)
   }
  },60)
  return ()=>{clearTimeout(timer);for(const cancel of cleanups)cancel()}
 },[s.queue,s.index,s.tracks,localOnly])
}
function Player(){
 useQueuePreload()
 const t=cur(),yes=!!t&&s.likes.includes(t.id)
 const length=usePlayerLength(t,v.duration)
 const lastVolume=useRef(s.volume||65)
 useEffect(()=>{if(s.volume)lastVolume.current=s.volume},[s.volume])
 const repeat=s.repeat==='one'
 return <footer>
  <div className="progress"><Progress length={length}/></div>
  <div className="track"><Info t={t} player/></div>
  <div className="controls">
   <Btn i={Shuffle} tip={s.shuffle?'Перемешивание включено':'Перемешивание'} pressed={s.shuffle} active={s.shuffle} fn={toggleShuffle}/>
   <Btn i={SkipBack} tip="Назад" disabled={!t} fill fn={()=>move(-1)}/>
   <Btn i={v.playing?Pause:Play} size={23} cls="round" fill tip={v.playing?'Пауза':'Слушать'} fn={toggle}/>
   <Btn i={SkipForward} tip="Далее" disabled={!t} fill fn={()=>move(1)}/>
   <Btn i={Repeat} tip={repeat?'Повтор трека':'Повтор: выключен'} pressed={repeat} active={repeat} fn={toggleRepeat}/>
   <Btn i={Heart} tip={yes?'Убрать из лайков':'Нравится'} disabled={!t} pressed={yes} fn={()=>like(t.id)} active={yes} fill={yes}/>
  </div>
  <div className="right">
   <time>{clock(s.pos)} / {clock(length)}</time>
   <button className={'icon queueCount '+(v.page==='Очередь'?'active':'')} aria-label="Открыть очередь" title="Открыть очередь" disabled={!t} onClick={()=>go('Очередь')}><ListMusic size={20}/>{t&&s.queue.length-s.index}</button>
   <Btn i={s.volume?Volume2:VolumeX} tip={s.volume?'Выключить звук':'Включить звук'} fn={()=>volume(s.volume?0:lastVolume.current)}/>
   <Range label="Громкость" value={s.volume} max={100} fn={volume}/>
  </div>
 </footer>
}
function App(){
 useSyncExternalStore(subscribe,snapshot)
 const search=useRef(null)
 const exploring=v.page==='Обзор'&&!v.query
 useEffect(()=>{if(v.page==='Очередь'&&!cur())go('Лайкнутые')},[v.page,s.queue.length,s.index])
 useEffect(()=>{
 function key(e){
 if(e.key==='Escape'){if(document.querySelector('.trackMenu:popover-open'))return;if(v.dialog)open('');else update({query:'',term:'',seed:null});return}
 if(v.dialog||document.querySelector('.trackMenu:popover-open')||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)&&e.target.type!=='range')return
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.ctrlKey){
 if(e.code==='KeyF'){e.preventDefault();search.current.focus()}
 if(e.code==='KeyS'){e.preventDefault();start()}
 if(e.code==='ArrowRight')move(1)
 if(e.code==='ArrowLeft')move(-1)
 }
 }
 window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 },[])
 return <><Nav/><main><header><div className="search"><Search size={19}/><input ref={search} value={exploring?v.term||'':v.query} onChange={e=>update(exploring?{term:e.target.value,seed:null}:{query:e.target.value})} placeholder={exploring?'Поиск в SoundCloud':'Поиск по всей музыке'}/>{(exploring?v.term:v.query)?<Btn i={X} tip="Очистить" fn={()=>update({query:'',term:'',seed:null})}/>:<kbd>Ctrl F</kbd>}</div>
 <button className={'pill network '+(offline()?'local':'')} aria-pressed={s.offline} title="Только локальные файлы" onClick={()=>switchOffline(!s.offline)}><WifiOff size={16}/>Офлайн</button>
 <button className="pill" onClick={addDialog}><Plus size={18}/>{v.busy?'Загрузка…':'Добавить'}</button></header>
 <article key={v.page+(v.query?'search':'')+(v.playlistId||'')}>{exploring?<Explore key={v.exploreId} clock={clock}/>:v.page==='Офлайн-копии'&&!v.query?<Availability/>:v.page==='Главная'&&!v.query?<Dashboard/>:v.page==='Коллекция'&&!v.query?<Collection/>:v.page==='Настройки'&&!v.query?<Settings/>:<Library/>}</article>
 {v.widget&&<iframe hidden aria-hidden="true" tabIndex={-1} loading="eager" id="widget" key={v.serial} title="SoundCloud" allow="autoplay" src={v.widget}/>}
 </main><Player/>{v.dialog&&<Dialog key={v.dialog}/>}{v.notice&&<div className="notice">{v.notice}</div>}</>
}
init().then(()=>createRoot(document.getElementById('root')).render(<App/>))







