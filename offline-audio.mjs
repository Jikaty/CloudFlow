import fs from 'node:fs/promises'
import path from 'node:path'

import {tooShort} from './library.mjs'

// A playable header can survive an interrupted transfer. Check that the declared
// boxes fit on disk without reading the audio payload.
async function intact(file,size){
 const ext=path.extname(file).toLowerCase()
 if(!['.m4a','.mp4','.wav'].includes(ext))return true
 const stream=await fs.open(file,'r')
 try{
  const header=Buffer.alloc(16)
  let offset=0,audio=false
  while(offset<size){
   const {bytesRead}=await stream.read(header,0,16,offset)
   if(bytesRead<8)return false
   if(!offset&&header.toString('ascii',0,4)==='RIFF')return header.readUInt32LE(4)+8<=size
   if(ext==='.wav')return true
   const type=header.toString('ascii',4,8)
   let length=header.readUInt32BE()
   if(length===0)length=size-offset
   else if(length===1){
    if(bytesRead<16)return false
    length=Number(header.readBigUInt64BE(8))
    if(length<16)return false
   }
   if(length<8||length>size-offset)return false
   if(type==='mdat'&&length>8)audio=true
   offset+=length
  }
  return audio
 }finally{await stream.close()}
}

export async function inspectAudio(file,stat,format){
 const duration=format?.duration
 if(!Number.isFinite(duration)||duration<=0||!format.container)return 0
 return await intact(file,stat.size)?duration:0
}

export function checkLength(actual,expected){
 if(!(actual>0))throw Error('Файл повреждён или не удалось определить длительность. Скачай заново.')
 if(tooShort(actual,expected))throw Error('Трек скачан не полностью. Повтори скачивание с начала.')
}

export async function auditCopy(track,file,signature,expected){
 let duration=track.fileDuration
 if(track.fileStamp!==signature){
  const {parseFile}=await import('./metadata.mjs')
  try{
   const stat=await fs.stat(file)
   const meta=await parseFile(file,{skipCovers:true,duration:true})
   duration=await inspectAudio(file,stat,meta.format)
  }catch(e){
   if(e.code)throw e
   duration=0
  }
 }
 const incomplete=!duration||tooShort(duration,expected)
 if(track.fileStamp===signature&&track.expectedDuration===expected&&!!track.incomplete===incomplete)return
 return {id:track.localId,fileDuration:duration||0,expectedDuration:expected,incomplete,fileStamp:signature}
}

// Publish only verified files. A matching name may belong to a user import.
export async function publishFile(file,folder,cancelled){
 const {name,ext}=path.parse(file)
 for(let i=1;i<=1000;i++){
  if(cancelled())throw Error('Скачивание отменено')
  const dest=path.join(folder,name+(i===1?'':' ('+i+')')+ext)
  try{
   await fs.link(file,dest)
  }catch(e){
   if(e.code==='EEXIST')continue
   if(!['EXDEV','ENOSYS','ENOTSUP','EPERM','EOPNOTSUPP'].includes(e.code))throw e
   try{await fs.copyFile(file,dest,fs.constants.COPYFILE_EXCL)}
   catch(err){if(err.code==='EEXIST')continue;throw err}
  }
  if(cancelled()){
   await fs.unlink(dest)
   throw Error('Скачивание отменено')
  }
  return dest
 }
 throw Error('В папке слишком много файлов с одинаковым именем')
}
