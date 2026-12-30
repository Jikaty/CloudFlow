import {nativeImage} from 'electron'
import {links} from './core.mjs'

export function artwork(db,ses,isOffline){
 db.exec('CREATE TABLE IF NOT EXISTS sc_art(url TEXT PRIMARY KEY, jpeg BLOB NOT NULL)')
 const read=db.prepare('SELECT jpeg FROM sc_art WHERE url=?')
 const put=db.prepare('INSERT OR REPLACE INTO sc_art VALUES (?,?)')
 const prune=db.prepare('DELETE FROM sc_art WHERE rowid IN (SELECT rowid FROM sc_art ORDER BY rowid DESC LIMIT -1 OFFSET 2500)')
 const thumbnail=/^https:\/\/i\d+\.sndcdn\.com\/(?:artworks|avatars)-[\w.-]+\.(?:jpg|jpeg|png)$/i
 const pending=new Map(),queue=[],failed=new Map()
 let active=0,blocked=0,controller=new AbortController()
 async function bytes(url,limit,signal){
  const res=await ses.fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',signal})
  if(res.status===429)blocked=Date.now()+15*60000
  if(!res.ok||Number(res.headers.get('content-length'))>limit){
   await res.body?.cancel()
   throw Error('Artwork unavailable')
  }
  const chunks=[]
  let size=0
  for await(const part of res.body){
   size+=part.length
   if(size>limit)throw Error('Artwork too large')
   chunks.push(part)
  }
  return Buffer.concat(chunks)
 }
 async function load(url,stop){
  const signal=AbortSignal.any([stop,AbortSignal.timeout(10000)])
  let src=url
  const temporary=thumbnail.test(url)
  if(!temporary){
   const meta=await bytes('https://soundcloud.com/oembed?format=json&url='+encodeURIComponent(url),256*1024,signal)
   src=JSON.parse(meta.toString()).thumbnail_url
  }
  if(typeof src!=='string'||!/^https:\/\/i\d+\.sndcdn\.com\/(?:artworks|avatars)-[\w.-]+\.(?:jpg|jpeg|png)$/i.test(src))throw Error('No thumbnail')
  if(stop.aborted||isOffline())return
  const image=await bytes(src,2*1024*1024,signal)
  if(stop.aborted||isOffline())return
  const cover=nativeImage.createFromBuffer(image)
  if(cover.isEmpty())throw Error('Invalid thumbnail')
  const jpeg=cover.resize({width:128}).toJPEG(85)
  if(!temporary){put.run(url,jpeg);prune.run()}
  failed.delete(url)
  return jpeg
 }
 function pump(){
  while(active<3&&queue.length){
   const job=queue.shift()
   if(isOffline()||Date.now()<blocked){job.finish();continue}
   active++
   const stop=controller.signal
   load(job.url,stop).catch(()=>{
    if(!stop.aborted){
     if(failed.size>=1000)failed.delete(failed.keys().next().value)
     failed.set(job.url,Date.now()+60000)
    }
   }).then(data=>{
    job.finish(data)
    active--
    pump()
   })
  }
 }
 function cancel(){
  controller.abort()
  controller=new AbortController()
  for(const job of queue.splice(0))job.finish()
  failed.clear()
 }
 async function get(url,cacheOnly,priority){
  if(url.length>600||!thumbnail.test(url)&&links(url)[0]?.url!==url)return
  const cached=read.get(url)
  if(cached)return cached.jpeg
  if(cacheOnly||isOffline()||Date.now()<blocked||Date.now()<failed.get(url))return
  if(pending.has(url)){
   const index=priority?queue.findIndex(j=>j.url===url):-1
   if(index>0)queue.unshift(queue.splice(index,1)[0])
   return pending.get(url)
  }
  const promise=new Promise(resolve=>{
   const job={url,finish(data=null){pending.delete(url);resolve(data)}}
   if(queue.length>=32)queue.pop().finish()
   if(priority)queue.unshift(job)
   else queue.push(job)
  })
  pending.set(url,promise)
  pump()
  return promise
 }
 return {get,cancel}
}
