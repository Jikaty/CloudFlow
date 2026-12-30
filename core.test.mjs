import {mix,links,proxy,collect} from './core.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
for(const mode of ['random','smart'])test('10000 unique '+mode,()=>{
 let a=Array.from({length:10000},(_,i)=>i),b=mix([...a,7,9],mode,{})
 assert.deepEqual(new Set(b),new Set(a));assert.equal(b.length,a.length)
})
test('links',()=>assert.equal(links('https://soundcloud.com/a/b?utm=x https://soundcloud.com/a/b https://soundcloud.com/a/likes https://soundcloud.com/a/sets/hello').length,1))
test('paging',async()=>{
 let list=await collect(async p=>p.startsWith('/resolve')?{urn:'soundcloud:users:42'}:p==='/next'?{collection:[{permalink_url:'https://soundcloud.com/a/b'}]}:{collection:[{permalink_url:'https://soundcloud.com/a/c'}],next_href:'https://api.soundcloud.com/next'},'https://soundcloud.com/user/likes')
 assert.equal(list.length,2)
 await assert.rejects(collect(async()=>({collection:[],next_href:'https://example.com/'})))
})
test('proxy',()=>{
 assert.equal(proxy({mode:'socks5',host:'127.0.0.1',port:1080}).proxyRules,'socks5://127.0.0.1:1080')
 assert.throws(()=>proxy({mode:'http',host:'host;direct://',port:123}))
})
