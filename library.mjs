// Allow for rounding and encoder padding, including on very short clips.
export function tooShort(actual,expected){
 return expected>0&&actual+Math.min(3,expected*0.05)<expected
}

export function disk(t){return t&&!t.missing&&!t.incomplete&&(t.url?t.localId:t.id)}
export function trackLength(t){
 return (t?.localId&&disk(t)&&t.fileDuration)||t?.expectedDuration||t?.duration||0
}
export function key(t){
 const norm=x=>String(x||'').normalize('NFKC').toLowerCase().replace(/[\s._–—-]+/g,' ').trim()
 return JSON.stringify([norm(t.artist),norm(t.title)])
}
export function mergeLibrary(state,incoming=[],missing=null,binding=null){
 const map=new Map(state.tracks.map(t=>[t.id,{...t}]))
 const attached=new Map(state.tracks.filter(t=>t.localId).map(t=>[t.localId,t.id]))
 for(const row of incoming){
   const id=attached.get(row.id)
   if(id){
     const t=map.get(id)
     if(t.manualFile||t.incomplete||key(t)===key(row)&&(!t.duration||!row.duration||Math.abs(row.duration-t.duration)<=3)){
       t.cover=row.cover;t.fileDuration=row.duration;t.missing=false
       if(tooShort(row.duration,t.expectedDuration||t.duration))t.incomplete=true
       continue
     }
     delete t.localId;delete t.fileDuration;delete t.incomplete;delete t.fileStamp;delete t.cover
   }
   const old=map.get(row.id)
   if(old&&row.url&&!row.urn&&old.urn)continue
   map.set(row.id,{...old,...row,missing:row.url&&old?.localId?old.missing:false})
 }
 const groups=new Map(),alias=new Map()
 for(const t of map.values()){
   if(missing)t.missing=missing.has(t.localId||t.id)
   const k=key(t)
   if(!groups.has(k))groups.set(k,{cloud:[],files:[]})
   groups.get(k)[t.url?'cloud':'files'].push(t)
 }
 for(const {cloud,files} of groups.values()){
   const active=files.filter(t=>!t.missing)
   if(cloud.length!==1||active.length!==1)continue
   const c=cloud[0],f=active[0]
   if(disk(c)||!f.artist||f.artist==='На компьютере'||!f.title)continue
   if(tooShort(f.duration,c.expectedDuration||c.duration)||c.duration&&f.duration&&Math.abs(c.duration-f.duration)>3)continue
   delete c.manualFile;delete c.incomplete;delete c.fileStamp;c.localId=f.id;c.fileDuration=f.duration;c.cover=f.cover;c.missing=false
   map.delete(f.id);alias.set(f.id,c.id)
 }
 if(binding){
   const {url,row}=binding
   const target=map.get(url)
   if(!target?.url||disk(target)&&target.localId!==row.id)throw Error('У трека уже есть файл или он удалён')
   if([...map.values()].some(t=>t.id!==url&&t.localId===row.id))throw Error('Файл уже связан с другим треком')
   if(row.incomplete||tooShort(row.duration,target.expectedDuration||target.duration))throw Error('Файл скачан не полностью. Скачай трек заново.')
   delete target.incomplete;delete target.fileStamp
   if(row.expectedDuration)target.expectedDuration=row.expectedDuration
   target.localId=row.id;target.fileDuration=row.duration;target.cover=row.cover;target.manualFile=true;target.missing=false
   map.delete(row.id);alias.set(row.id,url)
 }
 const remap=id=>alias.get(id)||id
 const unique=ids=>[...new Set(ids.map(remap))]
 const current=remap(state.queue[state.index])
 const queue=unique(state.queue)
 const history={...state.history}
 for(const [from,to] of alias)if(history[from]){
   history[to]={last:Math.max(history[to]?.last||0,history[from].last),count:(history[to]?.count||0)+history[from].count}
   delete history[from]
 }
 const playlists=(state.playlists||[]).map(p=>({...p,ids:unique(p.ids)}))
 return {...(state.sourceOrder?{sourceOrder:unique(state.sourceOrder)}:{}),playlists,tracks:[...map.values()],history,likes:unique(state.likes),queue,index:Math.max(0,queue.indexOf(current))}
}
export function synced(state,rows){
 const merged=mergeLibrary(state,rows),old=new Set(state.remote||[])
 const remote=rows.map(t=>t.id)
 const likes=[...new Set([...remote,...merged.likes.filter(id=>!old.has(id))])]
 return {...merged,likes,remote,lastSync:Date.now()}
}
export const INTERVAL=60000
export function pollingDelay(error){
 return /429/.test(String(error))?INTERVAL*15:INTERVAL
}
