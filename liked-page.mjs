import {links} from './core.mjs'
import {mergeLibrary} from './library.mjs'

// Only reads the rendered Likes page in the account's existing browser partition.
export function readLikesPage(first){
 if(location.origin!=='https://soundcloud.com'||!/^\/you\/likes\/?$/.test(location.pathname))return null
 const root=document.querySelector('.collectionSection__content, .collectionWrapper__content, .collectionSection, .collectionWrapper')||
   document.querySelector('.l-main,main,[role=main],#content')||document.body
 if(!root)return null
 const reject='header,footer,nav,aside,[hidden],[aria-hidden=true],.l-sidebar,.playControls,.playQueue,.queue,.listenRelated,.relatedSounds,.userBadgeList,.sc-recommendations,.recommendedTracks,.modal'
 const clean=v=>(v||'').replace(/\s+/g,' ').trim().slice(0,350)
 const text=el=>clean(el?.innerText||el?.textContent)
 const rows=[]
 if(first||!globalThis.cfSeen)globalThis.cfSeen=new WeakMap()
 const seen=globalThis.cfSeen
 for(const a of root.querySelectorAll('a[href]')){
   const raw=a.getAttribute('href')
   if(!raw||!/^\/[^/]|^https:\/\/(?:www\.)?soundcloud\.com\//i.test(raw))continue
   if(seen.get(a)===raw||a.closest(reject))continue
   const path=raw.replace(/^https:\/\/(?:www\.)?soundcloud\.com/i,'').split(/[?#]/)[0]
   if(!/^\/[a-z0-9_-]+\/[a-z0-9_-]+\/?$/i.test(path))continue
   const title=text(a)||clean(a.getAttribute('title'))
   if(!title||/^(play|pause|more|listen|share|воспроизвести|пауза)$/i.test(title))continue
   if(a.getClientRects&&!a.getClientRects().length)continue
   let card=a.closest('.soundBadge,.soundBadgeListItem,.soundList__item,.soundTitle,.trackItem,.audioItem,.trackList__item,li,article,[role=listitem]')||a.parentElement
   let artist=''
   for(let j=0;j<4&&card&&card!==root;j++,card=card.parentElement){
     const names=card.querySelectorAll('a[href]')
     if(names.length>32)break
     const profile=path.split('/')[1].toLowerCase()
     const el=Array.from(names).find(n=>n.getAttribute('href')?.replace(/^https:\/\/(?:www\.)?soundcloud\.com/i,'').split(/[?#]/)[0].replace(/\/$/,'').toLowerCase()==='/'+profile&&text(n))
     if(el){artist=text(el);break}
   }
   rows.push({path,title,artist,priority:a.matches('.soundBadge__titleLink,.soundTitle__title,.trackItem__trackTitle,.sc-link-primary')?2:1})
   seen.set(a,raw)
 }
 let pane=root
 while(pane&&pane!==document.body&&!(pane.scrollHeight>pane.clientHeight+30&&['scroll','auto'].includes(getComputedStyle(pane).overflowY)))pane=pane.parentElement
 if(!pane||pane===document.body)pane=document.scrollingElement||document.documentElement
 const bottom=pane.scrollTop+pane.clientHeight>=pane.scrollHeight-8
 if(first&&pane.scrollTop>0)pane.scrollTop=0
 else if(!bottom)pane.scrollTop+=Math.max(500,Math.round(pane.clientHeight*0.9))
 const loading=!!root.querySelector('[aria-busy=true],.lazyLoadingList__loading,.loading__spinner')
 return {rows,bottom,loading,height:pane.scrollHeight,top:pane.scrollTop}
}
export function normalizeRows(raw){
 const result=new Map()
 for(const r of raw){
   if(!/^\/[a-z0-9_-]+\/[a-z0-9_-]+\/?$/i.test(r.path)||/^\/(?:you|discover|charts|search|pages|stations|settings|upload|stream|people|tags|popular|go|jobs|pro|messages|notifications|feed|library|terms|creators|company|mobile|artists)\//i.test(r.path))continue
   const item=links('https://soundcloud.com'+r.path)[0]
   if(!item||!r.title)continue
   const old=result.get(item.id)
   if(old&&old.priority>=r.priority)continue
   result.set(item.id,{...item,title:r.title,artist:r.artist||item.artist,priority:r.priority})
 }
 return [...result.values()].map(({priority,...t})=>t)
}
export function importBatch(state,rows,ids){
 const merged=mergeLibrary(state,rows)
 const likes=[...new Set([...ids,...merged.likes])]
 return {...merged,likes,webImportedAt:Date.now()}
}
export async function scanLikes({read,cancelled,report,known=null,delay=ms=>new Promise(r=>setTimeout(r,ms))}){
 const all=new Map()
 let adjacent=0,matched=false
 let idle=0,stuck=0,last='',empty=0
 for(let pass=0;pass<15000&&!cancelled();pass++){
   const snap=await read(pass===0)
   if(!snap||cancelled())return {count:all.size,reason:'stopped'}
   const added=[]
   for(const row of normalizeRows(snap.rows)){
     if(!all.has(row.id)){
       all.set(row.id,row)
       if(known?.has(row.id)){
         if(++adjacent>=Math.min(5,known.size))matched=true
       }else{adjacent=0;added.push(row)}
     }
   }
   const pos=snap.top+'/'+snap.height
   const same=!added.length&&last===pos
   last=pos
   idle=snap.bottom&&same?idle+1:0
   stuck=same?stuck+1:0
   empty=all.size?0:empty+1
   if(added.length||pass===0)report(added,all.size)
   if(matched)return {count:all.size,reason:'end'}
   if(idle>=(snap.loading?28:10)&&all.size)return {count:all.size,reason:snap.loading?'partial':'end'}
   if(empty>30||stuck>32)return {count:all.size,reason:all.size?'partial':'empty'}
   await delay(snap.bottom||same?850:250)
 }
 return {count:all.size,reason:cancelled()?'stopped':'partial'}
}
