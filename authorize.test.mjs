import {authorize} from './authorize.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
test('OAuth rejects incorrect state and accepts matching PKCE response',async()=>{
 let challenge
 const result=await authorize(async url=>{
   let q=new URL(url).searchParams
   challenge=q.get('code_challenge')
   const target=q.get('redirect_uri')
   assert.equal((await fetch(target+'?code=test&state=invalid')).status,400)
   assert.equal((await fetch(target+'?code=test&state='+q.get('state'))).status,200)
 },'test')
 assert.equal(challenge,createHash('sha256').update(result.code_verifier).digest('base64url'))
 assert.equal(result.code,'test')
})
test('cancel',async()=>{
 await assert.rejects(authorize(async url=>{
   let q=new URL(url).searchParams
   await fetch(q.get('redirect_uri')+'?error=denied&state='+q.get('state'))
 },'test'),/отменён/)
})
