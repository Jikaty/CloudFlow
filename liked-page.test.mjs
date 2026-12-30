import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseHTML} from 'linkedom'
import {runInNewContext} from 'node:vm'
import {DatabaseSync} from 'node:sqlite'
import {normalizeRows,readLikesPage,importBatch,scanLikes} from './liked-page.mjs'
import {mix} from './core.mjs'
const card=(i)=>'<li class="soundBadgeListItem"><a href="/musician/title-'+i+'"></a><a href="/musician">Исполнитель</a><a class="soundBadge__titleLink" href="/musician/title-'+i+'?si=abc">Название '+i+'</a></li>'
function context(){
 const {document}=parseHTML('<html><body><main><nav><a href="/you/likes">Likes</a></nav><aside><a href="/other/unrelated">Other</a></aside><ol class="collectionSection"><li><a href="/artist/sets/a">Set</a></li><li><a href="/artist/likes">Profile</a></li><li><a href="/artist/private/s-secret">Private</a></li><li><a href="https://example.test/a/b">No</a></li>'+card(1)+card(2)+card(1)+'</ol></main></body></html>')
 Object.assign(document.documentElement,{scrollTop:0,scrollHeight:900,clientHeight:900})
 return {location:{origin:'https://soundcloud.com',pathname:'/you/likes'},document}
}
const execute=(ctx,first)=>runInNewContext('('+readLikesPage.toString()+')('+first+')',ctx)
test('isolated reader only accepts Likes and returns public track links',()=>{
 const ctx=context()
 let rows=normalizeRows(execute(ctx,true).rows)
 assert.deepEqual(rows.map(t=>t.title),['Название 1','Название 2'])
 assert.equal(rows[0].artist,'Исполнитель')
 assert.equal(rows[0].url,'https://soundcloud.com/musician/title-1')
 ctx.location.pathname='/signin';assert.equal(execute(ctx,true),null)
 ctx.location.pathname='/you/likes';ctx.location.origin='https://example.test'
 assert.equal(execute(ctx,true),null)
})
test('lazy collection, duplicates, replay, DB restore and shuffle',async()=>{
 const ctx=context()
 let s={tracks:[{id:'a',title:'Local',artist:'Me'}],likes:['a'],history:{},index:0,queue:['a']}
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE kv(key TEXT PRIMARY KEY,value TEXT)')
 for(let walk=0;walk<2;walk++){
   let ids=[],round=0
   const result=await scanLikes({
     read:first=>execute(ctx,first),cancelled:()=>false,delay:async()=>{
       if(!walk&&++round===4)ctx.document.querySelector('ol').insertAdjacentHTML('beforeend',card(3)+card(2))
     },
     report:rows=>{
       ids.push(...rows.map(t=>t.id))
       s={...s,...importBatch(s,rows,ids)}
       db.prepare('INSERT OR REPLACE INTO kv VALUES (?,?)').run('state',JSON.stringify(s))
     }
   })
   assert.equal(result.count,3)
   assert.equal(result.reason,'end')
   s=JSON.parse(db.prepare('SELECT value FROM kv').get().value)
   assert.equal(s.likes.length,4)
   assert.equal(s.tracks.length,4)
   assert.deepEqual(s.queue,['a'])
   assert.deepEqual(new Set(mix(s.likes,'random',{})),new Set(s.tracks.map(t=>t.id)))
 }
 db.close()
})
test('partial transfer after interruption keeps rows',async()=>{
 let found=0
 let result=await scanLikes({read:()=>execute(context(),true),cancelled:()=>found>0,delay:async()=>{},report:rows=>found+=rows.length})
 assert.equal(found,2);assert.equal(result.reason,'stopped')
})
test('ten thousand links survive pagination without duplicate queue entries',async()=>{
 let index=0,ids=[]
 const result=await scanLikes({cancelled:()=>false,delay:async()=>{},report:rows=>ids.push(...rows.map(t=>t.id)),
 read:()=>({rows:index<10000?Array.from({length:100},()=>({path:'/artist/t-'+(++index),title:'Title '+index,artist:'Artist'})):[],top:index,height:10000,bottom:index>=10000})})
 assert.equal(result.count,10000)
 assert.equal(new Set(mix(ids,'random',{})).size,10000)
})

test('incremental check stops on a known group without loading the rest',async()=>{
 const rows=Array.from({length:7},(_,i)=>({path:'/s/t-'+i,title:'Track '+i,artist:'Artist'}))
 const known=new Set(normalizeRows(rows.slice(2)).map(t=>t.id))
 let calls=0,added=[]
 const result=await scanLikes({known,cancelled:()=>false,read:()=>{calls++;return {rows,bottom:false,top:200,height:10000}},report:batch=>added.push(...batch)})
 assert.equal(calls,1)
 assert.equal(result.reason,'end')
 assert.deepEqual(added.map(t=>t.title),['Track 0','Track 1'])
})
