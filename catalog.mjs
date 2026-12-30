import {links} from './core.mjs'
const trackURN=/^soundcloud:tracks:[0-9]+$/
const userURN=/^soundcloud:users:[0-9]+$/
const playlistURN=/^soundcloud:playlists:[0-9]+$/
const text=s=>typeof s==='string'?s.trim().slice(0,200):''
export function normalizeTrack(t){
 const row=links(text(t?.permalink_url))[0]
 if(!row||t.sharing==='private'||t.access==='blocked')return null
 const urn=t.urn||(t.id&&'soundcloud:tracks:'+t.id)
 return {...row,urn:trackURN.test(urn)?urn:undefined,title:text(t.title)||row.title,
  artist:text(t.user?.username)||row.artist,duration:Number(t.duration)>0?t.duration/1000:0,
  art:text(t.artwork_url),genre:text(t.genre),created:text(t.created_at),preview:t.access==='preview',
  downloadable:typeof t.downloadable==='boolean'?t.downloadable:null}
}
export function normalizeGroup(t,kind){
 const user=kind==='users'
 if(!(user?userURN:playlistURN).test(t.urn)||t.sharing==='private')return null
 return {urn:t.urn,title:text(user?t.username:t.title),artist:user?'Исполнитель':text(t.user?.username),kind}
}
export function uniqueTracks(rows,excluded=[]){
 const seen=new Set(excluded)
 return rows.filter(t=>{
  if(!t||seen.has(t.id))return false
  seen.add(t.id)
  return true
 })
}
export function statuses(rows,checks,local){
 const totals={local:0,allowed:0,denied:0,unknown:0}
 for(const t of rows)totals[status(t,checks,local)]++
 return totals
}
export function status(t,checks,local){
 if(local(t))return 'local'
 const entry=checks.get(t.url)
 return entry===true?'allowed':entry===false?'denied':'unknown'
}
export async function catalog(api,{kind,q='',urn,url,genre='',tag='',recent=false,offset=0}){
 const params=new URLSearchParams({limit:'30',linked_partitioning:'true'})
 if(Number.isInteger(offset)&&offset>0&&offset<=990)params.set('offset',String(offset))
 async function resolve(){
  if(!url||links(text(url))[0]?.url!==url)throw Error('Некорректная ссылка трека')
  return api('/resolve?url='+encodeURIComponent(url))
 }
 if(kind==='check'){
  const t=await resolve()
  return t.kind==='track'&&typeof t.downloadable==='boolean'?t.downloadable:null
 }
 let path
 if(['tracks','users','playlists'].includes(kind)){
  if(text(q))params.set('q',text(q))
  if(kind==='tracks'){
   if(text(genre))params.set('genres',text(genre))
   if(text(tag))params.set('tags',text(tag))
   if(recent)params.set('created_at[from]',new Date(Date.now()-30*86400000).toISOString().slice(0,10)+' 00:00:00')
  }
  if(params.size<=2+(params.has('offset')?1:0))throw Error('Укажи название, жанр или тег')
  path='/'+kind
 }else if(kind==='related'){
  if(!trackURN.test(urn))urn=(await resolve()).urn
  if(!trackURN.test(urn))throw Error('Не удалось определить трек')
  path='/tracks/'+encodeURIComponent(urn)+'/related'
 }else if(kind==='artist'&&userURN.test(urn)){
  path='/users/'+encodeURIComponent(urn)+'/tracks'
 }else if(kind==='list'&&playlistURN.test(urn)){
  path='/playlists/'+encodeURIComponent(urn)+'/tracks'
 }else throw Error('Неизвестный запрос каталога')
 const result=await api(path+'?'+params)
 const items=Array.isArray(result)?result:result.collection||[]
 const rows=kind==='users'||kind==='playlists'?items.map(t=>normalizeGroup(t,kind)).filter(Boolean):uniqueTracks(items.map(normalizeTrack))
 return {rows:rows.slice(0,100),more:!!result.next_href&&offset<990&&['tracks','users','playlists','related'].includes(kind)}
}
