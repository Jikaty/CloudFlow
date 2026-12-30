import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {parseHTML} from 'linkedom'
import {runInNewContext} from 'node:vm'
import {DatabaseSync} from 'node:sqlite'
import {EventEmitter} from 'node:events'
import {readFileSync} from 'node:fs'

test('end-to-end import IPC on synthetic SoundCloud page, including final buffer, save and replay',{timeout:5000},async()=>{
 const bundle=name=>buildSync({entryPoints:[name],bundle:true,platform:'node',external:['electron'],format:'cjs',write:false}).outputFiles[0].text
 const {document}=parseHTML('<html><body><main><ol><li><a href="/abc">Artist</a><a href="/abc/first">First</a></li></ol></main></body></html>')
 Object.assign(document.documentElement,{scrollTop:0,scrollHeight:900,clientHeight:900})
 const ctx={location:{origin:'https://soundcloud.com',pathname:'/you/likes'},document}
 const events={},routes={},main={},ui={}
 let count=0
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE kv(key TEXT PRIMARY KEY,value TEXT)')
 const save=async s=>db.prepare('INSERT OR REPLACE INTO kv VALUES (?,?)').run('state',JSON.stringify(s))
 const web={setProxy:async()=>{},closeAllConnections(){},setPermissionRequestHandler(){},setPermissionCheckHandler(){},on(){}}
 const w={on(){},isDestroyed:()=>false,focus(){},webContents:{send:(name,value)=>events[name]?.(value)}}
 let done
 const complete=new Promise(resolve=>done=resolve)
 class Site extends EventEmitter{
   constructor(opts){
     super();assert.equal(opts.show,false);assert.equal(opts.skipTaskbar,true)
     this.webContents=Object.assign(new EventEmitter(),{
       setAudioMuted(){},setWindowOpenHandler(){},getURL:()=> 'https://soundcloud.com/you/likes',
       executeJavaScriptInIsolatedWorld:async (world,[{code}])=>{
         assert.equal(world,105)
         if(++count===3)document.querySelector('ol').insertAdjacentHTML('beforeend','<li><a href="/abc/second">Second</a></li>')
         return runInNewContext(code,ctx)
       }
     })
   }
   isDestroyed(){return false}
   destroy(){done()}
   setMenu(){} show(){} focus(){} loadURL(){}
 }
 const electron={BrowserWindow:Site,Menu:{buildFromTemplate(){}},session:{fromPartition:()=>web}}
 const req=name=>name==='electron'?electron:requireNode(name)
 const {createRequire}=await import('node:module')
 const requireNode=createRequire(import.meta.url)
 runInNewContext(bundle('account.ts'),{module:main,require:req,URL,process:{env:{}},clearTimeout,setTimeout:(f,n)=>n===35000?setTimeout(f,n):queueMicrotask(f),console})
 await main.exports.account({win:w,settings:{mode:'direct'},route:(name,fn)=>routes[name]=fn,read:(k,d)=>d,save,isOffline:()=>false})
 const flow={read:async()=>({state:{autoSync:false},settings:{}}),save,roots:()=>[],account:routes.account,scan:()=>null}
 for(let name of ['track','siteError','key','importStatus'])flow[name]=fn=>events[name]=fn
 runInNewContext(bundle('player.ts'),{module:ui,require:req,window:{flow,addEventListener(){}},Audio:class{},navigator:{onLine:true},clearTimeout(){},setTimeout(){},setInterval(){},console})
 await ui.exports.init()
 routes.importSite()
 await complete
 assert.equal(ui.exports.view.page,'Мне нравится')
 assert.equal(ui.exports.view.transferring,false)
 let s=JSON.parse(db.prepare('SELECT value FROM kv').get().value)
 assert.deepEqual(s.tracks.map(t=>t.title),['First','Second'])
 assert.deepEqual(s.likes,['https://soundcloud.com/abc/first','https://soundcloud.com/abc/second'])
 db.close()
})


