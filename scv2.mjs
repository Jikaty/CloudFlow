import {links} from './core.mjs'
import {normalizeTrack,normalizeGroup,uniqueTracks} from './catalog.mjs'

// Unofficial SoundCloud web API v2. The public client_id is discovered from
// the scripts of soundcloud.com and cached; no developer keys are required.
const BASE='https://api-v2.soundcloud.com'
const CLIENT_RE=/client_id\s*[:=]\s*["']([A-Za-z0-9]{16,})["']/
const SCRIPT_RE=/<script\b[^>]*\bsrc=["']([^"']+)["']/gi
const ASSET_RE=/^https:\/\/[a-z0-9-]+\.sndcdn\.com\/assets\//i
const trackURN=/^soundcloud:tracks:[0-9]+$/
const userURN=/^soundcloud:users:[0-9]+$/
const playlistURN=/^soundcloud:playlists:[0-9]+$/
const text=s=>typeof s==='string'?s.trim().slice(0,200):''

export function findClientId(source){
 const match=typeof source==='string'?source.match(CLIENT_RE):null
 return match?match[1]:null
}

export function assetUrls(html){
 if(typeof html!=='string')return []
 const seen=new Set(),out=[]
 for(const m of html.matchAll(SCRIPT_RE)){
  const src=m[1]
  if(ASSET_RE.test(src)&&!seen.has(src)){seen.add(src);out.push(src)}
 }
 return out
}

export function createScV2({fetch,read=()=>null,save=()=>{},now=()=>Date.now()}){
 let cached=read('v2Client',null)
 if(!cached||typeof cached.id!=='string'||cached.id.length<16)cached=null
 let inflight=null
 async function getText(url){
  let res
  try{res=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'follow',headers:{Accept:'text/html,application/javascript;q=0.9,*/*;q=0.8'},signal:AbortSignal.timeout(15000)})}
  catch{throw Error('SoundCloud недоступен. Проверь подключение.')}
  if(!res.ok){try{await res.body?.cancel()}catch{};throw Error('SoundCloud · HTTP '+res.status)}
  return res.text()
 }
 async function discover(){
  const html=await getText('https://soundcloud.com/')
  const inline=findClientId(html)
  if(inline)return inline
  for(const src of assetUrls(html).reverse()){
   let js
   try{js=await getText(src)}catch{continue}
   const id=findClientId(js)
   if(id)return id
  }
  throw Error('Не удалось получить ключ веб-каталога SoundCloud')
 }
 async function clientId(force=false){
  if(!force&&cached)return cached.id
  if(inflight)return inflight
  inflight=(async()=>{
   try{
    const id=await discover()
    cached={id,at:now()}
    save('v2Client',cached)
    return id
   }finally{inflight=null}
  })()
  return inflight
 }
 async function api(path){
  const url=new URL(path,BASE)
  if(url.origin!==BASE||!/^\/(?:resolve|search|tracks|users|playlists)(?:\/|$)/.test(url.pathname))throw Error('Некорректный запрос каталога')
  let id=await clientId()
  for(let attempt=0;attempt<2;attempt++){
   url.searchParams.set('client_id',id)
   let res
   try{res=await fetch(url.href,{credentials:'omit',cache:'no-store',redirect:'follow',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)})}
   catch{throw Error('SoundCloud недоступен. Проверь подключение.')}
   if(res.status===401||res.status===403){
    try{await res.body?.cancel()}catch{}
    if(attempt)break
    cached=null;save('v2Client',null)
    id=await clientId(true)
    continue
   }
   if(res.status===429){try{await res.body?.cancel()}catch{};throw Error('SoundCloud · HTTP 429 · лимит запросов, повтори позже')}
   if(!res.ok){try{await res.body?.cancel()}catch{};throw Error('SoundCloud · HTTP '+res.status)}
   return res.json()
  }
  throw Error('SoundCloud · HTTP 401 · не удалось обновить ключ каталога')
 }
 return {clientId:()=>clientId(),reset(){cached=null;save('v2Client',null)},catalog:input=>catalogV2(api,input)}
}

export async function catalogV2(api,{kind,q='',urn,url,genre='',tag='',recent=false,offset=0}={}){
 const off=Number.isInteger(offset)&&offset>0&&offset<=990?offset:0
 const base={limit:'30',linked_partitioning:'1'}
 async function resolve(){
  if(!url||links(text(url))[0]?.url!==url)throw Error('Некорректная ссылка трека')
  return api('/resolve?url='+encodeURIComponent(url))
 }
 if(kind==='check'){
  const t=await resolve()
  const isTrack=t?.kind==='track'||!t?.kind&&typeof t?.permalink_url==='string'&&typeof t?.duration==='number'
  return isTrack&&typeof t.downloadable==='boolean'?t.downloadable:null
 }
 const items=result=>Array.isArray(result)?result:Array.isArray(result?.collection)?result.collection:[]
 const tracks=result=>uniqueTracks(items(result).map(normalizeTrack)).slice(0,100)
 if(['tracks','users','playlists'].includes(kind)){
  const term=text(q)
  if(kind==='tracks'){
   const wantGenre=text(genre).toLowerCase(),wantTag=text(tag).toLowerCase()
   const parts=[term,wantGenre,wantTag].filter(Boolean)
   if(!parts.length&&!recent)throw Error('Укажи название, жанр или тег')
   // The web search ignores genre/tag/date parameters, so fetch a wider page
   // and filter by metadata; plain text searches keep offset pagination.
   const filtered=recent||wantGenre||wantTag
   const params=new URLSearchParams({...base,q:parts.join(' '),limit:filtered?'100':'30'})
   if(off&&!filtered)params.set('offset',String(off))
   const result=await api('/search/tracks?'+params)
   const publicItems=items(result).filter(t=>t&&typeof t==='object'&&t.sharing!=='private')
   const since=recent?Date.now()-30*86400000:0
   const dated=recent?publicItems.filter(t=>Date.parse(t.created_at)>=since):publicItems
   const byMeta=t=>{
    const genreOk=!wantGenre||(t.genre||'').toLowerCase().includes(wantGenre)||(t.tag_list||'').toLowerCase().includes(wantGenre)
    const hay=((t.tag_list||'')+' '+(t.genre||'')+' '+(t.title||'')).toLowerCase()
    const tagOk=!wantTag||hay.includes(wantTag)
    return genreOk&&tagOk
   }
   const strict=dated.filter(byMeta)
   // SoundCloud often leaves genre empty; fall back to unfiltered results for
   // genre/tag hints, but never for the "recent" date window.
   const keep=strict.length?strict:dated
   return {rows:uniqueTracks(keep.map(normalizeTrack)).slice(0,100),more:!filtered&&!!result?.next_href&&off<990}
  }
  if(!term)throw Error('Укажи название, жанр или тег')
  const result=await api('/search/'+kind+'?'+new URLSearchParams({...base,q:term}))
  const rows=items(result).map(t=>{
   if(!t||typeof t!=='object'||t.sharing==='private')return null
   const derived=t.urn||(t.id&&(kind==='users'?'soundcloud:users:':'soundcloud:playlists:')+t.id)
   return normalizeGroup({...t,urn:derived},kind)
  }).filter(Boolean)
  return {rows:rows.slice(0,100),more:!!result?.next_href&&off<990}
 }
 if(kind==='related'){
  let id=urn
  if(!trackURN.test(id)){const t=await resolve();id=t?.urn}
  if(!trackURN.test(id))throw Error('Не удалось определить трек')
  const result=await api('/tracks/'+id.split(':').pop()+'/related?'+new URLSearchParams(base))
  return {rows:tracks(result),more:!!result?.next_href&&off<990}
 }
 if(kind==='artist'){
  if(!userURN.test(urn))throw Error('Неизвестный запрос каталога')
  const result=await api('/users/'+urn.split(':').pop()+'/tracks?'+new URLSearchParams(base))
  return {rows:tracks(result),more:!!result?.next_href&&off<990}
 }
 if(kind==='list'){
  if(!playlistURN.test(urn))throw Error('Неизвестный запрос каталога')
  const result=await api('/playlists/'+urn.split(':').pop())
  const list=Array.isArray(result?.tracks)?result.tracks:Array.isArray(result?.collection)?result.collection:[]
  return {rows:uniqueTracks(list.map(t=>normalizeTrack(t?.track||t))).slice(0,100),more:false}
 }
 throw Error('Неизвестный запрос каталога')
}
