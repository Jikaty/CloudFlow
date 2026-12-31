import fs from 'node:fs/promises'
import path from 'node:path'
import {dialog} from 'electron'
import {auditCopy} from './offline-audio.mjs'

export function folders({storage,route,win,read,save,files,parse,exts,expectedLength}){
 let roots=read('roots',[]), stamps=new Map(read('stamps',[])),excluded=new Set(read('excluded',[]))
 const remember=()=>{save('roots',roots);save('stamps',[...stamps]);save('excluded',[...excluded])}
 const key=f=>path.resolve(f).toLowerCase()
 let busy=false
 route('roots',async (action,root)=>{
   if(action==='add'){
    const result=await dialog.showOpenDialog(win,{properties:['openDirectory']})
    if(!result.canceled&&!roots.some(r=>key(r)===key(result.filePaths[0])))roots.push(result.filePaths[0])
   }else if(action==='drop')roots=roots.filter(f=>f!==root)
   remember();return roots
 })
 route('scan',async()=>{
   if(busy)return null
   busy=true
   try{
    const candidates=new Set(),failed=[],missing=[]
    async function walk(dir){
      if(storage.inside(dir)||key(dir)===key(storage.dir))return
      let entries
      try{entries=await fs.readdir(dir,{withFileTypes:true})}catch{failed.push(dir);return}
      for(const entry of entries){
        if(entry.isSymbolicLink()||entry.name.startsWith('.cloudflow-job-'))continue
        const f=path.join(dir,entry.name)
        if(entry.isDirectory())await walk(f)
        else if(entry.isFile()&&exts.includes(path.extname(f).slice(1).toLowerCase())&&!excluded.has(key(f)))candidates.add(f)
      }
    }
    for(const root of roots)await walk(root)
    const known=new Map([...files].map(([id,f])=>[key(f),id]))
    for(const f of files.values())candidates.add(f)
    const changed=[],list=[...candidates]
    for(let i=0;i<list.length;i+=24)await Promise.all(list.slice(i,i+24).map(async f=>{
      const k=key(f),id=known.get(k)
      try{
        const stat=await fs.stat(f)
        if(!stat.isFile()||!stat.size)throw Error()
        let sig=stat.size+'-'+stat.mtimeMs
        if(!id||stamps.has(k)&&stamps.get(k)!==sig)changed.push(f)
        stamps.set(k,sig)
      }catch{if(id)missing.push(id)}
    }))
    let rows=changed.length?await parse(changed):[]
    if(changed.length)remember()
    const copies=await storage.list(),available=new Set(copies)
    const absent=new Set(missing.filter(id=>!available.has(id)))
    const linked=read('state',{tracks:[]}).tracks.filter(t=>t.url&&t.localId&&files.has(t.localId)&&!absent.has(t.localId))
    const verified=[]
    for(let i=0;i<linked.length;i+=8)await Promise.all(linked.slice(i,i+8).map(async t=>{
      const id=t.localId
      try{
        const copy=available.has(id)
        const file=copy?await storage.resolve(id):files.get(id)
        const stat=copy?await fs.stat(file):null
        const sig=copy?'copy:'+stat.size+'-'+stat.mtimeMs:stamps.get(key(file))
        const result=await auditCopy(t,file,sig,await expectedLength(t))
        if(result)verified.push(result)
      }catch{absent.add(id)}
    }))
    return {rows,copies,verified,missing:[...absent],failed,checked:[...known.values()]}
   }finally{busy=false}
 })
 return {
  forget(f){excluded.add(key(f));stamps.delete(key(f));remember()},
  allow(f){if(excluded.delete(key(f)))remember()}
 }
}
