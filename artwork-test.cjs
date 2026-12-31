const {_electron}=require('playwright-core'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
const profile=fs.mkdtempSync(path.resolve('../qa-art-list-'))
;(async()=>{
 const app=await _electron.launch({executablePath:path.resolve('../bundle0120/CloudFlow.exe'),args:['--user-data-dir='+profile,'--mute-audio','--disable-gpu']})
 try{
  const page=await app.firstWindow()
  await page.locator('.hero').waitFor()
  await app.evaluate(({session},image)=>{
   const ses=session.defaultSession,fetch=ses.fetch.bind(ses)
   let active=0
   global.stats={calls:[],peak:0}
   ses.fetch=async(url,o)=>{
    if(!String(url).startsWith('https:'))return fetch(url,o)
    if(url.startsWith('https://soundcloud.com/test/'))return new Response(null,{status:404})
    global.stats.calls.push(url)
    global.stats.peak=Math.max(global.stats.peak,++active)
    await new Promise(r=>setTimeout(r,40))
    active--
    if(url.startsWith('https://soundcloud.com/oembed')){
     const track=new URL(url).searchParams.get('url')
     return Response.json({thumbnail_url:track.endsWith('/t0')?'https://example.org/bad.jpg':'https://i1.sndcdn.com/artworks-fixture-large.jpg'})
    }
    return new Response(Buffer.from(image,'base64'))
   }
  },fs.readFileSync('icon.png','base64'))
  await page.evaluate(async()=>{
   const {state}=await window.flow.read()
   const tracks=Array.from({length:847},(_,i)=>({id:'https://soundcloud.com/test/t'+i,url:'https://soundcloud.com/test/t'+i,artist:'Test',title:'Track '+i}))
   await window.flow.save({...state,tracks,likes:tracks.map(t=>t.id),autoSync:false,queue:[tracks[0].id,tracks[1].id],index:0})
  })
  await page.route('https://w.soundcloud.com/**',r=>r.fulfill({contentType:'text/html',body:'<p>Test</p>'}))
  await page.addInitScript(()=>{
   const original=window.fetch
   window.artRequests=[]
   window.fetch=async(...args)=>{
    const response=await original(...args)
    if(String(args[0]).startsWith('flow://home/art?')&&response.status===200)window.artRequests.push(args[0])
    return response
   }
  })
  await page.reload()
  const wait=fn=>page.waitForFunction(fn,null,{timeout:6000})
  await wait(()=>document.querySelector('footer .cover img')?.hidden)
  const stats=()=>app.evaluate(()=>global.stats)
  await wait(()=>window.artRequests.some(url=>url.endsWith('%2Ft1')))
  await page.getByRole('button',{name:'Далее',exact:true}).click()
  await wait(()=>document.querySelector('footer .cover img')?.naturalWidth===128)
  assert.equal(await page.evaluate(()=>window.artRequests.filter(url=>url.includes('%2Ft1')).length),1)
  await page.getByRole('button',{name:'Лайкнутые',exact:true}).click()
  await wait(()=>{
   const bottom=document.querySelector('article').getBoundingClientRect().bottom
   return [...document.querySelectorAll('.row .cover img')].some(img=>img.getBoundingClientRect().top>bottom+124&&img.naturalWidth===128)
  })
  assert((await stats()).calls.length<40)
  await page.locator('article').evaluate(async a=>{
   for(let i=1;i<=20;i++){
    a.scrollTop=a.scrollHeight*i/20
    await new Promise(resolve=>requestAnimationFrame(resolve))
   }
  })
  await wait(()=>[...document.querySelectorAll('.row')].at(-1)?.querySelector('strong').innerText==='Track 846'&&[...document.querySelectorAll('.row .cover img')].at(-1)?.naturalWidth===128)
  const {calls,peak}=await stats()
  assert(peak<=3)
  assert(calls.length<80)
  assert(!calls.some(s=>s.includes('example.org')))
  assert.equal(calls.filter(s=>s.endsWith('%2Ft1')).length,1)
  console.log('Fallback, player switch, scrolling PASS',peak,calls.length)
 }finally{await app.close()}
})().catch(err=>{console.error(err);process.exit(1)})
