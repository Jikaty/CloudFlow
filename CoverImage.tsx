import React,{useEffect,useRef,useState} from 'react'
import {disk} from './library.mjs'
import {map,neighbours,offline,s} from './player'

// Keep decoded thumbnails available when a virtual row remounts or becomes current.
const ready=new Map(),pending=new Map()
const art='flow://home/art?url='
export function coverSource(t){
 if(disk(t)&&t.cover)return 'flow://home/cover/'+(t.localId||t.id)
 return t?.url?art+encodeURIComponent(t.url):''
}

async function decode(url){
 const response=await fetch(url)
 if(response.status!==200)return null
 const blob=await response.blob()
 const image=new Image()
 image.src=await new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result)
  reader.onerror=()=>reject(reader.error)
  reader.readAsDataURL(blob)
 })
 await image.decode()
 return image
}

function load(src,cacheOnly=false,player=false){
 if(ready.has(src)){
  const image=ready.get(src)
  ready.delete(src)
  ready.set(src,image)
  return Promise.resolve(image)
 }
 const url=src.startsWith(art)&&cacheOnly?src+'&offline=1':src
 if(!pending.has(url)){
  const request=decode(url+(player&&url.startsWith(art)?'&player=1':'')).then(image=>{
   if(image){
    ready.set(src,image)
    if(ready.size>160)ready.delete(ready.keys().next().value)
   }
   return image
  }).catch(()=>null).finally(()=>pending.delete(url))
  pending.set(url,request)
 }
 return pending.get(url)
}

export function Artwork({src,player=false,temporary=false}){
 const ref=useRef(null)
 const [image,setImage]=useState(()=>ready.get(src))
 const localOnly=offline()
 useEffect(()=>{
  if(ready.has(src)){setImage(ready.get(src));return}
  let timer,disposed=false
  const show=result=>{if(!disposed)setImage(result)}
  if(player||src.startsWith('flow://home/cover/')){
   load(src,localOnly,player).then(show)
   return ()=>{disposed=true}
  }
  let checked=false
  const observer=new IntersectionObserver(([entry])=>{
   clearTimeout(timer)
   if(!entry.isIntersecting)return
   // Read SQLite immediately. Only network misses wait for fast scrolling to settle.
   if(!temporary&&!checked){
    checked=true
    load(src,true).then(result=>{
     if(result){observer.disconnect();clearTimeout(timer);show(result)}
     else if(localOnly)show(null)
    })
   }
   if(!localOnly)timer=setTimeout(()=>{
    observer.disconnect()
    load(src).then(show)
   },90)
  },{root:ref.current.closest('article'),rootMargin:'372px 0px'})
  observer.observe(ref.current)
  return ()=>{disposed=true;observer.disconnect();clearTimeout(timer)}
 },[src,player,temporary,localOnly])
 return <img ref={ref} alt="" src={image?.src} hidden={image===null}/>
}

export function useQueueArtwork(){
 const localOnly=offline()
 useEffect(()=>{
  if(!s.queue[s.index])return
  const forward=neighbours(1)
  const indices=[forward.next().value,neighbours(-1).next().value,forward.next().value]
  const timer=setTimeout(()=>{
   for(const index of new Set(indices)){
    const src=coverSource(map.get(s.queue[index]))
    if(src)load(src,localOnly)
   }
  },60)
  return ()=>clearTimeout(timer)
 },[s.queue,s.index,s.repeat,s.tracks,localOnly])
}
