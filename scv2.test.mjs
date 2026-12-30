import {test} from 'node:test'
import assert from 'node:assert/strict'
import {findClientId,assetUrls,createScV2,catalogV2} from './scv2.mjs'

const track=(id,extra={})=>({kind:'track',id,urn:'soundcloud:tracks:'+id,permalink_url:'https://soundcloud.com/test/track-'+id,title:'Track '+id,duration:120000,sharing:'public',genre:'Ambient',tag_list:'chill',created_at:new Date().toISOString(),user:{username:'Artist'},...extra})
function reply(data,status=200){return {ok:status>=200&&status<300,status,json:async()=>data,text:async()=>typeof data==='string'?data:JSON.stringify(data),body:{cancel(){}}}}

test('client_id discovery parses assets and inline scripts',()=>{
 assert.equal(findClientId('var x={client_id:"abcdefghijklmnopqrstuvwxyz012345"};'),'abcdefghijklmnopqrstuvwxyz012345')
 assert.equal(findClientId('client_id = \'abcdefghijklmnopqrstuvwx\''),'abcdefghijklmnopqrstuvwx')
 assert.equal(findClientId('nothing here'),null)
 const html='<script src="https://a-v2.sndcdn.com/assets/0-abc.js"></script><script src="https://soundcloud.com/other.js"></script><script src="https://a-v2.sndcdn.com/assets/1-def.js"></script><script src="https://a-v2.sndcdn.com/assets/0-abc.js"></script>'
 assert.deepEqual(assetUrls(html),['https://a-v2.sndcdn.com/assets/0-abc.js','https://a-v2.sndcdn.com/assets/1-def.js'])
})

test('v2 client discovers, caches and refreshes the client_id',async()=>{
 const store=new Map()
 const calls=[]
 let bad=false
 const sc=createScV2({
  read:(k,d)=>store.has(k)?store.get(k):d,
  save:(k,v)=>store.set(k,v),
  fetch:async(url,opts)=>{
   calls.push(url)
   if(url==='https://soundcloud.com/')return reply('<script src="https://a-v2.sndcdn.com/assets/app.js"></script>')
   if(url.endsWith('/assets/app.js'))return reply('window.__sc={client_id:"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"};')
   if(url.includes('api-v2.soundcloud.com'))return bad?reply({},401):reply({collection:[track(1)]})
   return reply('',404)
  }
 })
 const data=await sc.catalog({kind:'tracks',q:'ambient'})
 assert.equal(data.rows.length,1)
 assert.equal(calls.filter(u=>u==='https://soundcloud.com/').length,1)
 assert.equal(store.get('v2Client').id,'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
 await sc.catalog({kind:'tracks',q:'ambient'})
 assert.equal(calls.filter(u=>u==='https://soundcloud.com/').length,1)
 bad=true
 await assert.rejects(sc.catalog({kind:'tracks',q:'ambient'}),/401/)
})

test('v2 search normalizes, filters private/blocked and uses offset for plain search',async()=>{
 const seen=[]
 const api=async path=>{
  seen.push(path)
  return {collection:[track(1),track(1),track(2,{sharing:'private'}),track(3,{access:'blocked'}),track(4,{downloadable:true})],next_href:'https://api-v2.soundcloud.com/search/tracks?offset=30'}
 }
 const plain=await catalogV2(api,{kind:'tracks',q:'lofi',offset:30})
 assert.deepEqual(plain.rows.map(r=>r.id),['https://soundcloud.com/test/track-1','https://soundcloud.com/test/track-4'])
 assert.equal(plain.rows[0].duration,120)
 assert.equal(plain.rows[0].download_url,undefined)
 assert.equal(plain.rows[1].downloadable,true)
 assert(plain.more)
 assert(seen[0].includes('offset=30'))
 assert(seen[0].includes('linked_partitioning=1'))
 // filtered searches fetch a wide page, filter client-side and stop pagination
 const filtered=await catalogV2(async path=>{seen.push(path);return {collection:[track(5,{genre:'Jazz'}),track(6,{genre:'Ambient'}),track(7,{genre:null,tag_list:'chill ambient'})],next_href:'x'}},{kind:'tracks',q:'night',genre:'ambient',tag:'chill'})
 assert.deepEqual(filtered.rows.map(r=>r.id),['https://soundcloud.com/test/track-6','https://soundcloud.com/test/track-7'])
 assert.equal(filtered.more,false)
 assert(seen.at(-1).includes('limit=100'))
 assert(seen.at(-1).includes('q=night+ambient+chill'))
 // genre/tag hint falls back to unfiltered results if metadata is empty
 const fallback=await catalogV2(async()=>({collection:[track(8,{genre:null,tag_list:''})]}),{kind:'tracks',q:'x',genre:'techno'})
 assert.deepEqual(fallback.rows.map(r=>r.id),['https://soundcloud.com/test/track-8'])
 // recent keeps only the last 30 days and never falls back
 const old=new Date(Date.now()-40*86400000).toISOString()
 const recent=await catalogV2(async()=>({collection:[track(9,{created_at:old}),track(10)]}),{kind:'tracks',recent:true})
 assert.deepEqual(recent.rows.map(r=>r.id),['https://soundcloud.com/test/track-10'])
 const empty=await catalogV2(async()=>({collection:[track(11,{created_at:old})]}),{kind:'tracks',recent:true})
 assert.equal(empty.rows.length,0)
 await assert.rejects(catalogV2(api,{kind:'tracks',q:'',genre:'',tag:''}),/Укажи/)
})

test('v2 groups, related, artist, playlist and check',async()=>{
 const paths=[]
 const api=async path=>{
  paths.push(path)
  if(path.startsWith('/search/users'))return {collection:[{id:7,username:'Ambient',sharing:'public'},{id:8,username:'Hidden',sharing:'private'}]}
  if(path.startsWith('/search/playlists'))return {collection:[{id:9,title:'Mix',user:{username:'Bob'},sharing:'public'}],next_href:'https://api-v2.soundcloud.com/search/playlists?offset=30'}
  if(path.startsWith('/tracks/'))return {collection:[track(12)],next_href:'n'}
  if(path.startsWith('/users/'))return {collection:[track(13)],next_href:'n'}
  if(path.startsWith('/playlists/'))return {tracks:[{track:track(14)},track(15)]}
  if(path.startsWith('/resolve'))return track(16,{downloadable:true})
  throw Error('unexpected '+path)
 }
 const users=await catalogV2(api,{kind:'users',q:'ambient'})
 assert.deepEqual(users.rows,[{urn:'soundcloud:users:7',title:'Ambient',artist:'Исполнитель',kind:'users'}])
 const playlists=await catalogV2(api,{kind:'playlists',q:'ambient'})
 assert.equal(playlists.rows[0].urn,'soundcloud:playlists:9')
 assert.equal(playlists.rows[0].kind,'playlists')
 assert(playlists.more)
 const related=await catalogV2(api,{kind:'related',urn:'soundcloud:tracks:1'})
 assert.equal(related.rows[0].id,'https://soundcloud.com/test/track-12')
 const artist=await catalogV2(api,{kind:'artist',urn:'soundcloud:users:7'})
 assert.equal(artist.rows[0].id,'https://soundcloud.com/test/track-13')
 const list=await catalogV2(api,{kind:'list',urn:'soundcloud:playlists:9'})
 assert.deepEqual(list.rows.map(r=>r.id),['https://soundcloud.com/test/track-14','https://soundcloud.com/test/track-15'])
 assert.equal(await catalogV2(api,{kind:'check',url:'https://soundcloud.com/test/track-16'}),true)
 assert(paths.some(p=>p.startsWith('/tracks/1/related')))
 assert(paths.some(p=>p.startsWith('/users/7/tracks')))
 assert(paths.some(p=>p.startsWith('/playlists/9')))
 await assert.rejects(catalogV2(api,{kind:'artist',urn:'bad'}),/Неизвестный/)
 await assert.rejects(catalogV2(api,{kind:'check',url:'https://evil.example/x'}),/Некорректная/)
})
