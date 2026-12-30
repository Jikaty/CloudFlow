import fs from 'node:fs/promises'
import path from 'node:path'
import {app,shell} from 'electron'
import {randomUUID} from 'node:crypto'

export function copies({route,files}){
 const dir=path.join(app.getPath('userData'),'Offline')
 const inside=f=>path.resolve(f).toLowerCase().startsWith(dir.toLowerCase()+path.sep)
 const packed=id=>path.join(dir,id+path.extname(files.get(id)).toLowerCase())
 async function list(){
   let names
   try{names=new Set(await fs.readdir(dir))}catch{return []}
   return [...files.keys()].filter(id=>names.has(path.basename(packed(id))))
 }
 route('copyFolder',async()=>{
   await fs.mkdir(dir,{recursive:true})
   const error=await shell.openPath(dir)
   if(error)throw Error(error)
 })
 route('copyLiked',async id=>{
   if(!files.has(id)||!/^[a-f0-9-]{36}$/i.test(id))throw Error('Файл недоступен')
   const source=files.get(id),dest=packed(id)
   await fs.mkdir(dir,{recursive:true})
   if(await fs.stat(dest).catch(()=>null))return
   const info=await fs.stat(source)
   if(!info.isFile()||!info.size||inside(source))throw Error('Нет исходного файла')
   const stat=await fs.statfs(dir)
   if(stat.bavail*stat.bsize<info.size+256*1024*1024)throw Error('Недостаточно места на диске')
   const tmp=path.join(dir,randomUUID()+'.part')
   try{
     await fs.copyFile(source,tmp,fs.constants.COPYFILE_EXCL)
     if((await fs.stat(tmp)).size!==info.size||files.get(id)!==source)throw Error('Исходный файл изменился')
     await fs.rename(tmp,dest)
   }finally{await fs.unlink(tmp).catch(()=>{})}
 })
 return {dir,inside,list,async resolve(id){
   const dest=packed(id)
   return await fs.access(dest).then(()=>dest,()=>files.get(id))
 }}
}
