import * as PE from 'pe-library'
import * as R from 'resedit'
import * as fs from 'node:fs'
import ico from 'png-to-ico'
import {createPackage} from '@electron/asar'
const root='../bundle0120'
fs.cpSync('../runtime',root,{recursive:true,filter:f=>!['electron.exe','default_app.asar'].includes(f.split(/[\\/]/).at(-1))})
const exe=PE.NtExecutable.from(fs.readFileSync('../runtime/electron.exe'),{ignoreCert:true})
const res=PE.NtExecutableResource.from(exe)
const data=await ico('icon.png')
fs.writeFileSync('../app.ico',data)
const icons=R.Data.IconFile.from(data)
for(let group of R.Resource.IconGroupEntry.fromEntries(res.entries))R.Resource.IconGroupEntry.replaceIconsForResource(res.entries,group.id,group.lang,icons.icons.map(i=>i.data))
for(let vi of R.Resource.VersionInfo.fromEntries(res.entries)){
 vi.setFileVersion(0,13,6,0,1033)
 vi.setProductVersion(0,13,6,0,1033)
 vi.setStringValues({lang:1033,codepage:1200},{FileDescription:'CloudFlow',ProductName:'CloudFlow',CompanyName:'CloudFlow',OriginalFilename:'CloudFlow.exe',InternalName:'CloudFlow'})
 vi.outputToResourceEntries(res.entries)
}
res.outputResource(exe)
fs.writeFileSync(root+'/CloudFlow.exe',Buffer.from(exe.generate()))
fs.copyFileSync('LICENSE',root+'/CloudFlow-LICENSE.txt')
let licenses=''
for(let folder of ['react','react-dom','scheduler','lucide-react','@fontsource-variable/manrope','music-metadata','@borewit/text-codec','@tokenizer/token','@tokenizer/inflate','strtok3','token-types','ieee754','media-typer','uint8array-extras','win-guid']){
 let dir='node_modules/'+folder
 if(!fs.existsSync(dir))continue
 for(let f of fs.readdirSync(dir).filter(x=>/^licen[cs]e/i.test(x)))licenses+=folder+'\n'+fs.readFileSync(dir+'/'+f,'utf8')+'\n'
}
fs.writeFileSync(root+'/NOTICE.txt',licenses)
await createPackage('app',root+'/resources/app.asar')
let entries=fs.readdirSync(root,{recursive:true,withFileTypes:true})
fs.writeFileSync('../remove.nsh',entries.filter(e=>e.isFile()).map(e=>'Delete "$INSTDIR\\'+e.parentPath.slice(root.length+1).replaceAll('/','\\')+(e.parentPath.length>root.length?'\\':'')+e.name+'"').join('\n'))








