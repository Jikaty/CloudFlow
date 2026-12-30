import React,{useEffect,useRef,useState} from 'react'
import {api,offline} from './player'

const known=new Map(),waiting=new Set(),pending=new Map(),retry=new Map()
let active=0
function pump(){
 while(active<2&&waiting.size){
  const url=waiting.values().next().value
  waiting.delete(url)
  active++
  api.duration(url,offline()).catch(()=>0).then(seconds=>{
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
function subscribe(url,fn){
 if(known.has(url)){fn(known.get(url));return}
 if(!offline()&&Date.now()<retry.get(url))return
 if(!pending.has(url)){pending.set(url,new Set());waiting.add(url)}
 const listeners=pending.get(url)
 listeners.add(fn)
 pump()
 return ()=>{
  listeners.delete(fn)
  if(!listeners.size&&waiting.delete(url))pending.delete(url)
 }
}
export function usePlayerLength(track,actual){
 const url=track?.url,localOnly=offline()
 const [result,setResult]=useState(null)
 useEffect(()=>{
  if(!url||actual)return
  return subscribe(url,seconds=>setResult({url,seconds}))
 },[url,actual,localOnly])
 return actual||track?.duration||(result?.url===url?result?.seconds:0)||0
}
export function Duration({track,clock}){
 const ref=useRef(null),url=track.url
 const [value,setValue]=useState(()=>known.get(url))
 const seconds=track.duration||value
 const localOnly=offline()
 useEffect(()=>{
  if(!url||seconds)return
  let timer,unsubscribe
  const observer=new IntersectionObserver(([entry])=>{
   clearTimeout(timer)
   unsubscribe?.()
   if(entry.isIntersecting)timer=setTimeout(()=>{unsubscribe=subscribe(url,setValue)},220)
  })
  observer.observe(ref.current)
  return ()=>{clearTimeout(timer);unsubscribe?.();observer.disconnect()}
 },[url,seconds,localOnly])
 return <time ref={ref} title={seconds?'Длительность':'Длительность пока недоступна'}>{seconds?clock(seconds):'—'}</time>
}
