import React,{useEffect,useRef,useState} from 'react'
import {api,offline} from './player'
import {trackLength} from './library.mjs'

const known=new Map(),checks=new Map(),pending=new Map(),retry=new Map()
const player=0,neighbour=1,visibleRow=2,bufferedRow=3
const waiting=[new Set(),new Set(),new Set(),new Set()]
let active=0

// SQLite hits must not wait behind network requests.
function cached(url){
 if(known.has(url))return Promise.resolve(known.get(url))
 if(!checks.has(url)){
  checks.set(url,api.duration(url,true).then(seconds=>{
   if(seconds>0)known.set(url,seconds)
   return seconds
  }).catch(()=>0).finally(()=>checks.delete(url)))
 }
 return checks.get(url)
}

function pump(){
 while(active<2&&!offline()){
  const queue=waiting.find(q=>q.size)
  if(!queue)return
  const url=queue.values().next().value
  queue.delete(url)
  active++
  api.duration(url,false).catch(()=>0).then(seconds=>{
   if(seconds>0)known.set(url,seconds)
   else if(!offline())retry.set(url,Date.now()+60000)
   const listeners=pending.get(url)
   pending.delete(url)
   active--
   for(const fn of listeners)fn(seconds)
   pump()
  })
 }
}
function subscribe(url,fn,priority){
 if(known.has(url)){fn(known.get(url));return}
 if(offline()||Date.now()<retry.get(url))return
 if(!pending.has(url)){
  pending.set(url,new Set())
  waiting[priority].add(url)
 }else{
  const previous=waiting.findIndex(q=>q.has(url))
  if(previous>priority){
   waiting[previous].delete(url)
   waiting[priority].add(url)
  }
 }
 const listeners=pending.get(url)
 listeners.add(fn)
 pump()
 return ()=>{
  listeners.delete(fn)
  if(!listeners.size&&waiting.some(q=>q.delete(url)))pending.delete(url)
 }
}

export function preloadDuration(track){
 if(!track?.url||trackLength(track)||known.has(track.url))return
 let cancelled=false,unsubscribe
 cached(track.url).then(seconds=>{
  if(!cancelled&&!seconds)unsubscribe=subscribe(track.url,()=>{},neighbour)
 })
 return ()=>{cancelled=true;unsubscribe?.()}
}

export function usePlayerLength(track,actual){
 const url=track?.url,localOnly=offline(),length=trackLength(track)
 const [result,setResult]=useState(null)
 useEffect(()=>{
  if(!url||actual||length)return
  let disposed=false,unsubscribe
  const show=seconds=>{if(!disposed&&seconds)setResult({url,seconds})}
  cached(url).then(seconds=>{
   if(seconds)show(seconds)
   else if(!disposed&&!localOnly)unsubscribe=subscribe(url,show,player)
  })
  return ()=>{disposed=true;unsubscribe?.()}
 },[url,actual,length,localOnly])
 return actual||length||known.get(url)||(result&&result.url===url?result.seconds:0)
}
export function Duration({track,clock}){
 const ref=useRef(null),url=track.url
 const [result,setResult]=useState(null)
 const seconds=trackLength(track)||known.get(url)||(result&&result.url===url?result.seconds:0)
 const localOnly=offline()
 useEffect(()=>{
  // Old downloads may have a playable prefix but no independent length yet.
  // Cache the source length for the next library scan while this row is visible.
  if(!url||seconds&&(!track.localId||track.expectedDuration||known.has(url)))return
  let timer,unsubscribe,disposed=false
  const node=ref.current,root=node.closest('article')
  const show=value=>{if(!disposed&&value)setResult({url,seconds:value})}
  cached(url).then(show)
  if(localOnly)return ()=>{disposed=true}
  const observer=new IntersectionObserver(([entry])=>{
   clearTimeout(timer)
   unsubscribe?.()
   if(entry.isIntersecting)timer=setTimeout(()=>{
    const bounds=root?.getBoundingClientRect()||{top:0,bottom:innerHeight}
    const row=node.getBoundingClientRect()
    const visible=row.bottom>bounds.top&&row.top<bounds.bottom
    unsubscribe=subscribe(url,show,visible?visibleRow:bufferedRow)
   },90)
  },{root,rootMargin:'372px 0px'})
  observer.observe(node)
  return ()=>{disposed=true;clearTimeout(timer);unsubscribe?.();observer.disconnect()}
 },[url,seconds,localOnly,track.localId,track.expectedDuration])
 return <time ref={ref} title={seconds?'Длительность':'Длительность пока недоступна'}>{seconds?clock(seconds):'—'}</time>
}
