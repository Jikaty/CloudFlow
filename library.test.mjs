import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mergeLibrary,disk,trackLength,synced,pollingDelay,INTERVAL} from './library.mjs'
import {collect} from './core.mjs'
const cloud={id:'url',url:'url',artist:'Artist',title:'One',duration:210}
const file={id:'file',artist:'artist',title:' ONE ',duration:211}
test('a linked file uses its own length even if the cached preview was short',()=>{
 const state={...base,tracks:[{...cloud,duration:10}]}
 const linked=mergeLibrary(state,[],null,{url:cloud.url,row:file})
 assert.equal(trackLength(linked.tracks[0]),211)
 assert.equal(trackLength({...linked.tracks[0],missing:true}),10)
 const changed=mergeLibrary(linked,[{...file,duration:5}])
 assert.equal(disk(changed.tracks[0]),false)
 assert.equal(trackLength(changed.tracks[0]),10)
 const restored=mergeLibrary(changed,[],null,{url:cloud.url,row:{...file,id:'fresh'}})
 assert.equal(disk(restored.tracks[0]),'fresh')
 assert.equal(trackLength(restored.tracks[0]),211)
})
const base={tracks:[file],history:{file:{count:1,last:1}},queue:['file','url'],index:0,likes:['file']}
test('merge keeps the queue, history and marks',()=>{
 const s=mergeLibrary(base,[cloud])
 assert.equal(s.tracks.length,1);assert.equal(disk(s.tracks[0]),'file')
 assert.deepEqual(s.queue,['url']);assert.deepEqual(s.likes,['url']);assert.equal(s.history.url.count,1)
 assert.equal(disk(mergeLibrary(s,[],new Set(['file'])).tracks[0]),false)
})
test('reject ambiguous match and different lengths',()=>{
 assert.equal(mergeLibrary(base,[cloud,{...cloud,id:'second'}]).tracks.length,3)
 assert.equal(mergeLibrary(base,[{...cloud,duration:230}]).tracks.length,2)
})
test('unlike on phone keeps offline track and unrelated favourites',()=>{
 const local={...file,id:'other',title:'Other'}
 const s=synced({...base,tracks:[local],likes:['other']},[cloud])
 const n=synced(s,[])
 assert.deepEqual(n.likes,['other'])
 assert.equal(n.tracks.length,2)
})
test('poll 60s, back off on 429 and skip unchanged pages',async()=>{
 assert.equal(INTERVAL,60000);assert.equal(pollingDelay(Error('HTTP 429')),900000)
 let calls=0
 const res=await collect(async()=>{calls++;return {collection:[],next_href:'/page2'}},null,()=>true)
 assert.equal(res,null);assert.equal(calls,1)
})
test('manual attachment deduplicates a local import and preserves lists on rescan',()=>{
 const row={...file,title:'Different title'}
 const s={...base,tracks:[cloud,row],playlists:[{name:'Test',ids:['url','file']}]}
 const merged=mergeLibrary(s,[],null,{url:'url',row})
 assert.deepEqual(merged.playlists[0].ids,['url'])
 assert.deepEqual(merged.queue,['url'])
 assert.deepEqual(merged.likes,['url'])
 assert.equal(merged.history.url.count,1)
 assert.equal(disk(mergeLibrary(merged,[row]).tracks[0]),'file')
 assert.throws(()=>mergeLibrary({...merged,tracks:[...merged.tracks,{...cloud,id:'other',url:'other'}]},[],null,{url:'other',row}))
})
