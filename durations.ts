import {links} from './core.mjs'

// Read only public HTML metadata. Stop at the first track duration.
export function durations(db,ses,isOffline){
 db.exec('CREATE TABLE IF NOT EXISTS sc_duration(url TEXT PRIMARY KEY, seconds INTEGER NOT NULL)')
 const read=db.prepare('SELECT seconds FROM sc_duration WHERE url=?')
 const put=db.prepare('INSERT OR REPLACE INTO sc_duration VALUES (?,?)')
 let stop=new AbortController(),blocked=0,active=0
 function cancel(){stop.abort();stop=new AbortController()}
 async function get(url,cacheOnly){
  if(typeof url!=='string'||url.length>600||links(url)[0]?.url!==url)return 0
  const hit=read.get(url)
  if(hit)return hit.seconds
  if(cacheOnly||isOffline()||Date.now()<blocked||active>=2)return 0
  active++
  const signal=AbortSignal.any([stop.signal,AbortSignal.timeout(8500)])
  try{
   const res=await ses.fetch(url,{signal,credentials:'omit',redirect:'error',headers:{Accept:'text/html'}})
   if(res.status===429)blocked=Date.now()+900000
   if(!res.ok||!res.headers.get('content-type')?.includes('text/html')){
    await res.body?.cancel()
    return 0
   }
   let html=''
   for await(const part of res.body){
    html+=Buffer.from(part).toString()
    const tag=html.match(/<meta\b[^>]*\bitemprop=["']duration["'][^>]*>/i)?.[0]
    if(tag){
     const m=tag.match(/\bcontent=["']PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?["']/i)
     if(!m)return 0
     const seconds=Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0)
     if(seconds>0&&Number.isFinite(seconds)&&!signal.aborted){
      put.run(url,seconds)
      return seconds
     }
     return 0
    }
    if(html.length>256*1024)break
   }
  }catch{}finally{active--}
  return 0
 }
 return {get,cancel}
}
