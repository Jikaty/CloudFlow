import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,statuses,uniqueTracks} from './catalog.mjs'
const track={kind:'track',urn:'soundcloud:tracks:1',permalink_url:'https://soundcloud.com/test/alpha',title:'Alpha',duration:165000,downloadable:true,download_url:'ignored'}
test('catalog accepts public metadata only and encodes user input',async()=>{
 const data=await catalog(async path=>{
  const u=new URL(path,'https://api.soundcloud.com')
  assert.equal(u.pathname,'/tracks')
  assert.equal(u.searchParams.get('q'),'A&B')
  assert.equal(u.searchParams.get('genres'),'Jazz')
  assert(u.searchParams.has('created_at[from]'))
  return {collection:[track,track,{...track,sharing:'private'}, {...track,access:'blocked'}],next_href:'https://example.org'}
 },{kind:'tracks',q:'A&B',genre:'Jazz',recent:true})
 assert.equal(data.rows.length,1);assert.equal(data.rows[0].duration,165)
 assert.equal(data.rows[0].download_url,undefined)
 assert.deepEqual(uniqueTracks(data.rows,[track.permalink_url]),[])
 assert(data.more)
})
test('related tracks, playlist and artist use validated identifiers',async()=>{
 const api=async p=>p.startsWith('/resolve')?track:{collection:[track]}
 for(const input of [{kind:'related',url:track.permalink_url},{kind:'list',urn:'soundcloud:playlists:2'},{kind:'artist',urn:'soundcloud:users:3'}])assert.equal((await catalog(api,input)).rows[0].title,'Alpha')
 await assert.rejects(catalog(api,{kind:'artist',urn:'https://example.org'}))
 await assert.rejects(catalog(api,{kind:'check',url:'https://other.invalid/user/track'}))
})
test('download permissions distinguish missing data, disabled and local files',async()=>{
 for(const downloadable of [undefined,false,true])assert.equal(await catalog(async()=>({...track,downloadable}),{kind:'check',url:track.permalink_url}),downloadable??null)
 const rows=Array.from({length:847},(_,i)=>({url:String(i)}))
 assert.deepEqual(statuses(rows,new Map([['0',true],['1',true],['2',false]]),t=>t.url==='0'),{local:1,allowed:1,denied:1,unknown:844})
})
