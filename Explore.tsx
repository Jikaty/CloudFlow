import React,{useEffect,useRef,useState} from 'react'
import {Artwork} from './CoverImage'
import {Duration} from './Duration'
import {Heart,ListPlus,Cloud,ExternalLink,ArrowLeft,Radio,Shuffle,ChevronRight,Music2,Download,X} from 'lucide-react'
import {s,view as v,api,map,save,update,task,note,go,like,start,offline,checks,cancelChecks,inspectLikes,keepTrack,refreshLikes,startDownload,cancelDownload} from './player'
import {uniqueTracks} from './catalog.mjs'
import {disk,mergeLibrary} from './library.mjs'
import {mix} from './core.mjs'

export function discover(seed=null,q=''){
 update({page:'Обзор',query:'',dialog:'',seed,term:q,exploreId:(v.exploreId||0)+1})
}
export const activeDownload=job=>!!job&&['preparing','tool','downloading','saving'].includes(job.state)
export function downloadLabel(job){
 if(!job)return 'Скачать'
 if(job.state==='preparing')return 'Готовлю…'
 if(job.state==='tool')return 'Загрузка yt-dlp'+(job.percent!=null?' · '+Math.round(job.percent)+'%':'…')
 if(job.state==='downloading')return job.percent!=null?'Скачивание · '+Math.round(job.percent)+'%':'Скачивание…'
 if(job.state==='saving')return 'Сохранение…'
 if(job.state==='done')return 'Готово'
 if(job.state==='error')return 'Повторить'
 return 'Скачать'
}
export function DownloadButton({url,track=null}){
 const incomplete=map.get(url)?.incomplete
 const job=incomplete&&v.downloads[url]?.state==='done'?null:v.downloads[url]
 if(activeDownload(job))return <button className="pill dlActive" title="Отменить скачивание" aria-label="Отменить скачивание" onClick={()=>cancelDownload(url)}><X size={15}/>{downloadLabel(job)}</button>
 function begin(){if(track)keepTrack(track);startDownload(url)}
 return <button className="pill" disabled={offline()||job?.state==='done'} title={job?.state==='error'?job.message||'Ошибка скачивания':'Скачать трек в папку CloudFlow'} onClick={begin}><Download size={15}/>{incomplete?'Скачать заново':downloadLabel(job)}</button>
}
export function ApiSettings(){
 const form=useRef(null)
 const a=v.account
 async function change(data){
  await api.keys(data)
  form.current?.reset()
  cancelChecks();checks.clear()
  update({account:await api.account(),checkMessage:''})
  note(data?'API подключён':'Ключи удалены')
 }
 return <section className="scSettings">
  <h2>Каталог SoundCloud</h2>
  <p>{a.configured?'API-ключи подключены'+(a.envKeys?' через переменные окружения':'')+'. Поиск идёт через официальный API, а при его недоступности — через веб-каталог SoundCloud.':'Поиск треков, исполнителей и плейлистов работает без ключей через веб-каталог SoundCloud. Ключи API необязательны: они нужны только для лайков через OAuth и отправки лайков на сайт.'}</p>
  {!a.configured&&<form ref={form} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);task(()=>change({client:f.get('client'),secret:f.get('secret')}))}}>
   <input required name="client" aria-label="Client ID" placeholder="Client ID (необязательно)" autoComplete="off"/>
   <input required name="secret" aria-label="Client Secret" type="password" placeholder="Client Secret (необязательно)" autoComplete="off"/>
   <button className="pill" disabled={v.busy||offline()}>Подключить ключи</button>
   <p>Ключи зарегистрированного приложения SoundCloud проверяются и сохраняются в зашифрованном виде в профиле Windows. Для поиска, прослушивания и скачивания они не нужны.</p>
  </form>}
  {a.configured&&<div className="flex">
   {!a.connected?<button className="yellow" disabled={offline()||v.busy} onClick={()=>task(()=>refreshLikes(true))}>Подключить лайки через браузер</button>:
    <button className="pill" onClick={()=>task(async()=>{await api.unlink();save({twoWay:false});update({account:await api.account()})})}>Отключить OAuth</button>}
   {!a.envKeys&&!a.connected&&<button className="pill" disabled={v.busy} onClick={()=>task(()=>change(null))}>Удалить ключи</button>}
  </div>}
 </section>
}

export function Availability(){
 const rows=s.likes.map(id=>map.get(id)).filter(Boolean)
 const local=rows.filter(t=>disk(t))
 const missing=rows.filter(t=>!disk(t))
 const groups={local,missing}
 const [filter,set]=useState(local.length?'local':'missing'),[limit,show]=useState(30)
 const list=groups[filter]
 const configured=v.account.configured
 return <>
  <h1>Офлайн <span>{rows.length}</span></h1>
  <p>Лайкнутые треки и их локальные копии</p>
  <div className="scNumbers">{Object.entries({local:'На компьютере',missing:'Без файла'}).map(([k,label])=>
   <button key={k} aria-pressed={k===filter} onClick={()=>{set(k);show(30)}}><strong>{groups[k].length}</strong>{label}</button>)}</div>
  <div className="flex">
   {!configured?<button className="yellow" onClick={()=>go('Настройки')}>Настроить API</button>:v.checkCount?
    <button className="pill" onClick={cancelChecks}>Остановить · осталось {v.checkCount}</button>:
    <button className="yellow" disabled={offline()||!rows.some(t=>t.url&&!disk(t))} onClick={()=>inspectLikes(rows)}>Проверить лайки</button>}
   <label><input disabled={!configured} type="checkbox" checked={!!s.autoCheck} onChange={()=>save({autoCheck:!s.autoCheck})}/> Проверять новые лайки</label>
   <button className="pill" onClick={()=>update({page:'Лайкнутые',query:'',showTools:true})}>Папки и копии</button>
  </div>
  <p role="status">{offline()?'Офлайн · проверка приостановлена':v.checkMessage||'Выбери «Без файла», чтобы сохранить трек или привязать файл с компьютера.'}</p>
  {list.slice(0,limit).map(t=><div className="scLine" key={t.id}>
   <Music2 size={19}/><div className="info"><strong>{t.title}</strong><span>{t.artist}</span></div>
   {disk(t)?<button className="pill" onClick={()=>start(list,false,list.indexOf(t))}>Слушать</button>:t.url&&<button className="pill" onClick={()=>update({dialog:'Сохранить офлайн',download:t.url})}>{checks.get(t.url)===true?'Сохранить офлайн':'Варианты сохранения'}</button>}
  </div>)}
  {!list.length&&<p>В этой группе пока нет треков.</p>}
  {list.length>limit&&<button className="pill" onClick={()=>show(limit+30)}>Показать ещё</button>}
 </>
}

function saveSelection(page){
 const rows=page.rows.map(({id,url,title,artist,urn})=>map.get(id)||{id,url,title,artist,urn})
 const merged=mergeLibrary(s,rows)
 const name=page.title.slice(0,100)
 const item={id:crypto.randomUUID(),name,ids:rows.map(t=>t.id)}
 save({...merged,playlists:[item,...merged.playlists]})
 update({page:'Коллекция',playlistId:item.id,picking:false,query:''})
 note('Создан локальный плейлист «'+name+'»')
}
export function Explore({clock}){
 const term=(v.term||'').trim()
 const [kind,select]=useState('tracks'),[genre,setGenre]=useState(''),[tag,setTag]=useState('')
 const [page,setPage]=useState(null),[history,setHistory]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const seq=useRef(0),enabled=!offline()
 function reset(){seq.current++;setPage(null);setHistory([]);setError('');setBusy(false)}
 async function load(input,title,more=false){
  if(!enabled)return
  const serial=++seq.current
  setBusy(true);setError('')
  try{
   let result
   if(input.kind==='mix'){
    const seeds=mix(s.likes.filter(id=>map.get(id)?.url),'random',s.history).slice(0,3)
    if(!seeds.length)throw Error('Сначала поставь лайк треку SoundCloud')
    const pool=[]
    for(const id of seeds){
     if(seq.current!==serial||offline())return
     const t=map.get(id)
     const data=await api.catalog({kind:'related',url:t.url,urn:t.urn})
     pool.push(...data.rows)
    }
    const rows=uniqueTracks(pool,input.fresh?s.tracks.map(t=>t.id):seeds)
    result={rows:mix(rows,'random',{}).slice(0,40)}
   }else result=await api.catalog(input)
   if(seq.current!==serial||offline())return
   if(!more&&page&&!['users','playlists','tracks'].includes(input.kind))setHistory(h=>[...h.slice(-6),page])
   const rows=more?[...page.rows,...result.rows]:result.rows
   setPage({input,title,rows:[...new Map(rows.map(t=>[t.id||t.urn,t])).values()],more:result.more})
   if(!more)document.querySelector('article').scrollTop=0
  }catch(e){if(serial===seq.current)setError(e.message.split('Error: ').pop())}
  finally{if(serial===seq.current)setBusy(false)}
 }
 const related=t=>load({kind:'related',url:t.url,urn:t.urn},'Похожие на «'+t.title+'»')
 useEffect(()=>{
  reset()
  if(!enabled)return
  if(v.seed&&!term){related(v.seed);return}
  if(!term)return
  const timer=setTimeout(()=>load({kind,q:term},term),450)
  return ()=>clearTimeout(timer)
 },[term,kind,enabled])
 useEffect(()=>()=>{seq.current++},[])
 const forgotten=React.useMemo(()=>s.tracks.filter(t=>s.history[t.id]&&(disk(t)||t.url&&!offline())).sort((a,b)=>s.history[a.id].last-s.history[b.id].last).slice(0,30),[s.tracks,s.history,v.playing,enabled])
 return <section className="explore">
  <h1>Обзор <span>SoundCloud</span></h1>
  <div className="flex">
   {Object.entries({tracks:'Треки',users:'Исполнители',playlists:'Плейлисты'}).map(([id,label])=><button key={id} className={kind===id?'yellow':'pill'} onClick={()=>{v.seed=null;select(id)}}>{label}</button>)}
   {term&&<button className="pill" onClick={()=>update({page:'Все треки',query:term})}>Искать в библиотеке</button>}
  </div>
  {!enabled?<div className="scBox">
   <h2>Включён режим офлайн</h2>
   <p>Локальная библиотека доступна без сети. Выключи офлайн-режим, чтобы искать в SoundCloud.</p>
  </div>:<>
   {kind==='tracks'&&<form className="scFields" onSubmit={e=>{e.preventDefault();load({kind,q:term,genre,tag},[term,genre,tag].filter(Boolean).join(' · '))}}>
    <input placeholder="Жанр" value={genre} onChange={e=>setGenre(e.target.value)}/>
    <input placeholder="Тег или настроение" value={tag} onChange={e=>setTag(e.target.value)}/>
    <button className="pill" disabled={busy||!(term||genre.trim()||tag.trim())}>Подобрать</button>
   </form>}
   <p>{s.twoWay&&v.account.connected?'Сердечко меняет лайк в SoundCloud и CloudFlow.':'Сердечко сохраняет трек в CloudFlow. Для отправки лайков включи двустороннюю связь в настройках.'}</p>
   {busy&&<p role="status">Ищу в SoundCloud…</p>}{error&&<p role="alert">{error}</p>}
   {!page&&!busy&&!term&&<div className="scPicks">
    <button onClick={()=>load({kind:'mix'},'Для тебя')}><Radio/>Для тебя<small>По трём лайкам</small></button>
    <button onClick={()=>load({kind:'mix',fresh:true},'Открытия')}><Shuffle/>Открытия<small>Вне библиотеки</small></button>
    <button onClick={()=>load({kind:'tracks',recent:true,genre,tag},'Новинки')}><Cloud/>Новинки<small>За 30 дней · по фильтрам</small></button>
   </div>}
   {page&&<>
    <div className="heading">{history.length>0&&<button className="icon" aria-label="Назад к результатам" onClick={()=>{seq.current++;setBusy(false);setPage(history.at(-1));setHistory(history.slice(0,-1));setError('')}}><ArrowLeft size={18}/></button>}
     <h2>{page.title}</h2>{!!page.rows[0]?.id&&<button className="yellow" disabled={busy} onClick={()=>saveSelection(page)}>Создать плейлист · {page.rows.length}</button>}<button className="pill" onClick={()=>{reset();update({term:'',seed:null})}}>Сбросить</button></div>
    {!page.rows.length&&<p>Ничего не найдено</p>}
    {page.rows.map(t=>{
     if(t.kind)return <button className="scLine" key={t.urn} onClick={()=>load({kind:t.kind==='users'?'artist':'list',urn:t.urn},t.title)}><Cloud size={19}/><div className="info"><strong>{t.title}</strong><span>{t.artist} · SoundCloud</span></div><ChevronRight size={18}/></button>
     const yes=s.likes.includes(t.id)
     return <div key={t.id} className="scLine">
      <button className="track" title="Открыть в SoundCloud" onClick={()=>task(()=>api.open(t.url))}><div className="cover"><ExternalLink size={17}/>{t.art&&<Artwork key={t.art} temporary src={'flow://home/art?url='+encodeURIComponent(t.art)}/>}</div><div className="info"><strong>{t.title}</strong><span>{t.artist} · SoundCloud{t.preview?' · Фрагмент':''}{t.genre?' · '+t.genre:''}</span></div></button>
      {!(map.get(t.id)&&disk(map.get(t.id)))&&<DownloadButton url={t.url} track={t}/>}
      {t.downloadable===true&&<button className="icon" title="Загрузка на сайте ↗" aria-label="Открыть страницу загрузки на сайте" onClick={()=>task(()=>api.open(t.url))}><ExternalLink size={17}/></button>}
      <Duration track={t} clock={clock}/>
      <button className="icon" title="Найти похожие" aria-label="Найти похожие" onClick={()=>related(t)}><Radio size={18}/></button>
      <button className="icon" title="Добавить в плейлист" aria-label="Добавить в плейлист" onClick={()=>{keepTrack(t);update({dialog:'Добавить в плейлист',addId:t.id})}}><ListPlus size={19}/></button>
      <button className={'icon '+(yes?'active':'')} aria-label={yes?'Снять отметку':'Нравится'} disabled={v.busy} onClick={()=>task(async()=>{keepTrack(t);await like(t.id)})}><Heart size={18} fill={yes?'currentColor':'none'}/></button>
     </div>
    })}
    {page.more&&<button className="pill" disabled={busy} onClick={()=>load({...page.input,offset:(page.input.offset||0)+30},page.title,true)}>Показать ещё</button>}
   </>}
  </>}
  {!page&&!term&&forgotten.length>0&&<button className="pill" onClick={()=>start(forgotten)}><Shuffle size={17}/>Давно не слушал · {forgotten.length}</button>}
 </section>
}
