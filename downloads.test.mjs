import {test} from 'node:test'
import assert from 'node:assert/strict'
import {networkFailure,parseNumber,parseOutputLine,buildArgs,cookiesToNetscape,hasLogin,parseFailure} from './downloads.mjs'

test('progress and file lines are parsed from yt-dlp output',()=>{
 assert.equal(parseNumber(' 42.5%'),42.5)
 assert.equal(parseNumber('N/A'),null)
 assert.equal(parseNumber('NA'),null)
 assert.equal(parseNumber(''),null)
 const p=parseOutputLine('CFP  42.5%|1048576|2097152|N/A|524288|3')
 assert.deepEqual(p,{type:'progress',percent:42.5,downloaded:1048576,total:2097152,speed:524288,eta:3})
 const na=parseOutputLine('CFP   0.0%|0|N/A|N/A|NA|NA')
 assert.deepEqual(na,{type:'progress',percent:0,downloaded:0,total:null,speed:null,eta:null})
 const p2=parseOutputLine('CFP 100.0%|2097152|N/A|2097152|1.00MiB/s|00:00\r')
 assert.equal(p2.percent,100);assert.equal(p2.total,2097152)
 assert.deepEqual(parseOutputLine('CF_FILE C:\\Music\\Artist - Title.m4a'),{type:'file',file:'C:\\Music\\Artist - Title.m4a'})
 assert.equal(parseOutputLine('[soundcloud] 123: Downloading JSON metadata'),null)
 assert.equal(parseOutputLine(''),null)
 assert.equal(parseOutputLine('CF_FILE   '),null)
})

test('yt-dlp arguments include progress protocol, paths, auth and URL terminator',()=>{
 const base=buildArgs({url:'https://soundcloud.com/a/b',folder:'C:\\Music\\CloudFlow',temp:'C:\\Temp\\job'})
 assert.equal(base[base.indexOf('--encoding')+1],'utf-8')
 assert(base.includes('--no-overwrites'))
 assert(base.includes('--no-continue'))
 assert(base.includes('--abort-on-unavailable-fragments'))
 assert(base.includes('--no-playlist'));assert(base.includes('--newline'))
 const tpl=base[base.indexOf('--progress-template')+1]
 assert(tpl.startsWith('download:CFP '))
 assert.equal(base[base.indexOf('--print')+1],'after_move:CF_FILE %(filepath)s')
 assert.equal(base[base.indexOf('-o')+1],'%(uploader)s - %(title)s.%(ext)s')
 assert.equal(base[base.indexOf('-P')+1],'C:\\Music\\CloudFlow')
 assert(base.includes('temp:C:\\Temp\\job'))
 assert.equal(base.at(-2),'--');assert.equal(base.at(-1),'https://soundcloud.com/a/b')
 assert(!base.includes('--cookies'));assert(!base.includes('--username'))
 const auth=buildArgs({url:'https://soundcloud.com/a/b',folder:'M',cookiesFile:'c.txt',oauth:'tok',ffmpeg:'ff.exe'})
 assert.equal(auth[auth.indexOf('--cookies')+1],'c.txt')
 assert.equal(auth[auth.indexOf('--username')+1],'oauth');assert.equal(auth[auth.indexOf('--password')+1],'tok')
 assert.equal(auth[auth.indexOf('--ffmpeg-location')+1],'ff.exe')
})

test('cookies are exported as Netscape file only for SoundCloud',()=>{
 const text=cookiesToNetscape([
  {name:'oauth_token',value:'secret',domain:'.soundcloud.com',path:'/',secure:true,expirationDate:1900000000.9},
  {name:'session',value:'abc',domain:'soundcloud.com',path:'/',secure:false,session:true},
  {name:'x',value:'y',domain:'evil.com',path:'/',secure:true},
  {name:'bad\tname',value:'v',domain:'.soundcloud.com',path:'/',secure:true},
  {name:'nl',value:'a\nb',domain:'.soundcloud.com',path:'/',secure:true,expirationDate:5}
 ])
 const lines=text.trim().split('\n')
 assert.equal(lines[0],'# Netscape HTTP Cookie File')
 assert.equal(lines.length,4)
 assert.equal(lines[1],'.soundcloud.com\tTRUE\t/\tTRUE\t1900000000\toauth_token\tsecret')
 assert.equal(lines[2],'soundcloud.com\tFALSE\t/\tFALSE\t0\tsession\tabc')
 assert(lines[3].endsWith('\tnl\tab')&&lines[3].includes('\t5\t'))
 assert(hasLogin([{name:'oauth_token',value:'x',domain:'.soundcloud.com'}]))
 assert(!hasLogin([{name:'oauth_token',value:'',domain:'.soundcloud.com'}]))
 assert(!hasLogin([{name:'oauth_token',value:'x',domain:'evil.com'}]))
 assert(!hasLogin(null))
})

test('failure messages are human readable',()=>{
 assert.equal(parseFailure('',1,true),'Скачивание отменено')
 assert.match(parseFailure('ERROR: [soundcloud] 1: This track is DRM protected'),/DRM/)
 assert.match(parseFailure('ERROR: This track is only available for registered users'),/Go\+/)
 assert.match(parseFailure('ERROR: The uploader has not made this video available in your country'),/регион/)
 assert.match(parseFailure('ERROR: HTTP Error 429: Too Many Requests'),/ограничил/)
 assert.match(parseFailure('ERROR: [soundcloud] 1: Track not found'),/недоступен/)
 assert.match(parseFailure('ERROR: Unable to download webpage: <urlopen error [Errno 11001] getaddrinfo failed>'),/Нет связи/)
 assert.match(parseFailure('WARNING: something\nERROR: Unsupported URL: https://x'),/не поддерживается/)
 assert.equal(parseFailure('ERROR: some custom failure',3),'some custom failure')
 assert.equal(parseFailure('',2),'yt-dlp завершился с кодом 2')
})

test('network failures are distinct from unavailable tracks and throttling',()=>{
 assert.equal(networkFailure('ERROR: Unable to download JSON: HTTP Error 429').fatal,true)
 assert.equal(networkFailure('ERROR: timed out').retryable,true)
 assert.equal(networkFailure('ERROR: HTTP Error 503').retryable,true)
 assert.match(parseFailure('WARNING: timed out\nERROR: Unable to download JSON: HTTP Error 403'),/403/)
 assert.match(parseFailure('ERROR: Unable to download webpage: HTTP Error 404'),/удалён/)
 assert.equal(networkFailure('WARNING: timed out\nERROR: DRM protected'),null)
 assert.match(parseFailure('ERROR: getaddrinfo failed'),/DNS/)
})
test('explicit proxy selection is propagated to yt-dlp',()=>{
 for(const mode of ['http','socks5','direct','system']){
  const args=buildArgs({url:'https://soundcloud.com/a/b',folder:'dir',settings:{mode,host:'127.0.0.1',port:10808}})
  const i=args.indexOf('--proxy')
  if(mode==='system')assert.equal(i,-1)
  else {assert(i>=0);assert.equal(args[i+1],mode==='direct'?'':mode+'://127.0.0.1:10808')}
 }
})

test('playable prefix, incomplete m4a box and short full clip',async()=>{
 const {inspectAudio,checkLength}=await import('./offline-audio.mjs')
 const fs=await import('node:fs/promises')
 const path=await import('node:path')
 const dir=await fs.mkdtemp(path.join((await import('node:os')).tmpdir(),'cf-audio-'))
 const file=path.join(dir,'sample.m4a')
 try{
  const header=Buffer.alloc(16)
  header.writeUInt32BE(64);header.write('mdat',4)
  await fs.writeFile(file,header)
  const format={container:'M4A',duration:30}
  assert.equal(await inspectAudio(file,await fs.stat(file),format),0)
  assert.throws(()=>checkLength(10,179),/не полностью/)
  assert.throws(()=>checkLength(0,0))
  assert.doesNotThrow(()=>checkLength(9.98,10))
 }finally{await fs.unlink(file);await fs.rmdir(dir)}
})
