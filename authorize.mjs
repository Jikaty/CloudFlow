import {randomBytes,createHash} from 'node:crypto'
import {createServer} from 'node:http'
export function authorize(open,client){
 const host='127.0.0.1:48379',redirect_uri='http://'+host+'/soundcloud/callback'
 const state=randomBytes(24).toString('base64url'),code_verifier=randomBytes(48).toString('base64url')
 const code_challenge=createHash('sha256').update(code_verifier).digest('base64url')
 const query=new URLSearchParams({client_id:client,redirect_uri,response_type:'code',code_challenge,code_challenge_method:'S256',state})
 return new Promise((resolve,reject)=>{
   let done=false
   const finish=(err,data)=>{
     if(done)return
     done=true;clearTimeout(timer);server.close()
     if(err)reject(err);else resolve(data)
   }
   const server=createServer((req,res)=>{
     res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/plain; charset=utf-8')
     res.setHeader('Connection','close')
     const url=new URL(redirect_uri.split('/soundcloud')[0]+'/')
     url.search=req.url.includes('?')?req.url.slice(req.url.indexOf('?')):''
     if(req.method!=='GET'||req.headers.host!==host||req.url.split('?')[0]!=='/soundcloud/callback'||url.searchParams.get('state')!==state){
       res.writeHead(400);res.end('Неверный запрос');return
     }
     let code=url.searchParams.get('code')
     res.end('Можешь закрыть вкладку и вернуться в CloudFlow.')
     if(!code||url.searchParams.has('error'))return finish(Error('Вход отменён'))
     finish(null,{grant_type:'authorization_code',code,code_verifier,redirect_uri})
   })
   const timer=setTimeout(()=>finish(Error('Время ожидания входа истекло')),180000)
   server.on('error',()=>finish(Error('Локальный порт 48379 занят')))
   server.listen(48379,'127.0.0.1',()=>Promise.resolve().then(()=>open('https://secure.soundcloud.com/authorize?'+query)).catch(()=>finish(Error('Не удалось открыть браузер'))))
 })
}
